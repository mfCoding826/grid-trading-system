import { describe, it, expect } from 'vitest'
import type { GridPlan } from '@/types'
import { generateGridLevels } from './gridMath'
import { assessPlanEmergency } from './emergency'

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

describe('assessPlanEmergency', () => {
  it('returns green when drawdown is within normal range', () => {
    const levels = generateGridLevels(basePlan)
    const result = assessPlanEmergency(basePlan, levels, 0.8, 100_000)

    expect(result.planId).toBe(basePlan.id)
    expect(result.planName).toBe(basePlan.name)
    expect(result.currentPrice).toBe(0.8)
    expect(result.deployedCapital).toBeCloseTo(50_000, 0)
    expect(result.deployedPct).toBeCloseTo(0.5, 2)
    expect(result.drawdownPct).toBeCloseTo(0.107, 2)
    expect(result.evaluation.level).toBe(0)
    expect(result.evaluation.severity).toBe('green')
    expect(result.evaluation.action).toBe('normal')
  })

  it('returns yellow when drawdown exceeds 15%', () => {
    const levels = generateGridLevels(basePlan)
    const result = assessPlanEmergency(basePlan, levels, 0.75, 100_000)

    expect(result.deployedPct).toBeCloseTo(0.5, 2)
    expect(result.drawdownPct).toBeCloseTo(0.163, 2)
    expect(result.evaluation.level).toBe(1)
    expect(result.evaluation.severity).toBe('yellow')
  })

  it('returns orange when deployed pct and drawdown are both high', () => {
    const levels = generateGridLevels(basePlan)
    const result = assessPlanEmergency(basePlan, levels, 0.75, 70_000)

    expect(result.deployedPct).toBeCloseTo(0.714, 2)
    expect(result.drawdownPct).toBeCloseTo(0.163, 2)
    expect(result.evaluation.level).toBe(2)
    expect(result.evaluation.severity).toBe('orange')
  })

  it('returns red for extreme deployed pct and drawdown', () => {
    const levels = generateGridLevels(basePlan)
    const result = assessPlanEmergency(basePlan, levels, 0.6, 60_000)

    expect(result.deployedPct).toBeCloseTo(0.833, 2)
    expect(result.drawdownPct).toBeCloseTo(0.330, 2)
    expect(result.evaluation.level).toBe(3)
    expect(result.evaluation.severity).toBe('red')
  })
})
