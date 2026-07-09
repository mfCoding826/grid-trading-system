import Decimal from 'decimal.js'
import type { GridPlan, GridLevel } from '@/types'

export function generateGridLevels(plan: GridPlan): GridLevel[] {
  const levels: GridLevel[] = []
  const version = plan.version
  const types: import('@/types').GridType[] = ['small', 'mid', 'large']

  for (const gridType of types) {
    const cfg = plan.multiGridConfig[gridType]
    if (cfg.capitalPct <= 0) continue

    const spacing = version === '2.3' ? cfg.spacingPct : plan.gridSpacingPct
    const gridCount = version === '2.3' ? Math.max(3, Math.ceil(plan.gridCount * cfg.capitalPct)) : plan.gridCount
    const baseAmount = plan.baseAmountPerGrid * cfg.capitalPct

    for (let i = 0; i < gridCount; i++) {
      const coefficient = version === '2.2' ? Math.pow(1 + plan.incrementPct, i) : 1
      const buyPrice = new Decimal(plan.basePrice).mul(1 - spacing * i).toNumber()
      const sellPrice = i === 0
        ? new Decimal(plan.basePrice).mul(1 + spacing).toNumber()
        : new Decimal(plan.basePrice).mul(1 - spacing * (i - 1)).toNumber()
      const actualAmount = new Decimal(baseAmount).mul(coefficient).toNumber()
      const shares = Math.floor(new Decimal(actualAmount).div(buyPrice).div(100).toNumber()) * 100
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
  const spread = new Decimal(buyAmount + sellAmount).mul(spreadPct)
  const slippage = new Decimal(buyAmount + sellAmount).mul(slippagePct)
  return buyCommission.plus(sellCommission).plus(spread).plus(slippage).toNumber()
}

export function pressureTest(
  levels: GridLevel[],
  currentPrice: number
): { deployedCapital: number; marketValue: number; paperLoss: number; paperLossPct: number; totalShares: number; avgCost: number } {
  const triggered = levels.filter((l) => currentPrice <= l.buyPrice)
  const deployedCapital = triggered.reduce((sum, l) => sum + l.actualAmount, 0)
  const totalShares = triggered.reduce((sum, l) => sum + l.shares, 0)
  const avgCost = totalShares > 0 ? deployedCapital / totalShares : 0
  const marketValue = new Decimal(totalShares).mul(currentPrice).toNumber()
  const paperLoss = new Decimal(marketValue).minus(deployedCapital).toNumber()
  const basePrice = levels[0]?.buyPrice ?? currentPrice
  const paperLossPct = basePrice > 0 ? new Decimal(currentPrice).minus(basePrice).div(basePrice).toNumber() : 0
  return { deployedCapital, marketValue, paperLoss, paperLossPct, totalShares, avgCost }
}
