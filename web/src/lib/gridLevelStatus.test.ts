import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/db/db'
import { syncGridLevelStatus } from './gridLevelStatus'
import type { GridLevel, Trade } from '@/types'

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

function makeTrade(overrides: Partial<Trade> & Pick<Trade, 'id' | 'gridLevelId' | 'side' | 'shares'>): Trade {
  return {
    planId: 'p1',
    date: '2026-01-01',
    price: 1,
    amount: 1000,
    fee: 0,
    costBasis: 1000,
    type: 'manual',
    ...overrides,
  } as Trade
}

describe('syncGridLevelStatus', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('sets status to pending when no trades exist', async () => {
    await db.gridLevels.add(makeLevel({ id: 'l1', planId: 'p1' }))
    await syncGridLevelStatus('l1')
    const level = await db.gridLevels.get('l1')
    expect(level?.status).toBe('pending')
  })

  it('sets status to bought after a buy trade', async () => {
    await db.gridLevels.add(makeLevel({ id: 'l1', planId: 'p1' }))
    await db.trades.add(makeTrade({ id: 't1', gridLevelId: 'l1', side: 'buy', shares: 1000 }))
    await syncGridLevelStatus('l1')
    const level = await db.gridLevels.get('l1')
    expect(level?.status).toBe('bought')
  })

  it('sets status to sold after a full buy-sell cycle', async () => {
    await db.gridLevels.add(makeLevel({ id: 'l1', planId: 'p1' }))
    await db.trades.add(makeTrade({ id: 't1', gridLevelId: 'l1', side: 'buy', shares: 1000 }))
    await db.trades.add(makeTrade({ id: 't2', gridLevelId: 'l1', side: 'sell', shares: 1000 }))
    await syncGridLevelStatus('l1')
    const level = await db.gridLevels.get('l1')
    expect(level?.status).toBe('sold')
  })

  it('keeps status bought after a partial sell', async () => {
    await db.gridLevels.add(makeLevel({ id: 'l1', planId: 'p1' }))
    await db.trades.add(makeTrade({ id: 't1', gridLevelId: 'l1', side: 'buy', shares: 1000 }))
    await db.trades.add(makeTrade({ id: 't2', gridLevelId: 'l1', side: 'sell', shares: 400 }))
    await syncGridLevelStatus('l1')
    const level = await db.gridLevels.get('l1')
    expect(level?.status).toBe('bought')
  })

  it('reverts to pending when the only buy trade is deleted', async () => {
    await db.gridLevels.add(makeLevel({ id: 'l1', planId: 'p1' }))
    await db.trades.add(makeTrade({ id: 't1', gridLevelId: 'l1', side: 'buy', shares: 1000 }))
    await syncGridLevelStatus('l1')
    await db.trades.delete('t1')
    await syncGridLevelStatus('l1')
    const level = await db.gridLevels.get('l1')
    expect(level?.status).toBe('pending')
  })

  it('sets status to sold for multiple buy-sell cycles', async () => {
    await db.gridLevels.add(makeLevel({ id: 'l1', planId: 'p1' }))
    await db.trades.add(makeTrade({ id: 't1', gridLevelId: 'l1', side: 'buy', shares: 1000 }))
    await db.trades.add(makeTrade({ id: 't2', gridLevelId: 'l1', side: 'sell', shares: 1000 }))
    await db.trades.add(makeTrade({ id: 't3', gridLevelId: 'l1', side: 'buy', shares: 1000 }))
    await db.trades.add(makeTrade({ id: 't4', gridLevelId: 'l1', side: 'sell', shares: 1000 }))
    await syncGridLevelStatus('l1')
    const level = await db.gridLevels.get('l1')
    expect(level?.status).toBe('sold')
  })
})
