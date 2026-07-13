import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import { syncGridLevelStatus } from '@/lib/gridLevelStatus'
import type { Trade } from '@/types'
import { recalcPositions } from '@/lib/positions'

export function useTrades(planId?: string) {
  const trades = useLiveQuery(
    () => (planId ? db.trades.where('planId').equals(planId).sortBy('date') : db.trades.orderBy('date').toArray()),
    [planId],
    [] as Trade[]
  )
  const positions = recalcPositions(trades)
  return { trades, positions }
}

export async function recordTrade(trade: Omit<Trade, 'id'>) {
  const id = crypto.randomUUID()
  await db.trades.add({ ...trade, id })
  await syncGridLevelStatus(trade.gridLevelId)
  return id
}

export async function deleteTrade(id: string) {
  const trade = await db.trades.get(id)
  if (!trade) return
  await db.trades.delete(id)
  await syncGridLevelStatus(trade.gridLevelId)
}
