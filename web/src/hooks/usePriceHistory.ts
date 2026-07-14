import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import type { PriceBar } from '@/types'

export interface PriceHistoryRecord extends PriceBar {
  id: string
  etfId: string
}

export function useAllPriceHistory(): PriceHistoryRecord[] {
  return useLiveQuery(
    () => db.priceHistory.orderBy('date').toArray(),
    [],
    [] as PriceHistoryRecord[]
  )
}

export function usePriceHistoryForEtf(etfId: string): PriceBar[] {
  return useLiveQuery(
    () => db.priceHistory.where('etfId').equals(etfId).sortBy('date'),
    [etfId],
    [] as PriceBar[]
  )
}

export function groupPriceHistoryByEtf(records: PriceHistoryRecord[]): Map<string, PriceBar[]> {
  const map = new Map<string, PriceBar[]>()
  for (const { id, etfId, ...bar } of records) {
    const list = map.get(etfId) ?? []
    list.push(bar)
    map.set(etfId, list)
  }
  return map
}
