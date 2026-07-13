import Decimal from 'decimal.js'
import { db } from '@/db/db'

export async function syncGridLevelStatus(gridLevelId: string) {
  const trades = await db.trades.where('gridLevelId').equals(gridLevelId).sortBy('date')
  let netShares = new Decimal(0)
  let hasBuy = false
  for (const t of trades) {
    if (t.side === 'buy') {
      netShares = netShares.plus(t.shares)
      hasBuy = true
    } else {
      netShares = netShares.minus(t.shares)
    }
  }

  const netSharesNum = netShares.toNumber()
  let status: 'pending' | 'bought' | 'sold'
  if (netSharesNum > 0) {
    status = 'bought'
  } else if (netSharesNum === 0 && hasBuy) {
    status = 'sold'
  } else {
    status = 'pending'
  }

  await db.gridLevels.update(gridLevelId, { status })
}
