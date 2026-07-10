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

    await act(async () => {
      const updated = await updateAccount(seeded.id, { totalCapital: 150_000 })
      expect(updated).toBe(1)
    })

    await waitFor(() => {
      expect(result.current.account?.totalCapital).toBe(150_000)
    })
  })
})
