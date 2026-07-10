import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import type { DisciplineLog } from '@/types'

export function useDisciplineLogs(): { logs: DisciplineLog[] } {
  const logs = useLiveQuery(
    () => db.disciplineLogs.orderBy('date').reverse().toArray(),
    [],
    [] as DisciplineLog[]
  )
  return { logs }
}

export function useDisciplineLog(date: string): { log: DisciplineLog | undefined } {
  const log = useLiveQuery(
    () => db.disciplineLogs.where('date').equals(date).first(),
    [date],
    undefined
  )
  return { log }
}

export async function saveDisciplineLog(log: DisciplineLog): Promise<void> {
  await db.disciplineLogs.put(log)
}
