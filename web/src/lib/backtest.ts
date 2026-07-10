import Decimal from 'decimal.js'
import type { GridPlan, GridLevel, PriceBar, Trade, BacktestResult, BacktestMetrics } from '@/types'
import { generateGridLevels } from './gridMath'

interface BacktestConfig {
  totalCapital: number
  reservedRatio: number
  commissionRate: number
  spreadPct: number
  slippagePct: number
}

export function runBacktest(plan: GridPlan, prices: PriceBar[], config: BacktestConfig): BacktestResult {
  const gridPool = new Decimal(config.totalCapital).mul(1 - config.reservedRatio).toNumber()
  let cash = gridPool
  const levels = generateGridLevels(plan)
  const levelState = new Map<string, { level: GridLevel; shares: number; buyAmount: number; boughtAt?: string }>()
  for (const l of levels) {
    levelState.set(l.id, { level: l, shares: 0, buyAmount: 0 })
  }

  const trades: Trade[] = []
  const equityCurve: { date: string; totalAssets: number }[] = []
  let peak = gridPool
  let maxDrawdownPct = 0
  let maxHoldingDays = 0

  for (const bar of prices) {
    // Buys: from highest buy price to lowest
    const buyCandidates = [...levels]
      .filter((l) => levelState.get(l.id)!.shares === 0 && bar.low <= l.buyPrice && cash >= l.actualAmount)
      .sort((a, b) => b.buyPrice - a.buyPrice)

    for (const l of buyCandidates) {
      if (cash < l.actualAmount) continue
      const state = levelState.get(l.id)!
      const amount = l.actualAmount
      const fee = new Decimal(amount).mul(config.commissionRate).plus(new Decimal(amount).mul(config.spreadPct).div(2)).plus(new Decimal(amount).mul(config.slippagePct).div(2)).toNumber()
      cash = new Decimal(cash).minus(amount).minus(fee).toNumber()
      state.shares = l.shares
      state.buyAmount = amount
      state.boughtAt = bar.date
      trades.push({
        id: crypto.randomUUID(),
        planId: plan.id,
        gridLevelId: l.id,
        side: 'buy',
        date: bar.date,
        price: l.buyPrice,
        shares: l.shares,
        amount,
        fee,
        costBasis: amount,
        type: 'backtest',
      })
    }

    // Sells: from lowest sell price to highest
    const sellCandidates = [...levels]
      .filter((l) => levelState.get(l.id)!.shares > 0 && bar.high >= l.sellPrice)
      .sort((a, b) => a.sellPrice - b.sellPrice)

    for (const l of sellCandidates) {
      const state = levelState.get(l.id)!
      if (state.shares <= 0) continue
      const sellShares = plan.profitRetentionMode === 'none' ? state.shares : Math.min(state.shares, Math.floor(state.buyAmount / l.sellPrice / 100) * 100)
      if (sellShares <= 0) continue
      const amount = new Decimal(sellShares).mul(l.sellPrice).toNumber()
      const fee = new Decimal(amount).mul(config.commissionRate).plus(new Decimal(amount).mul(config.spreadPct).div(2)).plus(new Decimal(amount).mul(config.slippagePct).div(2)).toNumber()
      cash = new Decimal(cash).plus(amount).minus(fee).toNumber()
      state.shares -= sellShares
      if (state.boughtAt) {
        const days = Math.ceil((new Date(bar.date).getTime() - new Date(state.boughtAt).getTime()) / 86400000)
        maxHoldingDays = Math.max(maxHoldingDays, days)
      }
      trades.push({
        id: crypto.randomUUID(),
        planId: plan.id,
        gridLevelId: l.id,
        side: 'sell',
        date: bar.date,
        price: l.sellPrice,
        shares: sellShares,
        amount,
        fee,
        costBasis: state.buyAmount,
        type: 'backtest',
      })
      if (state.shares === 0) state.boughtAt = undefined
    }

    const positionValue = [...levelState.values()].reduce((sum, s) => sum + s.shares * bar.close, 0)
    const totalAssets = cash + positionValue
    peak = Math.max(peak, totalAssets)
    const dd = peak > 0 ? (totalAssets - peak) / peak : 0
    maxDrawdownPct = Math.min(maxDrawdownPct, dd)
    equityCurve.push({ date: bar.date, totalAssets: Number(totalAssets.toFixed(2)) })
  }

  const sellTrades = trades.filter((t) => t.side === 'sell')
  const profitableSells = sellTrades.filter((t) => t.amount > t.costBasis)
  const totalCycles = sellTrades.length
  const winRate = totalCycles > 0 ? profitableSells.length / totalCycles : 0
  const avgProfit = totalCycles > 0 ? sellTrades.reduce((sum, t) => sum + (t.amount - t.costBasis - t.fee * 2), 0) / totalCycles : 0
  const totalReturn = gridPool > 0 ? (equityCurve[equityCurve.length - 1]?.totalAssets ?? gridPool) / gridPool - 1 : 0
  const years = prices.length / 252
  const annualizedReturn = years > 0 ? Math.pow(1 + totalReturn, 1 / years) - 1 : 0
  const dailyReturns = equityCurve.slice(1).map((p, i) => (p.totalAssets - equityCurve[i].totalAssets) / equityCurve[i].totalAssets)
  const dailyStd = std(dailyReturns)
  const sharpe = dailyStd > 0 ? (annualizedReturn / (dailyStd * Math.sqrt(252))) : 0

  const metrics: BacktestMetrics = {
    totalCycles,
    winRate,
    avgProfitPerCycle: avgProfit,
    annualizedReturnPct: annualizedReturn,
    maxDrawdownPct,
    maxHoldingDays,
    sharpeRatio: sharpe,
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

function std(values: number[]): number {
  if (values.length < 2) return 0
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  return Math.sqrt(values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (values.length - 1))
}
