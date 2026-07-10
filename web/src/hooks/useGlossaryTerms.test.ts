import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useGlossaryTerms, saveGlossaryTerm, updateGlossaryTerm, deleteGlossaryTerm } from './useGlossaryTerms'
import { seedGlossaryTerms } from '@/db/seedGlossary'
import { db } from '@/db/db'

describe('useGlossaryTerms', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('seeds default terms when the table is empty', async () => {
    await seedGlossaryTerms()
    const { result } = renderHook(() => useGlossaryTerms())
    await waitFor(() => expect(result.current.terms.length).toBeGreaterThan(0))
    expect(result.current.terms.length).toBeGreaterThanOrEqual(18)
  })

  it('returns terms ordered by term ascending', async () => {
    await db.glossaryTerms.bulkAdd([
      { id: 't1', term: '网格间距', category: '策略', definition: 'd1', example: 'e1', relatedTerms: [] },
      { id: 't2', term: '基准价', category: '策略', definition: 'd2', example: 'e2', relatedTerms: [] },
      { id: 't3', term: '年化收益', category: '指标', definition: 'd3', example: 'e3', relatedTerms: [] },
    ])

    const { result } = renderHook(() => useGlossaryTerms())
    await waitFor(() => expect(result.current.terms).toHaveLength(3))
    expect(result.current.terms.map((t) => t.term)).toEqual(['基准价', '年化收益', '网格间距'])
  })

  it('adds a term and reflects the update', async () => {
    const { result } = renderHook(() => useGlossaryTerms())
    await waitFor(() => expect(result.current.terms).toHaveLength(0))

    await act(async () => {
      await saveGlossaryTerm({
        term: '测试术语',
        pinyin: 'cè shì shù yǔ',
        category: '策略',
        definition: '这是定义',
        example: '这是示例',
        source: '来源',
        relatedTerms: ['基准价'],
      })
    })

    await waitFor(() => expect(result.current.terms).toHaveLength(1))
    expect(result.current.terms[0].term).toBe('测试术语')
    expect(result.current.terms[0].category).toBe('策略')
  })

  it('updates an existing term', async () => {
    await db.glossaryTerms.add({
      id: 't1',
      term: '旧术语',
      category: '策略',
      definition: '旧定义',
      example: '旧示例',
      relatedTerms: [],
    })

    const { result } = renderHook(() => useGlossaryTerms())
    await waitFor(() => expect(result.current.terms).toHaveLength(1))

    await act(async () => {
      await updateGlossaryTerm('t1', {
        term: '新术语',
        category: '指标',
        definition: '新定义',
        example: '新示例',
        relatedTerms: ['年化收益'],
      })
    })

    await waitFor(() => expect(result.current.terms[0].term).toBe('新术语'))
    expect(result.current.terms[0].category).toBe('指标')
  })

  it('deletes a term', async () => {
    await db.glossaryTerms.add({
      id: 't1',
      term: '待删除',
      category: '风险',
      definition: 'd',
      example: 'e',
      relatedTerms: [],
    })

    const { result } = renderHook(() => useGlossaryTerms())
    await waitFor(() => expect(result.current.terms).toHaveLength(1))

    await act(async () => {
      await deleteGlossaryTerm('t1')
    })

    await waitFor(() => expect(result.current.terms).toHaveLength(0))
  })
})
