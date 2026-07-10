import Decimal from 'decimal.js'
import type { Position, GridPlan, GridLevel } from '@/types'

export function calcPositionValue(positions: Position[]): number {
  return positions
    .reduce((sum, p) => sum.plus(new Decimal(p.shares).times(p.avgCost)), new Decimal(0))
    .toNumber()
}

export function calcRemainingRequired(plans: GridPlan[], levels: GridLevel[]): number {
  const activePlanIds = new Set(plans.filter((p) => p.status === 'active').map((p) => p.id))
  return levels
    .filter((l) => activePlanIds.has(l.planId) && l.status === 'pending')
    .reduce((sum, l) => sum.plus(l.actualAmount), new Decimal(0))
    .toNumber()
}
