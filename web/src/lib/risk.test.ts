import { describe, it, expect } from 'vitest'
import { cashCoverage, basePositionRatio, evaluateStopLoss, dynamicSpacing } from './risk'

describe('risk', () => {
  it('computes cash coverage', () => {
    expect(cashCoverage(50_000, 40_000)).toBeCloseTo(1.25, 2)
  })

  it('computes base position ratio', () => {
    expect(basePositionRatio(30_000, 100_000)).toBeCloseTo(0.3, 2)
  })

  it('evaluates stop loss level', () => {
    const result = evaluateStopLoss({ deployedPct: 0.85, drawdownPct: 0.26 })
    expect(result.level).toBe(3)
    expect(result.action).toContain('stop')
  })

  it('computes dynamic spacing', () => {
    expect(dynamicSpacing(0.005)).toBeCloseTo(0.03, 3)
    expect(dynamicSpacing(0.02)).toBeCloseTo(0.06, 3)
    expect(dynamicSpacing(0.05)).toBeCloseTo(0.1, 3)
  })
})
