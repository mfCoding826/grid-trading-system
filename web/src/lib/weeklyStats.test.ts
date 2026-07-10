import { describe, it, expect } from 'vitest'
import { calcWeeklyTradeStats } from './weeklyStats'
import type { Trade } from '@/types'

function makeTrade(overrides: Partial<Trade>): Trade {
  return {
    id: 't1',
    planId: 'p1',
    gridLevelId: 'g1',
    side: 'buy',
    date: '2026-01-05',
    price: 1,
    shares: 100,
    amount: 100,
    fee: 0,
    costBasis: 100,
    type: 'manual',
    ...overrides,
  }
}

describe('calcWeeklyTradeStats', () => {
  it('counts buys and sells within the week and computes net profit', () => {
    const trades: Trade[] = [
      makeTrade({ id: 'b1', side: 'buy', date: '2026-01-05', amount: 200 }),
      makeTrade({ id: 'b2', side: 'buy', date: '2026-01-04', amount: 150 }),
      makeTrade({ id: 's1', side: 'sell', date: '2026-01-05', amount: 300 }),
      makeTrade({ id: 's2', side: 'sell', date: '2026-01-03', amount: 120 }),
    ]

    const stats = calcWeeklyTradeStats(trades, '2026-01-05')
    expect(stats.buyCount).toBe(2)
    expect(stats.sellCount).toBe(2)
    expect(stats.netProfit).toBe(300 + 120 - 200 - 150)
  })

  it('ignores trades outside the week range', () => {
    const trades: Trade[] = [
      makeTrade({ id: 'before', side: 'buy', date: '2025-12-29', amount: 100 }),
      makeTrade({ id: 'start', side: 'buy', date: '2025-12-30', amount: 100 }),
      makeTrade({ id: 'end', side: 'sell', date: '2026-01-05', amount: 250 }),
      makeTrade({ id: 'after', side: 'sell', date: '2026-01-06', amount: 100 }),
    ]

    const stats = calcWeeklyTradeStats(trades, '2026-01-05')
    expect(stats.buyCount).toBe(1)
    expect(stats.sellCount).toBe(1)
    expect(stats.netProfit).toBe(250 - 100)
  })

  it('returns zero counts and zero profit when no trades match', () => {
    const trades: Trade[] = [
      makeTrade({ id: 'only', side: 'sell', date: '2026-01-10', amount: 500 }),
    ]

    const stats = calcWeeklyTradeStats(trades, '2026-01-05')
    expect(stats.buyCount).toBe(0)
    expect(stats.sellCount).toBe(0)
    expect(stats.netProfit).toBe(0)
  })
})
