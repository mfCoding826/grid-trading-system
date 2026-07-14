import Decimal from 'decimal.js'
import type { Trade, GridLevel } from '@/types'
import { recalcPositions } from './positions'

export interface PlanPnl {
  cost: number
  estimatedProfit: number
  actualProfit: number
}

export function calcPlanPnl(
  trades: Trade[],
  levels: GridLevel[],
  commissionRate: number
): PlanPnl {
  const safeTrades = Array.isArray(trades) ? trades : []
  const safeLevels = Array.isArray(levels) ? levels : []
  const rate = typeof commissionRate === 'number' && !Number.isNaN(commissionRate) ? commissionRate : 0.00005

  const positions = recalcPositions(safeTrades)
  const levelById = new Map(safeLevels.map((l) => [l.id, l]))

  let cost = new Decimal(0)
  let estimatedProfit = new Decimal(0)
  let actualProfit = new Decimal(0)

  for (const p of positions) {
    actualProfit = actualProfit.plus(p.realizedProfit)

    if (p.shares <= 0) continue

    const positionCost = new Decimal(p.shares).mul(p.avgCost)
    cost = cost.plus(positionCost)

    const level = levelById.get(p.gridLevelId)
    if (!level) continue

    const sellPrice = typeof level.sellPrice === 'number' && !Number.isNaN(level.sellPrice) ? level.sellPrice : 0
    if (sellPrice <= 0) continue

    const shares = new Decimal(p.shares)
    const proceeds = shares.mul(sellPrice)
    const sellFee = proceeds.mul(rate)
    estimatedProfit = estimatedProfit.plus(proceeds).minus(positionCost).minus(sellFee)
  }

  return {
    cost: cost.toNumber(),
    estimatedProfit: estimatedProfit.toNumber(),
    actualProfit: actualProfit.toNumber(),
  }
}
