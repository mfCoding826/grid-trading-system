import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useAccount, updateAccount } from './useAccount'
import { db, getOrCreateAccount } from '@/db/db'

describe('useAccount', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('returns default seeded account and reflects updates', async () => {
    const seeded = await getOrCreateAccount()
    const { result } = renderHook(() => useAccount())

    await waitFor(() => {
      expect(result.current.account).toBeDefined()
    })

    expect(result.current.account?.totalCapital).toBe(100_000)
    expect(result.current.account?.reservedRatio).toBe(0.2)
    expect(result.current.account?.idleYieldTarget).toBe(0.02)
    expect(result.current.account?.commissionRate).toBe(0.00005)

    await act(async () => {
      const updated = await updateAccount(seeded.id, { totalCapital: 150_000 })
      expect(updated).toBe(1)
    })

    await waitFor(() => {
      expect(result.current.account?.totalCapital).toBe(150_000)
    })
  })

  it('migrates legacy accounts missing commissionRate to the default', async () => {
    await db.accounts.add({ id: 'legacy', totalCapital: 50_000, reservedRatio: 0.1, idleYieldTarget: 0.01 } as any)

    const account = await getOrCreateAccount()

    expect(account.id).toBe('legacy')
    expect(account.commissionRate).toBe(0.00005)

    const fromDb = await db.accounts.get('legacy')
    expect(fromDb?.commissionRate).toBe(0.00005)
  })
})
