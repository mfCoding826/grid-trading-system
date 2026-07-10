import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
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
  return id
}

export async function deleteTrade(id: string) {
  return db.trades.delete(id)
}
