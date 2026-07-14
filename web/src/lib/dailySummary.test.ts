import { describe, it, expect } from 'vitest'
import { calcPositionValue, calcRemainingRequired } from './dailySummary'
import type { Position, GridPlan, GridLevel } from '@/types'

function makePosition(p: Partial<Position> & Pick<Position, 'shares' | 'avgCost'>): Position {
  return {
    id: 'pos-1',
    planId: 'plan-1',
    gridLevelId: 'level-1',
    status: 'open',
    retainedShares: 0,
    realizedProfit: 0,
    ...p,
  }
}

function makePlan(p: Partial<GridPlan> & Pick<GridPlan, 'id'>): GridPlan {
  return {
    name: 'Plan',
    etfId: 'etf-1',
    version: '1.0',
    basePrice: 1,
    gridSpacingPct: 0.05,
    gridCount: 10,
    baseAmountPerGrid: 1000,
    profitRetentionMode: 'none',
    incrementPct: 0,
    multiGridConfig: {
      small: { spacingPct: 0.05, capitalPct: 1 },
      mid: { spacingPct: 0.15, capitalPct: 0 },
      large: { spacingPct: 0.3, capitalPct: 0 },
    },
    dynamicSpacingEnabled: false,
    trendFilterEnabled: false,
    stopLossRules: {
      level1: { drawdownPct: 0.15, action: 'a' },
      level2: { deployedPct: 0.6, drawdownPct: 0.15, action: 'b' },
      level3: { deployedPct: 0.8, drawdownPct: 0.25, action: 'c' },
    },
    status: 'active',
    createdAt: 0,
    updatedAt: 0,
    ...p,
  }
}

function makeLevel(l: Partial<GridLevel> & Pick<GridLevel, 'id' | 'planId'>): GridLevel {
  return {
    levelIndex: 1,
    gridType: 'small',
    buyPrice: 1,
    sellPrice: 1.1,
    baseAmount: 1000,
    actualAmount: 1000,
    coefficient: 1,
    shares: 0,
    status: 'pending',
    tradeIds: [],
    ...l,
  }
}

describe('dailySummary', () => {
  it('calculates position value as sum of shares * avgCost', () => {
    const positions = [
      makePosition({ shares: 100, avgCost: 10.5 }),
      makePosition({ shares: 200, avgCost: 5.25 }),
      makePosition({ shares: 0, avgCost: 8 }),
    ]
    expect(calcPositionValue(positions)).toBe(2100)
  })

  it('returns 0 for empty positions', () => {
    expect(calcPositionValue([])).toBe(0)
  })

  it('sums actualAmount of pending levels for active plans only', () => {
    const plans = [
      makePlan({ id: 'active-1', status: 'active' }),
      makePlan({ id: 'paused-1', status: 'paused' }),
    ]
    const levels = [
      makeLevel({ id: 'l1', planId: 'active-1', status: 'pending', actualAmount: 1500 }),
      makeLevel({ id: 'l2', planId: 'active-1', status: 'bought', actualAmount: 2000 }),
      makeLevel({ id: 'l3', planId: 'paused-1', status: 'pending', actualAmount: 3000 }),
    ]
    expect(calcRemainingRequired(plans, levels)).toBe(1500)
  })

  it('returns 0 when no active plans have pending levels', () => {
    const plans = [makePlan({ id: 'active-1', status: 'active' })]
    const levels = [
      makeLevel({ id: 'l1', planId: 'active-1', status: 'bought', actualAmount: 1500 }),
    ]
    expect(calcRemainingRequired(plans, levels)).toBe(0)
  })
})
