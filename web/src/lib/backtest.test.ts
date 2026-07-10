import { describe, it, expect } from 'vitest'
import { runBacktest } from './backtest'
import type { GridPlan, PriceBar } from '@/types'

const plan: GridPlan = {
  id: 'p1', name: '回测计划', etfId: 'e1', version: '1.0', basePrice: 1.0,
  gridSpacingPct: 0.05, gridCount: 5, baseAmountPerGrid: 10_000,
  profitRetentionMode: 'none', incrementPct: 0.05,
  multiGridConfig: { small: { spacingPct: 0.05, capitalPct: 1 }, mid: { spacingPct: 0.15, capitalPct: 0 }, large: { spacingPct: 0.3, capitalPct: 0 } },
  dynamicSpacingEnabled: false, trendFilterEnabled: false,
  stopLossRules: { level1: { drawdownPct: 0.15, action: '' }, level2: { deployedPct: 0.6, drawdownPct: 0, action: '' }, level3: { deployedPct: 0.8, drawdownPct: 0.25, action: '' } },
  status: 'active', createdAt: 0, updatedAt: 0,
}

function bars(): PriceBar[] {
  // 波动价格序列：1.00 -> 0.94 -> 1.06 -> 0.94 -> 1.06
  const values = [1.0, 0.94, 1.06, 0.94, 1.06, 0.94, 1.06]
  return values.map((close, i) => ({
    date: `2026-01-${String(i + 1).padStart(2, '0')}`,
    open: close,
    high: close,
    low: close,
    close,
  }))
}

describe('runBacktest', () => {
  it('produces trades and equity curve', () => {
    const result = runBacktest(plan, bars(), { totalCapital: 100_000, reservedRatio: 0.2, commissionRate: 0.00005, spreadPct: 0.001, slippagePct: 0.0005 })
    expect(result.trades.length).toBeGreaterThan(0)
    expect(result.equityCurve.length).toBe(bars().length)
    expect(result.metrics.totalCycles).toBeGreaterThan(0)
  })

  it('records buy trades when price drops', () => {
    const result = runBacktest(plan, bars(), { totalCapital: 100_000, reservedRatio: 0.2, commissionRate: 0.00005, spreadPct: 0.001, slippagePct: 0.0005 })
    const buyTrades = result.trades.filter((t) => t.side === 'buy')
    expect(buyTrades.length).toBeGreaterThan(0)
  })

  it('records sell trades when price recovers', () => {
    const result = runBacktest(plan, bars(), { totalCapital: 100_000, reservedRatio: 0.2, commissionRate: 0.00005, spreadPct: 0.001, slippagePct: 0.0005 })
    const sellTrades = result.trades.filter((t) => t.side === 'sell')
    expect(sellTrades.length).toBeGreaterThan(0)
  })

  it('reports total cycles equal to the number of sell trades', () => {
    const result = runBacktest(plan, bars(), { totalCapital: 100_000, reservedRatio: 0.2, commissionRate: 0.00005, spreadPct: 0.001, slippagePct: 0.0005 })
    const sellTrades = result.trades.filter((t) => t.side === 'sell')
    expect(result.metrics.totalCycles).toBe(sellTrades.length)
  })

  it('produces an equity curve with one point per input bar', () => {
    const inputBars = bars()
    const result = runBacktest(plan, inputBars, { totalCapital: 100_000, reservedRatio: 0.2, commissionRate: 0.00005, spreadPct: 0.001, slippagePct: 0.0005 })
    expect(result.equityCurve.length).toBe(inputBars.length)
    result.equityCurve.forEach((point, i) => {
      expect(point.date).toBe(inputBars[i].date)
    })
  })
})
