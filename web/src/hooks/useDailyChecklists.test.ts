import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import {
  useDailyChecklists,
  useDailyChecklist,
  saveDailyChecklist,
  getOrCreateDailyChecklist,
} from './useDailyChecklists'
import { db } from '@/db/db'
import type { DailyChecklist } from '@/types'

describe('useDailyChecklists', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('returns checklists ordered by date descending', async () => {
    await db.dailyChecklists.bulkAdd([
      { id: 'c1', date: '2026-07-08', preMarket: {}, intraMarket: {}, postMarket: {}, summary: '', emergencyTriggered: false },
      { id: 'c2', date: '2026-07-10', preMarket: {}, intraMarket: {}, postMarket: {}, summary: '', emergencyTriggered: false },
      { id: 'c3', date: '2026-07-09', preMarket: {}, intraMarket: {}, postMarket: {}, summary: '', emergencyTriggered: false },
    ])

    const { result } = renderHook(() => useDailyChecklists())
    await waitFor(() => expect(result.current.checklists).toHaveLength(3))
    expect(result.current.checklists.map((c) => c.date)).toEqual(['2026-07-10', '2026-07-09', '2026-07-08'])
  })

  it('queries checklist by date', async () => {
    await db.dailyChecklists.add({
      id: 'c1',
      date: '2026-07-10',
      preMarket: { conditionsChecked: true },
      intraMarket: {},
      postMarket: {},
      summary: '',
      emergencyTriggered: false,
    })

    const { result } = renderHook(() => useDailyChecklist('2026-07-10'))
    await waitFor(() => expect(result.current.checklist).toBeDefined())
    expect(result.current.checklist?.preMarket.conditionsChecked).toBe(true)
  })

  it('saves a checklist and reflects the update', async () => {
    const checklist: DailyChecklist = {
      id: 'c1',
      date: '2026-07-10',
      preMarket: { conditionsChecked: true },
      intraMarket: {},
      postMarket: {},
      summary: 'day one',
      emergencyTriggered: false,
    }

    await act(async () => {
      await saveDailyChecklist(checklist)
    })

    const { result } = renderHook(() => useDailyChecklist('2026-07-10'))
    await waitFor(() => expect(result.current.checklist?.summary).toBe('day one'))
  })

  it('updates an existing checklist on save', async () => {
    await db.dailyChecklists.add({
      id: 'c1',
      date: '2026-07-10',
      preMarket: {},
      intraMarket: {},
      postMarket: {},
      summary: 'old',
      emergencyTriggered: false,
    })

    const updated: DailyChecklist = {
      id: 'c1',
      date: '2026-07-10',
      preMarket: {},
      intraMarket: {},
      postMarket: {},
      summary: 'new',
      emergencyTriggered: true,
    }

    await act(async () => {
      await saveDailyChecklist(updated)
    })

    const stored = await db.dailyChecklists.get('c1')
    expect(stored?.summary).toBe('new')
    expect(stored?.emergencyTriggered).toBe(true)
  })

  it('returns a draft without saving when no checklist exists', async () => {
    const draft = await getOrCreateDailyChecklist('2026-07-10')
    expect(draft.date).toBe('2026-07-10')
    expect(draft.summary).toBe('')
    expect(draft.emergencyTriggered).toBe(false)
    expect(draft.id).toBeDefined()

    const stored = await db.dailyChecklists.where('date').equals('2026-07-10').first()
    expect(stored).toBeUndefined()
  })
})
