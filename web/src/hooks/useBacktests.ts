import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import type { BacktestResult } from '@/types'

export function useBacktests(planId?: string) {
  const results = useLiveQuery(
    () => (planId ? db.backtestResults.where('planId').equals(planId).reverse().sortBy('createdAt') : db.backtestResults.orderBy('createdAt').reverse().toArray()),
    [planId],
    [] as BacktestResult[]
  )
  return { results }
}

export async function saveBacktestResult(result: BacktestResult) {
  return db.backtestResults.add(result)
}
