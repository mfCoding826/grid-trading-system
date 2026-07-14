import Decimal from 'decimal.js'
import type { GridPlan, GridLevel, PriceBar } from '@/types'
import { hv20, classifyTrendMode } from './indicators'
import { dynamicSpacing } from './risk'

export function generateGridLevels(plan: GridPlan, prices?: PriceBar[]): GridLevel[] {
  // 趋势过滤：非震荡行情不适合开网格
  if (plan.trendFilterEnabled && prices && prices.length >= 70) {
    if (classifyTrendMode(prices) !== 'oscillation') {
      return []
    }
  }

  // 动态间距：根据 HV20 调整间距
  const effectiveDynamicSpacing = plan.dynamicSpacingEnabled && prices && prices.length >= 21
    ? dynamicSpacing(hv20(prices))
    : undefined

  const levels: GridLevel[] = []
  const version = plan.version
  const types: import('@/types').GridType[] = ['small', 'mid', 'large']

  for (const gridType of types) {
    const cfg = plan.multiGridConfig[gridType]
    if (cfg.capitalPct <= 0) continue

    const staticSpacing = version === '2.3' ? cfg.spacingPct : plan.gridSpacingPct
    const spacing = effectiveDynamicSpacing ?? staticSpacing
    const gridCount = version === '2.3' ? Math.max(3, Math.ceil(plan.gridCount * cfg.capitalPct)) : plan.gridCount
    const baseAmount = new Decimal(plan.baseAmountPerGrid).mul(cfg.capitalPct).toNumber()

    for (let i = 0; i < gridCount; i++) {
      const coefficient = version === '2.2'
        ? new Decimal(1).plus(plan.incrementPct).pow(i).toNumber()
        : 1
      const buyPrice = new Decimal(plan.basePrice)
        .mul(new Decimal(1).minus(new Decimal(spacing).mul(i)))
        .toNumber()
      const sellPrice = i === 0
        ? new Decimal(plan.basePrice).mul(1 + spacing).toNumber()
        : new Decimal(plan.basePrice)
          .mul(new Decimal(1).minus(new Decimal(spacing).mul(i - 1)))
          .toNumber()
      const actualAmount = new Decimal(baseAmount).mul(coefficient).toNumber()
      const shares = new Decimal(actualAmount)
        .div(buyPrice)
        .div(100)
        .floor()
        .mul(100)
        .toNumber()
      levels.push({
        id: `${plan.id}-${gridType}-${i}`,
        planId: plan.id,
        levelIndex: i,
        gridType,
        buyPrice: Number(buyPrice.toFixed(4)),
        sellPrice: Number(sellPrice.toFixed(4)),
        baseAmount: Number(baseAmount.toFixed(2)),
        actualAmount: Number(actualAmount.toFixed(2)),
        coefficient: Number(coefficient.toFixed(6)),
        shares,
        status: 'pending',
        tradeIds: [],
      })
    }
  }

  return levels
}

export function roundTripCost(
  buyAmount: number,
  sellAmount: number,
  commissionRate: number,
  spreadPct: number,
  slippagePct: number
): number {
  const buyCommission = new Decimal(buyAmount).mul(commissionRate)
  const sellCommission = new Decimal(sellAmount).mul(commissionRate)
  const notional = new Decimal(buyAmount).plus(sellAmount)
  const spread = notional.mul(spreadPct)
  const slippage = notional.mul(slippagePct)
  return buyCommission.plus(sellCommission).plus(spread).plus(slippage).toNumber()
}

export function pressureTest(
  levels: GridLevel[],
  currentPrice: number
): { deployedCapital: number; marketValue: number; paperLoss: number; paperLossPct: number; totalShares: number; avgCost: number } {
  const triggered = levels.filter((l) => currentPrice <= l.buyPrice)
  const deployedCapital = triggered.reduce(
    (sum, l) => new Decimal(sum).plus(l.actualAmount).toNumber(),
    0
  )
  const totalShares = triggered.reduce((sum, l) => sum + l.shares, 0)
  const avgCost = totalShares > 0
    ? new Decimal(deployedCapital).div(totalShares).toNumber()
    : 0
  const marketValue = new Decimal(totalShares).mul(currentPrice).toNumber()
  const paperLoss = new Decimal(marketValue).minus(deployedCapital).toNumber()
  const paperLossPct = deployedCapital > 0
    ? new Decimal(paperLoss).div(deployedCapital).toNumber()
    : 0
  return { deployedCapital, marketValue, paperLoss, paperLossPct, totalShares, avgCost }
}
