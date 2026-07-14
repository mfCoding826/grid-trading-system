import Decimal from 'decimal.js'
import type { GridPlan, GridLevel, PriceBar, Trade, BacktestResult, BacktestMetrics } from '@/types'
import { generateGridLevels } from './gridMath'
import { classifyTrendMode } from './indicators'

interface BacktestConfig {
  totalCapital: number
  reservedRatio: number
  commissionRate: number
  spreadPct: number
  slippagePct: number
}

function computeFee(amount: Decimal, commissionRate: number, spreadPct: number, slippagePct: number): Decimal {
  return amount.mul(commissionRate)
    .plus(amount.mul(spreadPct).div(2))
    .plus(amount.mul(slippagePct).div(2))
}

function std(values: Decimal[]): Decimal {
  if (values.length < 2) return new Decimal(0)
  const mean = values.reduce((sum, v) => sum.plus(v), new Decimal(0)).div(values.length)
  const variance = values.reduce((sum, v) => sum.plus(v.minus(mean).pow(2)), new Decimal(0)).div(values.length - 1)
  return variance.sqrt()
}

export function runBacktest(plan: GridPlan, prices: PriceBar[], config: BacktestConfig): BacktestResult {
  const gridPool = new Decimal(config.totalCapital).mul(1 - config.reservedRatio)
  let cash = gridPool
  // 动态间距只用前 21 根 K 线计算，避免前视偏差
  const spacingPrices = plan.dynamicSpacingEnabled ? prices.slice(0, 21) : undefined
  const levels = generateGridLevels(plan, spacingPrices && spacingPrices.length >= 21 ? spacingPrices : undefined)
  const levelState = new Map<string, { level: GridLevel; shares: Decimal; buyAmount: Decimal; buyFee: Decimal; boughtAt?: string }>()
  for (const l of levels) {
    levelState.set(l.id, { level: l, shares: new Decimal(0), buyAmount: new Decimal(0), buyFee: new Decimal(0) })
  }

  const trades: Trade[] = []
  const equityCurve: { date: string; totalAssets: number }[] = []
  const cycles: { buyAmount: Decimal; buyFee: Decimal; sellAmount: Decimal; sellFee: Decimal }[] = []
  let peak = gridPool
  let maxDrawdownPct = 0
  let maxHoldingDays = 0

  for (const [index, bar] of prices.entries()) {
    const barLow = new Decimal(bar.low)
    const barHigh = new Decimal(bar.high)
    const barClose = new Decimal(bar.close)

    // 趋势过滤：非震荡行情暂停新买入
    const allowBuys =
      !plan.trendFilterEnabled ||
      index + 1 < 70 ||
      classifyTrendMode(prices.slice(0, index + 1)) === 'oscillation'

    // Buys: from highest buy price to lowest
    if (allowBuys) {
      const buyCandidates = [...levels]
        .filter((l) => levelState.get(l.id)!.shares.eq(0) && barLow.lte(l.buyPrice) && cash.gte(l.actualAmount))
        .sort((a, b) => b.buyPrice - a.buyPrice)

      for (const l of buyCandidates) {
        if (cash.lt(l.actualAmount)) continue
        const state = levelState.get(l.id)!
        const amount = new Decimal(l.actualAmount)
        const fee = computeFee(amount, config.commissionRate, config.spreadPct, config.slippagePct)
        cash = cash.minus(amount).minus(fee)
        state.shares = new Decimal(l.shares)
        state.buyAmount = amount
        state.buyFee = fee
        state.boughtAt = bar.date
        trades.push({
          id: crypto.randomUUID(),
          planId: plan.id,
          gridLevelId: l.id,
          side: 'buy',
          date: bar.date,
          price: l.buyPrice,
          shares: l.shares,
          amount: amount.toNumber(),
          fee: fee.toNumber(),
          costBasis: amount.toNumber(),
          type: 'backtest',
        })
      }
    }

    // Sells: from lowest sell price to highest
    const sellCandidates = [...levels]
      .filter((l) => levelState.get(l.id)!.shares.gt(0) && barHigh.gte(l.sellPrice))
      .sort((a, b) => a.sellPrice - b.sellPrice)

    for (const l of sellCandidates) {
      const state = levelState.get(l.id)!
      if (state.shares.lte(0)) continue

      let sellShares: Decimal
      if (plan.profitRetentionMode === 'none') {
        sellShares = state.shares
      } else {
        const buyBackShares = state.buyAmount.div(l.sellPrice).div(100).floor().mul(100)
        sellShares = Decimal.min(state.shares, buyBackShares)
      }
      if (sellShares.lte(0)) continue

      const amount = sellShares.mul(l.sellPrice)
      const fee = computeFee(amount, config.commissionRate, config.spreadPct, config.slippagePct)
      const heldSharesBeforeSell = state.shares
      const portion = heldSharesBeforeSell.gt(0) ? sellShares.div(heldSharesBeforeSell) : new Decimal(1)
      const allocatedBuyAmount = state.buyAmount.mul(portion)
      const allocatedBuyFee = state.buyFee.mul(portion)

      cash = cash.plus(amount).minus(fee)
      state.shares = state.shares.minus(sellShares)
      state.buyAmount = state.buyAmount.minus(allocatedBuyAmount)
      state.buyFee = state.buyFee.minus(allocatedBuyFee)

      if (state.boughtAt) {
        const days = Math.ceil((new Date(bar.date).getTime() - new Date(state.boughtAt).getTime()) / 86400000)
        maxHoldingDays = Math.max(maxHoldingDays, days)
      }

      cycles.push({
        buyAmount: allocatedBuyAmount,
        buyFee: allocatedBuyFee,
        sellAmount: amount,
        sellFee: fee,
      })

      trades.push({
        id: crypto.randomUUID(),
        planId: plan.id,
        gridLevelId: l.id,
        side: 'sell',
        date: bar.date,
        price: l.sellPrice,
        shares: sellShares.toNumber(),
        amount: amount.toNumber(),
        fee: fee.toNumber(),
        costBasis: allocatedBuyAmount.toNumber(),
        type: 'backtest',
      })

      if (state.shares.eq(0)) {
        state.boughtAt = undefined
        state.buyAmount = new Decimal(0)
        state.buyFee = new Decimal(0)
      }
    }

    const positionValue = [...levelState.values()].reduce((sum, s) => sum.plus(s.shares.mul(barClose)), new Decimal(0))
    const totalAssets = cash.plus(positionValue)
    peak = Decimal.max(peak, totalAssets)
    const dd = peak.gt(0) ? totalAssets.minus(peak).div(peak) : new Decimal(0)
    maxDrawdownPct = Math.min(maxDrawdownPct, dd.toNumber())
    equityCurve.push({ date: bar.date, totalAssets: totalAssets.toDecimalPlaces(2).toNumber() })
  }

  const totalCycles = cycles.length
  const profitableCycles = cycles.filter((c) => c.sellAmount.minus(c.sellFee).gt(c.buyAmount.plus(c.buyFee)))
  const winRate = totalCycles > 0 ? new Decimal(profitableCycles.length).div(totalCycles) : new Decimal(0)
  const avgProfit = totalCycles > 0
    ? cycles.reduce((sum, c) => sum.plus(c.sellAmount.minus(c.sellFee).minus(c.buyAmount).minus(c.buyFee)), new Decimal(0)).div(totalCycles)
    : new Decimal(0)

  const finalAssets = equityCurve.length > 0 ? new Decimal(equityCurve[equityCurve.length - 1].totalAssets) : gridPool
  const totalReturn = gridPool.gt(0) ? finalAssets.div(gridPool).minus(1) : new Decimal(0)
  const years = new Decimal(prices.length).div(252)
  const annualizedReturn = years.gt(0) ? new Decimal(1).plus(totalReturn).pow(new Decimal(1).div(years)).minus(1) : new Decimal(0)
  const dailyReturns = equityCurve.slice(1).map((p, i) => new Decimal(p.totalAssets).minus(equityCurve[i].totalAssets).div(equityCurve[i].totalAssets))
  const dailyStd = std(dailyReturns)
  const sharpe = dailyStd.gt(0) ? annualizedReturn.div(dailyStd.mul(Math.sqrt(252))) : new Decimal(0)

  const metrics: BacktestMetrics = {
    totalCycles,
    winRate: winRate.toNumber(),
    avgProfitPerCycle: avgProfit.toNumber(),
    annualizedReturnPct: annualizedReturn.toNumber(),
    maxDrawdownPct,
    maxHoldingDays,
    sharpeRatio: sharpe.toNumber(),
  }

  return {
    id: crypto.randomUUID(),
    planId: plan.id,
    startDate: prices[0]?.date ?? '',
    endDate: prices[prices.length - 1]?.date ?? '',
    configSnapshot: plan,
    metrics,
    equityCurve,
    trades,
    createdAt: Date.now(),
  }
}
