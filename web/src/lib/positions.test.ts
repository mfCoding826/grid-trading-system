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
    const sell: Trade = { ...baseTrade, id: 't2', side: 'sell', date: '2026-01-02', amount: 1050, fee: 0.5 }
    const p = recalcPositions([baseTrade, sell])
    expect(p[0].shares).toBe(0)
    expect(p[0].status).toBe('closed')
    expect(p[0].realizedProfit).toBeCloseTo(1050 - 0.5 - 1000 - 0.5, 6)
  })

  it('keeps remaining shares after partial sell', () => {
    const buy: Trade = { ...baseTrade, id: 't1', side: 'buy', date: '2026-01-01', shares: 1000, amount: 1000 }
    const sell: Trade = { ...baseTrade, id: 't2', side: 'sell', date: '2026-01-02', shares: 300, amount: 360, fee: 0.2 }
    const p = recalcPositions([buy, sell])
    expect(p[0].shares).toBe(700)
    expect(p[0].retainedShares).toBe(0)
    expect(p[0].status).toBe('open')
    expect(p[0].realizedProfit).toBeCloseTo(360 - 0.2 - 300 - 0.15, 6)
  })

  it('retains extra shares when selling more than held', () => {
    const buy: Trade = { ...baseTrade, id: 't1', side: 'buy', date: '2026-01-01', shares: 1000, amount: 1000 }
    const sell: Trade = { ...baseTrade, id: 't2', side: 'sell', date: '2026-01-02', shares: 1200, amount: 1440 }
    const p = recalcPositions([buy, sell])
    expect(p[0].shares).toBe(0)
    expect(p[0].status).toBe('closed')
    expect(p[0].retainedShares).toBe(200)
  })

  it('updates average cost after partial sell using Decimal', () => {
    const buy1: Trade = { ...baseTrade, id: 't1', side: 'buy', date: '2026-01-01', shares: 1000, amount: 1000 }
    const buy2: Trade = { ...baseTrade, id: 't2', side: 'buy', date: '2026-01-02', shares: 1000, amount: 2000 }
    const sell: Trade = { ...baseTrade, id: 't3', side: 'sell', date: '2026-01-03', shares: 1000, amount: 1500 }
    const p = recalcPositions([buy1, buy2, sell])
    // Total cost 3000, total shares 2000, avg cost 1.5; selling 1000 removes half cost (1500),
    // leaving 1000 shares at avg cost 1.5
    expect(p[0].shares).toBe(1000)
    expect(p[0].avgCost).toBe(1.5)
    expect(p[0].status).toBe('open')
  })

  it('aggregates trades into separate positions per grid level', () => {
    const level1Buy: Trade = { ...baseTrade, id: 't1', gridLevelId: 'l1', side: 'buy', date: '2026-01-01', shares: 1000, amount: 1000 }
    const level2Buy: Trade = { ...baseTrade, id: 't2', gridLevelId: 'l2', side: 'buy', date: '2026-01-02', shares: 500, amount: 1000 }
    const p = recalcPositions([level1Buy, level2Buy])
    expect(p).toHaveLength(2)
    const pos1 = p.find((x) => x.gridLevelId === 'l1')
    const pos2 = p.find((x) => x.gridLevelId === 'l2')
    expect(pos1?.shares).toBe(1000)
    expect(pos2?.shares).toBe(500)
    expect(pos1?.avgCost).toBe(1)
    expect(pos2?.avgCost).toBe(2)
  })

  it('does not mutate the input trades array order', () => {
    const buy: Trade = { ...baseTrade, id: 't1', side: 'buy', date: '2026-01-02', shares: 1000, amount: 1000 }
    const sell: Trade = { ...baseTrade, id: 't2', side: 'sell', date: '2026-01-01', shares: 1000, amount: 1000 }
    const input = [buy, sell]
    recalcPositions(input)
    expect(input[0].id).toBe('t1')
    expect(input[1].id).toBe('t2')
  })

  it('accumulates realizedProfit across multiple cycles', () => {
    const buy1: Trade = { ...baseTrade, id: 't1', side: 'buy', date: '2026-01-01', shares: 1000, amount: 1000 }
    const sell1: Trade = { ...baseTrade, id: 't2', side: 'sell', date: '2026-01-02', shares: 1000, amount: 1050, fee: 0.5 }
    const buy2: Trade = { ...baseTrade, id: 't3', side: 'buy', date: '2026-01-03', shares: 1000, amount: 1000 }
    const sell2: Trade = { ...baseTrade, id: 't4', side: 'sell', date: '2026-01-04', shares: 1000, amount: 1060, fee: 0.5 }
    const p = recalcPositions([buy1, sell1, buy2, sell2])
    expect(p[0].shares).toBe(0)
    expect(p[0].realizedProfit).toBeCloseTo((1050 - 0.5 - 1000 - 0.5) + (1060 - 0.5 - 1000 - 0.5), 6)
  })

  it('handles malformed numeric fields gracefully', () => {
    const malformed: Trade = { ...baseTrade, shares: undefined as any, amount: undefined as any, fee: undefined as any }
    const p = recalcPositions([malformed])
    expect(p[0].shares).toBe(0)
    expect(p[0].avgCost).toBe(0)
    expect(p[0].realizedProfit).toBe(0)
  })
})
