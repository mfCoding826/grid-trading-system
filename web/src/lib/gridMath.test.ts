import { describe, it, expect } from 'vitest'
import type { GridPlan, PriceBar } from '@/types'
import { generateGridLevels, roundTripCost, pressureTest } from './gridMath'
import { hv20 } from './indicators'
import { dynamicSpacing } from './risk'

const basePlan: GridPlan = {
  id: 'p1',
  name: '测试计划',
  etfId: 'e1',
  version: '1.0',
  basePrice: 1.0,
  gridSpacingPct: 0.05,
  gridCount: 5,
  baseAmountPerGrid: 10_000,
  profitRetentionMode: 'none',
  incrementPct: 0.05,
  multiGridConfig: {
    small: { spacingPct: 0.05, capitalPct: 1 },
    mid: { spacingPct: 0.15, capitalPct: 0 },
    large: { spacingPct: 0.3, capitalPct: 0 },
  },
  dynamicSpacingEnabled: false,
  trendFilterEnabled: false,
  stopLossRules: {
    level1: { drawdownPct: 0.15, action: 'pause buys' },
    level2: { deployedPct: 0.6, drawdownPct: 0, action: 'halve grid' },
    level3: { deployedPct: 0.8, drawdownPct: 0.25, action: 'stop grid' },
  },
  status: 'active',
  createdAt: Date.now(),
  updatedAt: Date.now(),
}

describe('generateGridLevels', () => {
  it('generates buy prices with arithmetic spacing and correct sell prices', () => {
    const levels = generateGridLevels(basePlan)
    expect(levels.length).toBe(5)
    expect(levels[0].buyPrice).toBeCloseTo(1.0, 4)
    expect(levels[0].sellPrice).toBeCloseTo(1.05, 4)
    expect(levels[1].buyPrice).toBeCloseTo(0.95, 4)
    expect(levels[1].sellPrice).toBeCloseTo(1.0, 4)
    expect(levels[4].buyPrice).toBeCloseTo(0.8, 4)
  })

  it('increments amounts for version 2.2', () => {
    const plan = { ...basePlan, version: '2.2' as const, incrementPct: 0.05 }
    const levels = generateGridLevels(plan)
    expect(levels[0].actualAmount).toBeCloseTo(10_000, 0)
    expect(levels[1].actualAmount).toBeCloseTo(10_500, 0)
    expect(levels[2].coefficient).toBeCloseTo(1.1025, 4)
  })
})

describe('roundTripCost', () => {
  it('computes total cost for a cycle', () => {
    const cost = roundTripCost(10_000, 10_500, 0.000_05, 0.001, 0.000_5)
    expect(cost).toBeGreaterThan(0)
  })
})

describe('pressureTest', () => {
  it('calculates deployed capital and paper loss at target price', () => {
    const levels = generateGridLevels(basePlan)
    const result = pressureTest(levels, 0.75)
    expect(result.deployedCapital).toBeGreaterThan(0)
    expect(result.marketValue).toBeGreaterThan(0)
    expect(result.paperLossPct).toBeLessThan(0)
  })
})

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
  // 交替 ±5% 的收盘价，产生较高 HV20
  return makeBars(count, (i) => 1.0 * (i % 2 === 0 ? 1.05 : 0.95))
}

describe('optimization switches', () => {
  it('uses dynamic spacing from HV20 when enabled', () => {
    const prices = makeVolatileBars(25)
    const plan = { ...basePlan, dynamicSpacingEnabled: true }
    const levels = generateGridLevels(plan, prices)
    const expectedSpacing = dynamicSpacing(hv20(prices))
    expect(expectedSpacing).not.toBeCloseTo(plan.gridSpacingPct, 4)
    expect(levels[0].buyPrice).toBeCloseTo(plan.basePrice, 4)
    expect(levels[1].buyPrice).toBeCloseTo(plan.basePrice * (1 - expectedSpacing), 4)
  })

  it('falls back to static spacing when prices are too short for HV20', () => {
    const prices = makeVolatileBars(10)
    const plan = { ...basePlan, dynamicSpacingEnabled: true }
    const levels = generateGridLevels(plan, prices)
    expect(levels[1].buyPrice).toBeCloseTo(plan.basePrice * (1 - plan.gridSpacingPct), 4)
  })

  it('applies dynamic spacing to version 2.3 multi-grid', () => {
    const prices = makeVolatileBars(25)
    const plan: GridPlan = {
      ...basePlan,
      version: '2.3',
      dynamicSpacingEnabled: true,
      multiGridConfig: {
        small: { spacingPct: 0.02, capitalPct: 0.4 },
        mid: { spacingPct: 0.06, capitalPct: 0.3 },
        large: { spacingPct: 0.12, capitalPct: 0.3 },
      },
    }
    const levels = generateGridLevels(plan, prices)
    const expectedSpacing = dynamicSpacing(hv20(prices))
    expect(expectedSpacing).not.toBeCloseTo(plan.multiGridConfig.small.spacingPct, 4)
    expect(levels.length).toBeGreaterThan(0)
    const firstLevel = levels[0]
    const secondLevel = levels.find((l) => l.gridType === firstLevel.gridType && l.levelIndex === 1)
    expect(secondLevel).toBeDefined()
    expect(secondLevel!.buyPrice).toBeCloseTo(plan.basePrice * (1 - expectedSpacing), 4)
  })

  it('returns empty levels in a strong uptrend when trend filter is enabled', () => {
    // 70 根持续上涨的价格序列
    const prices = makeBars(70, (i) => 1.0 + i * 0.01)
    const plan = { ...basePlan, trendFilterEnabled: true }
    const levels = generateGridLevels(plan, prices)
    expect(levels).toHaveLength(0)
  })

  it('generates normally in oscillation when trend filter is enabled', () => {
    // 70 根横盘震荡的价格序列
    const prices = makeBars(70, (i) => 1.0 + Math.sin(i * 0.5) * 0.02)
    const plan = { ...basePlan, trendFilterEnabled: true }
    const levels = generateGridLevels(plan, prices)
    expect(levels.length).toBeGreaterThan(0)
    expect(levels[1].buyPrice).toBeCloseTo(plan.basePrice * (1 - plan.gridSpacingPct), 4)
  })

  it('ignores trend filter when prices are too short', () => {
    const prices = makeBars(10, (i) => 1.0 + i * 0.01)
    const plan = { ...basePlan, trendFilterEnabled: true }
    const levels = generateGridLevels(plan, prices)
    expect(levels.length).toBeGreaterThan(0)
  })
})
