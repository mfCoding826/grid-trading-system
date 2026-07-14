import { describe, it, expect } from 'vitest'
import { calcPlanPnl } from './pnl'
import type { Trade, GridLevel } from '@/types'

const baseTrade: Trade = {
  id: 't1', planId: 'p1', gridLevelId: 'l1', side: 'buy', date: '2026-01-01',
  price: 1, shares: 1000, amount: 1000, fee: 0.5, costBasis: 1000, type: 'manual',
}

const level: GridLevel = {
  id: 'l1', planId: 'p1', levelIndex: 0, gridType: 'small',
  buyPrice: 1, sellPrice: 1.05, baseAmount: 1000, actualAmount: 1000,
  coefficient: 1, shares: 1000, status: 'pending', tradeIds: [],
}

const commissionRate = 0.00005

describe('calcPlanPnl', () => {
  it('returns zeros for empty trades', () => {
    const pnl = calcPlanPnl([], [level], commissionRate)
    expect(pnl.cost).toBe(0)
    expect(pnl.estimatedProfit).toBe(0)
    expect(pnl.actualProfit).toBe(0)
  })

  it('shows cost and estimated profit for an open position', () => {
    const pnl = calcPlanPnl([baseTrade], [level], commissionRate)
    expect(pnl.cost).toBe(1000)
    const proceeds = 1000 * 1.05
    const sellFee = proceeds * commissionRate
    expect(pnl.estimatedProfit).toBeCloseTo(proceeds - 1000 - sellFee, 6)
    expect(pnl.actualProfit).toBe(0)
  })

  it('shows actual profit after a full cycle', () => {
    const sell: Trade = { ...baseTrade, id: 't2', side: 'sell', date: '2026-01-02', amount: 1050, fee: 0.5 }
    const pnl = calcPlanPnl([baseTrade, sell], [level], commissionRate)
    expect(pnl.cost).toBe(0)
    expect(pnl.estimatedProfit).toBe(0)
    expect(pnl.actualProfit).toBeCloseTo(1050 - 0.5 - 1000 - 0.5, 6)
  })

  it('aggregates multiple levels', () => {
    const level2: GridLevel = { ...level, id: 'l2', sellPrice: 1.1 }
    const buy2: Trade = { ...baseTrade, id: 't2', gridLevelId: 'l2', amount: 2000, shares: 2000, fee: 1 }
    const pnl = calcPlanPnl([baseTrade, buy2], [level, level2], commissionRate)
    expect(pnl.cost).toBe(3000)
    const estimated1 = 1000 * 1.05 - 1000 - 1000 * 1.05 * commissionRate
    const estimated2 = 2000 * 1.1 - 2000 - 2000 * 1.1 * commissionRate
    expect(pnl.estimatedProfit).toBeCloseTo(estimated1 + estimated2, 6)
    expect(pnl.actualProfit).toBe(0)
  })

  it('skips estimated profit when level is missing for an open position', () => {
    const pnl = calcPlanPnl([baseTrade], [], commissionRate)
    expect(pnl.cost).toBe(1000)
    expect(pnl.estimatedProfit).toBe(0)
    expect(pnl.actualProfit).toBe(0)
  })
})
