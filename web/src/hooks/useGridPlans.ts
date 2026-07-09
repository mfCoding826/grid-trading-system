import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import type { GridPlan, GridLevel } from '@/types'

export function useGridPlans() {
  const plans = useLiveQuery(() => db.gridPlans.toArray(), [], [] as GridPlan[])
  return { plans }
}

export function useGridPlan(id: string) {
  const plan = useLiveQuery(() => db.gridPlans.get(id), [id], undefined)
  return { plan }
}

export function useGridLevels(planId: string) {
  const levels = useLiveQuery(
    () => db.gridLevels.where('planId').equals(planId).sortBy('levelIndex'),
    [planId],
    [] as GridLevel[]
  )
  return { levels }
}

export async function addGridPlan(plan: Omit<GridPlan, 'id' | 'createdAt' | 'updatedAt'>) {
  const now = Date.now()
  const id = crypto.randomUUID()
  await db.gridPlans.add({ ...plan, id, createdAt: now, updatedAt: now })
  return id
}

export async function updateGridPlan(id: string, changes: Partial<GridPlan>) {
  return db.gridPlans.update(id, { ...changes, updatedAt: Date.now() })
}

export async function deleteGridPlan(id: string) {
  await db.gridLevels.where('planId').equals(id).delete()
  await db.gridPlans.delete(id)
}
