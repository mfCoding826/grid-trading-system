import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/db/db'
import { recordTrade, deleteTrade } from './useTrades'
import type { GridLevel } from '@/types'

function makeLevel(overrides: Partial<GridLevel> & Pick<GridLevel, 'id' | 'planId'>): GridLevel {
  return {
    levelIndex: 0,
    gridType: 'small',
    buyPrice: 1,
    sellPrice: 1.05,
    baseAmount: 1000,
    actualAmount: 1000,
    coefficient: 1,
    shares: 1000,
    status: 'pending',
    tradeIds: [],
    ...overrides,
  }
}

describe('useTrades helpers', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('recordTrade sets grid level status to bought after a buy', async () => {
    await db.gridLevels.add(makeLevel({ id: 'l1', planId: 'p1' }))
    await recordTrade({
      planId: 'p1',
      gridLevelId: 'l1',
      side: 'buy',
      date: '2026-01-01',
      price: 1,
      shares: 1000,
      amount: 1000,
      fee: 0,
      costBasis: 1000,
      type: 'manual',
    })
    const level = await db.gridLevels.get('l1')
    expect(level?.status).toBe('bought')
  })

  it('recordTrade sets grid level status to sold after a full cycle', async () => {
    await db.gridLevels.add(makeLevel({ id: 'l1', planId: 'p1' }))
    await recordTrade({
      planId: 'p1',
      gridLevelId: 'l1',
      side: 'buy',
      date: '2026-01-01',
      price: 1,
      shares: 1000,
      amount: 1000,
      fee: 0,
      costBasis: 1000,
      type: 'manual',
    })
    await recordTrade({
      planId: 'p1',
      gridLevelId: 'l1',
      side: 'sell',
      date: '2026-01-02',
      price: 1.05,
      shares: 1000,
      amount: 1050,
      fee: 0,
      costBasis: 1000,
      type: 'manual',
    })
    const level = await db.gridLevels.get('l1')
    expect(level?.status).toBe('sold')
  })

  it('deleteTrade reverts grid level status to pending', async () => {
    await db.gridLevels.add(makeLevel({ id: 'l1', planId: 'p1' }))
    const tradeId = await recordTrade({
      planId: 'p1',
      gridLevelId: 'l1',
      side: 'buy',
      date: '2026-01-01',
      price: 1,
      shares: 1000,
      amount: 1000,
      fee: 0,
      costBasis: 1000,
      type: 'manual',
    })
    await deleteTrade(tradeId)
    const level = await db.gridLevels.get('l1')
    expect(level?.status).toBe('pending')
  })
})
