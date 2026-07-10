import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import type { Account } from '@/types'

export function useAccount(): { account: Account | undefined } {
  const account = useLiveQuery<Account | undefined, undefined>(
    () => db.accounts.toCollection().first(),
    [],
    undefined
  )
  return { account }
}

export async function updateAccount(id: string, changes: Partial<Account>): Promise<number> {
  return db.accounts.update(id, changes)
}
