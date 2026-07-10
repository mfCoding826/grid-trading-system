import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useDisciplineLogs, useDisciplineLog, saveDisciplineLog } from './useDisciplineLogs'
import { db } from '@/db/db'
import type { DisciplineLog } from '@/types'

describe('useDisciplineLogs', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('returns logs ordered by date descending', async () => {
    await db.disciplineLogs.bulkAdd([
      { id: 'l1', date: '2026-07-08', executedPlan: true, impulses: [], reflection: '', manualInterventionCount: 0, accuracyRate: 1 },
      { id: 'l2', date: '2026-07-10', executedPlan: true, impulses: [], reflection: '', manualInterventionCount: 0, accuracyRate: 1 },
      { id: 'l3', date: '2026-07-09', executedPlan: true, impulses: [], reflection: '', manualInterventionCount: 0, accuracyRate: 1 },
    ])

    const { result } = renderHook(() => useDisciplineLogs())
    await waitFor(() => expect(result.current.logs).toHaveLength(3))
    expect(result.current.logs.map((l) => l.date)).toEqual(['2026-07-10', '2026-07-09', '2026-07-08'])
  })

  it('queries log by date', async () => {
    await db.disciplineLogs.add({
      id: 'l1',
      date: '2026-07-10',
      netValue: 105000,
      weeklyProfit: 5000,
      executedPlan: true,
      impulses: [{ label: '追跌买入', had: true, executed: false }],
      reflection: '执行较好',
      manualInterventionCount: 1,
      accuracyRate: 0,
    })

    const { result } = renderHook(() => useDisciplineLog('2026-07-10'))
    await waitFor(() => expect(result.current.log).toBeDefined())
    expect(result.current.log?.netValue).toBe(105000)
    expect(result.current.log?.accuracyRate).toBe(0)
  })

  it('saves a log and reflects the update', async () => {
    const log: DisciplineLog = {
      id: 'l1',
      date: '2026-07-10',
      netValue: 100000,
      weeklyProfit: 0,
      executedPlan: false,
      impulses: [{ label: '情绪交易', had: true, executed: true }],
      reflection: '需要改进',
      manualInterventionCount: 2,
      accuracyRate: 1,
    }

    await act(async () => {
      await saveDisciplineLog(log)
    })

    const { result } = renderHook(() => useDisciplineLog('2026-07-10'))
    await waitFor(() => expect(result.current.log?.reflection).toBe('需要改进'))
  })

  it('updates an existing log on save', async () => {
    await db.disciplineLogs.add({
      id: 'l1',
      date: '2026-07-10',
      executedPlan: true,
      impulses: [],
      reflection: 'old',
      manualInterventionCount: 0,
      accuracyRate: 1,
    })

    const updated: DisciplineLog = {
      id: 'l1',
      date: '2026-07-10',
      executedPlan: false,
      impulses: [{ label: '手动干预', had: true, executed: false }],
      reflection: 'new',
      manualInterventionCount: 1,
      accuracyRate: 0,
    }

    await act(async () => {
      await saveDisciplineLog(updated)
    })

    const stored = await db.disciplineLogs.get('l1')
    expect(stored?.reflection).toBe('new')
    expect(stored?.manualInterventionCount).toBe(1)
  })
})
