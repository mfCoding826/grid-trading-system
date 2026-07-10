import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import type { GlossaryTerm } from '@/types'

export function useGlossaryTerms(): { terms: GlossaryTerm[] } {
  const terms = useLiveQuery(
    () => db.glossaryTerms.orderBy('term').toArray(),
    [],
    [] as GlossaryTerm[]
  )
  return { terms }
}

export async function saveGlossaryTerm(term: Omit<GlossaryTerm, 'id'>): Promise<void> {
  await db.glossaryTerms.add({ ...term, id: crypto.randomUUID() })
}

export async function updateGlossaryTerm(
  id: string,
  changes: Omit<GlossaryTerm, 'id'>
): Promise<void> {
  await db.glossaryTerms.update(id, changes)
}

export async function deleteGlossaryTerm(id: string): Promise<void> {
  await db.glossaryTerms.delete(id)
}
