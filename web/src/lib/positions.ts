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
    const sorted = [...list].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    let shares = new Decimal(0)
    let cost = new Decimal(0)
    let retained = new Decimal(0)
    for (const t of sorted) {
      if (t.side === 'buy') {
        shares = shares.plus(t.shares)
        cost = cost.plus(t.amount)
      } else {
        const tradeShares = new Decimal(t.shares)
        const sellShares = Decimal.min(tradeShares, shares)
        const ratio = shares.gt(0) ? sellShares.div(shares) : new Decimal(0)
        cost = cost.minus(cost.mul(ratio))
        shares = shares.minus(sellShares)
        retained = retained.plus(tradeShares.minus(sellShares))
      }
    }
    const sharesNum = shares.toNumber()
    positions.push({
      id: `${gridLevelId}-pos`,
      planId: sorted[0].planId,
      gridLevelId,
      shares: sharesNum,
      avgCost: shares.gt(0) ? cost.div(shares).toNumber() : 0,
      status: sharesNum > 0 ? 'open' : 'closed',
      retainedShares: retained.toNumber(),
    })
  }
  return positions
}
