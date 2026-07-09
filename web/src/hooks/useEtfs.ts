import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import type { Etf } from '@/types'

export function useEtfs() {
  const etfs = useLiveQuery(() => db.etfs.toArray(), [], [] as Etf[])
  return { etfs }
}

export async function addEtf(etf: Omit<Etf, 'id'>) {
  return db.etfs.add({ ...etf, id: crypto.randomUUID() })
}

export async function updateEtf(id: string, changes: Partial<Etf>) {
  return db.etfs.update(id, changes)
}

export async function removeEtf(id: string) {
  return db.etfs.delete(id)
}
