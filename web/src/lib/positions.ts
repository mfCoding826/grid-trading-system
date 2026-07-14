import Decimal from 'decimal.js'
import type { Trade, Position } from '@/types'

function toDecimal(value: unknown): Decimal {
  const n = typeof value === 'number' && !Number.isNaN(value) ? value : Number(value)
  return new Decimal(Number.isNaN(n) ? 0 : n)
}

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
    let buyFees = new Decimal(0)
    let realizedProfit = new Decimal(0)
    for (const t of sorted) {
      const tradeShares = toDecimal(t.shares)
      const tradeAmount = toDecimal(t.amount)
      const tradeFee = toDecimal(t.fee)
      if (t.side === 'buy') {
        shares = shares.plus(tradeShares)
        cost = cost.plus(tradeAmount)
        buyFees = buyFees.plus(tradeFee)
      } else {
        const sellShares = Decimal.min(tradeShares, shares)
        const ratio = shares.gt(0) ? sellShares.div(shares) : new Decimal(0)
        const matchedCost = cost.mul(ratio)
        const matchedBuyFees = buyFees.mul(ratio)
        realizedProfit = realizedProfit.plus(tradeAmount.minus(tradeFee).minus(matchedCost).minus(matchedBuyFees))
        cost = cost.minus(matchedCost)
        buyFees = buyFees.minus(matchedBuyFees)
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
      realizedProfit: realizedProfit.toNumber(),
    })
  }
  return positions
}
