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

function makeVolatileBars(count: number): PriceBar[] {
  return makeBars(count, (i) => 1.0 * (i % 2 === 0 ? 1.05 : 0.95))
}

function oscillatingBars(count: number): PriceBar[] {
  return makeBars(count, (i) => 1.0 + Math.sin(i * 0.3) * 0.04)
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

describe('optimization switches in backtest', () => {
  it('uses dynamic spacing when enabled', () => {
    const prices = makeVolatileBars(30)
    const withDynamic = runBacktest({ ...plan, dynamicSpacingEnabled: true }, prices, { totalCapital: 100_000, reservedRatio: 0.2, commissionRate: 0.00005, spreadPct: 0.001, slippagePct: 0.0005 })
    const withoutDynamic = runBacktest({ ...plan, dynamicSpacingEnabled: false }, prices, { totalCapital: 100_000, reservedRatio: 0.2, commissionRate: 0.00005, spreadPct: 0.001, slippagePct: 0.0005 })

    expect(withDynamic.equityCurve.length).toBe(prices.length)
    expect(withoutDynamic.equityCurve.length).toBe(prices.length)

    const buyPricesDynamic = [...new Set(withDynamic.trades.filter((t) => t.side === 'buy').map((t) => t.price))].sort((a, b) => a - b)
    const buyPricesStatic = [...new Set(withoutDynamic.trades.filter((t) => t.side === 'buy').map((t) => t.price))].sort((a, b) => a - b)
    expect(buyPricesDynamic.length).toBeGreaterThan(0)
    expect(buyPricesStatic.length).toBeGreaterThan(0)
    expect(buyPricesDynamic).not.toEqual(buyPricesStatic)
  })

  it('skips new buys in a downtrend when trend filter is enabled', () => {
    // 70 根横盘（震荡）让网格买入第 0 格，随后 30 根陡峭下跌会触发更低档位
    const prices = [
      ...makeBars(70, () => 1.0),
      ...makeBars(30, (i) => 1.0 - i * 0.03),
    ]
    const filtered = runBacktest({ ...plan, trendFilterEnabled: true }, prices, { totalCapital: 100_000, reservedRatio: 0.2, commissionRate: 0.00005, spreadPct: 0.001, slippagePct: 0.0005 })
    const unfiltered = runBacktest({ ...plan, trendFilterEnabled: false }, prices, { totalCapital: 100_000, reservedRatio: 0.2, commissionRate: 0.00005, spreadPct: 0.001, slippagePct: 0.0005 })

    const filteredBuys = filtered.trades.filter((t) => t.side === 'buy')
    const unfilteredBuys = unfiltered.trades.filter((t) => t.side === 'buy')

    // 过滤后买入次数应少于或等于未过滤（下跌段被跳过）
    expect(filteredBuys.length).toBeLessThanOrEqual(unfilteredBuys.length)
    // 下跌段（最后 20 根）不应出现新的买入
    const lateDates = prices.slice(-20).map((b) => b.date)
    const lateFilteredBuys = filteredBuys.filter((t) => lateDates.includes(t.date))
    expect(lateFilteredBuys).toHaveLength(0)
  })

  it('allows buys in oscillation when trend filter is enabled', () => {
    const prices = oscillatingBars(80)
    const result = runBacktest({ ...plan, trendFilterEnabled: true }, prices, { totalCapital: 100_000, reservedRatio: 0.2, commissionRate: 0.00005, spreadPct: 0.001, slippagePct: 0.0005 })
    const buyTrades = result.trades.filter((t) => t.side === 'buy')
    expect(buyTrades.length).toBeGreaterThan(0)
  })

  it('runs without errors when both switches are enabled', () => {
    const prices = oscillatingBars(80)
    const result = runBacktest({ ...plan, dynamicSpacingEnabled: true, trendFilterEnabled: true }, prices, { totalCapital: 100_000, reservedRatio: 0.2, commissionRate: 0.00005, spreadPct: 0.001, slippagePct: 0.0005 })
    expect(result.equityCurve.length).toBe(prices.length)
    expect(result.metrics).toBeDefined()
  })
})
