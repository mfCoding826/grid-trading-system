import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import type { DailyChecklist } from '@/types'

export function useDailyChecklists(): { checklists: DailyChecklist[] } {
  const checklists = useLiveQuery(
    () => db.dailyChecklists.orderBy('date').reverse().toArray(),
    [],
    [] as DailyChecklist[]
  )
  return { checklists }
}

export function useDailyChecklist(date: string): { checklist: DailyChecklist | undefined } {
  const checklist = useLiveQuery(
    () => db.dailyChecklists.where('date').equals(date).first(),
    [date],
    undefined
  )
  return { checklist }
}

export async function saveDailyChecklist(checklist: DailyChecklist): Promise<void> {
  await db.dailyChecklists.put(checklist)
}

export async function getOrCreateDailyChecklist(date: string): Promise<DailyChecklist> {
  const existing = await db.dailyChecklists.where('date').equals(date).first()
  if (existing) return existing
  return {
    id: crypto.randomUUID(),
    date,
    preMarket: {},
    intraMarket: {},
    postMarket: {},
    summary: '',
    emergencyTriggered: false,
  }
}
