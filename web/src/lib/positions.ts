import Decimal from 'decimal.js'
import type { Trade, Position } from '@/types'

export function recalcPositions(trades: Trade[]): Position[] {
  const byLevel = new Map<string, Trade[]>()
  for (const t of trades) {
    if (!byLevel.has(t.gridLevelId)) byLevel.set(t.gridLevelId, [])
    byLevel.get(t.gridLevelId)!.push(t)
  }

  const positions: Position[] = []
  for (const [gridLevelId, list] of byLevel.entries()) {
    const sorted = list.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    let shares = 0
    let cost = new Decimal(0)
    let retained = 0
    for (const t of sorted) {
      if (t.side === 'buy') {
        shares += t.shares
        cost = cost.plus(t.amount)
      } else {
        const sellShares = Math.min(t.shares, shares)
        const ratio = shares > 0 ? new Decimal(sellShares).div(shares) : new Decimal(0)
        cost = cost.minus(cost.mul(ratio))
        shares -= sellShares
        retained += t.shares - sellShares
      }
    }
    positions.push({
      id: `${gridLevelId}-pos`,
      planId: sorted[0].planId,
      gridLevelId,
      shares,
      avgCost: shares > 0 ? cost.div(shares).toNumber() : 0,
      status: shares > 0 ? 'open' : 'closed',
      retainedShares: retained,
    })
  }
  return positions
}
