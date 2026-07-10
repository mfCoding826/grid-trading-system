import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useWeeklyReviews, useWeeklyReview, saveWeeklyReview } from './useWeeklyReviews'
import { db } from '@/db/db'
import type { WeeklyReview } from '@/types'

describe('useWeeklyReviews', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('returns reviews ordered by weekEnding descending', async () => {
    await db.weeklyReviews.bulkAdd([
      { id: 'r1', weekEnding: '2026-01-05', hv20: 0.1, ma20: 1, ma60: 1, trendMode: 'oscillation', buyCount: 1, sellCount: 1, netProfit: 0, evaluation: 'normal' },
      { id: 'r2', weekEnding: '2026-01-12', hv20: 0.1, ma20: 1, ma60: 1, trendMode: 'oscillation', buyCount: 2, sellCount: 2, netProfit: 0, evaluation: 'normal' },
      { id: 'r3', weekEnding: '2026-01-10', hv20: 0.1, ma20: 1, ma60: 1, trendMode: 'oscillation', buyCount: 3, sellCount: 3, netProfit: 0, evaluation: 'normal' },
    ])

    const { result } = renderHook(() => useWeeklyReviews())
    await waitFor(() => expect(result.current.reviews).toHaveLength(3))
    expect(result.current.reviews.map((r) => r.weekEnding)).toEqual(['2026-01-12', '2026-01-10', '2026-01-05'])
  })

  it('queries review by weekEnding', async () => {
    await db.weeklyReviews.add({
      id: 'r1',
      weekEnding: '2026-01-05',
      hv20: 0.15,
      ma20: 10,
      ma60: 12,
      trendMode: 'uptrend',
      buyCount: 2,
      sellCount: 1,
      netProfit: 100,
      evaluation: 'attention',
    })

    const { result } = renderHook(() => useWeeklyReview('2026-01-05'))
    await waitFor(() => expect(result.current.review).toBeDefined())
    expect(result.current.review?.trendMode).toBe('uptrend')
    expect(result.current.review?.evaluation).toBe('attention')
  })

  it('saves a review and reflects the update', async () => {
    const review: WeeklyReview = {
      id: 'r1',
      weekEnding: '2026-01-05',
      hv20: 0.2,
      ma20: 10,
      ma60: 12,
      trendMode: 'downtrend',
      buyCount: 0,
      sellCount: 0,
      netProfit: -50,
      evaluation: 'pause',
    }

    await act(async () => {
      await saveWeeklyReview(review)
    })

    const { result } = renderHook(() => useWeeklyReview('2026-01-05'))
    await waitFor(() => expect(result.current.review?.evaluation).toBe('pause'))
  })

  it('updates an existing review on save', async () => {
    await db.weeklyReviews.add({
      id: 'r1',
      weekEnding: '2026-01-05',
      hv20: 0.1,
      ma20: 1,
      ma60: 1,
      trendMode: 'oscillation',
      buyCount: 1,
      sellCount: 1,
      netProfit: 0,
      evaluation: 'normal',
    })

    const updated: WeeklyReview = {
      id: 'r1',
      weekEnding: '2026-01-05',
      hv20: 0.3,
      ma20: 2,
      ma60: 2,
      trendMode: 'uptrend',
      buyCount: 5,
      sellCount: 5,
      netProfit: 200,
      evaluation: 'attention',
    }

    await act(async () => {
      await saveWeeklyReview(updated)
    })

    const stored = await db.weeklyReviews.get('r1')
    expect(stored?.netProfit).toBe(200)
    expect(stored?.evaluation).toBe('attention')
  })
})
