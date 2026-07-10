import { describe, it, expect } from 'vitest'
import { recalcPositions } from './positions'
import type { Trade } from '@/types'

const baseTrade: Trade = {
  id: 't1', planId: 'p1', gridLevelId: 'l1', side: 'buy', date: '2026-01-01',
  price: 1, shares: 1000, amount: 1000, fee: 0.5, costBasis: 1000, type: 'manual',
}

describe('recalcPositions', () => {
  it('keeps open position after buy', () => {
    const p = recalcPositions([baseTrade])
    expect(p[0].shares).toBe(1000)
    expect(p[0].status).toBe('open')
  })

  it('closes position after full sell', () => {
    const sell: Trade = { ...baseTrade, id: 't2', side: 'sell', date: '2026-01-02', amount: 1050 }
    const p = recalcPositions([baseTrade, sell])
    expect(p[0].shares).toBe(0)
    expect(p[0].status).toBe('closed')
  })
})
