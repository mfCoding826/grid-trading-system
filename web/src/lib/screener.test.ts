import { describe, it, expect } from 'vitest'
import type { Etf, PriceBar, Account } from '@/types'
import { screenEtf } from './screener'

const baseAccount: Account = {
  id: 'a1',
  totalCapital: 100_000,
  reservedRatio: 0.2,
  idleYieldTarget: 0.02,
  commissionRate: 0.00005,
}

const baseEtf: Etf = {
  id: 'e1',
  code: '510300',
  name: '沪深300ETF',
  category: '宽基',
}

function makeBars(count: number, generator: (i: number) => number): PriceBar[] {
  return Array.from({ length: count }, (_, i) => {
    const close = generator(i)
    return {
      date: `2026-01-${String((i % 31) + 1).padStart(2, '0')}`,
      open: close,
      high: close,
      low: close,
      close,
    }
  })
}

function oscillatingBars(count: number): PriceBar[] {
  // 在 1.0 附近震荡，反复穿越 20MA
  return makeBars(count, (i) => 1.0 + Math.sin(i * 0.4) * 0.05)
}

function uptrendBars(count: number): PriceBar[] {
  return makeBars(count, (i) => 1.0 + i * 0.005)
}

function downtrendBars(count: number): PriceBar[] {
  return makeBars(count, (i) => 1.5 - i * 0.005)
}

describe('screenEtf', () => {
  it('gives a high score to an oscillating ETF', () => {
    const prices = oscillatingBars(80)
    const result = screenEtf(baseEtf, prices, baseAccount)
    expect(result.sufficient).toBe(true)
    expect(result.compositeScore).toBeGreaterThan(70)
    expect(result.scores.trend).toBe(100)
    expect(result.scores.meanReversion).toBeGreaterThan(0)
  })

  it('gives a low trend score to an uptrend', () => {
    const prices = uptrendBars(80)
    const result = screenEtf(baseEtf, prices, baseAccount)
    expect(result.sufficient).toBe(true)
    expect(result.scores.trend).toBe(30)
    expect(result.compositeScore).toBeLessThan(80)
  })

  it('gives a low trend score to a downtrend', () => {
    const prices = downtrendBars(80)
    const result = screenEtf(baseEtf, prices, baseAccount)
    expect(result.sufficient).toBe(true)
    expect(result.scores.trend).toBe(10)
  })

  it('marks insufficient when prices are too short', () => {
    const prices = oscillatingBars(30)
    const result = screenEtf(baseEtf, prices, baseAccount)
    expect(result.sufficient).toBe(false)
    expect(result.compositeScore).toBe(0)
    expect(result.reason).toContain('K 线数据不足')
  })

  it('uses default liquidity score when scale and turnover are missing', () => {
    const prices = oscillatingBars(80)
    const result = screenEtf(baseEtf, prices, baseAccount)
    expect(result.scores.liquidity).toBe(50)
  })

  it('boosts liquidity score when scale and turnover are provided', () => {
    const etf: Etf = { ...baseEtf, scale: 10_000_000_000, avgTurnover: 1_000_000_000 }
    const prices = oscillatingBars(80)
    const result = screenEtf(etf, prices, baseAccount)
    expect(result.scores.liquidity).toBe(100)
  })

  it('reduces fee efficiency score with high commission rate', () => {
    const prices = oscillatingBars(80)
    const highFeeAccount: Account = { ...baseAccount, commissionRate: 0.005 }
    const result = screenEtf(baseEtf, prices, highFeeAccount)
    expect(result.scores.feeEfficiency).toBeLessThan(100)
  })
})
