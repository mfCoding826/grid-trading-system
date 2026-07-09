import { describe, it, expect, beforeEach } from 'vitest'
import { db, getOrCreateAccount } from './db'
import { seedEtfs } from './seed'

describe('db', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('seeds default ETFs on empty db', async () => {
    await seedEtfs()
    const etfs = await db.etfs.toArray()
    expect(etfs.length).toBeGreaterThan(0)
    expect(etfs.some((e) => e.code === '510300')).toBe(true)
  })

  it('returns existing account or creates one', async () => {
    const a1 = await getOrCreateAccount()
    const a2 = await getOrCreateAccount()
    expect(a1.id).toBe(a2.id)
    expect(a2.totalCapital).toBe(100_000)
  })
})
