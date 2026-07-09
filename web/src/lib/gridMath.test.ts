import { describe, it, expect } from 'vitest'
import type { GridPlan } from '@/types'
import { generateGridLevels, roundTripCost, pressureTest } from './gridMath'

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
