import { describe, it, expect } from 'vitest'
import { hv20, ma, classifyTrendMode } from './indicators'
import type { PriceBar } from '@/types'

function bars(values: number[]): PriceBar[] {
  return values.map((close, i) => ({
    date: `2026-01-${String(i + 1).padStart(2, '0')}`,
    open: close,
    high: close,
    low: close,
    close,
  }))
}

describe('indicators', () => {
  it('ma returns average of last n closes', () => {
    const data = bars([1, 2, 3, 4, 5])
    expect(ma(data, 3)).toBeCloseTo(4, 2)
  })

  it('hv20 returns annualized volatility', () => {
    const data = bars(Array.from({ length: 25 }, (_, i) => 1 + i * 0.01))
    const vol = hv20(data)
    expect(vol).toBeGreaterThan(0)
  })

  it('classifies uptrend', () => {
    const data = bars(Array.from({ length: 70 }, (_, i) => 1 + i * 0.02))
    expect(classifyTrendMode(data)).toBe('uptrend')
  })

  it('classifies downtrend', () => {
    const data = bars(Array.from({ length: 70 }, (_, i) => 2 - i * 0.02))
    expect(classifyTrendMode(data)).toBe('downtrend')
  })
})
