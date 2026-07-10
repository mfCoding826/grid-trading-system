import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Glossary from './Glossary'
import * as useGlossaryTerms from '@/hooks/useGlossaryTerms'
import type { GlossaryTerm } from '@/types'

vi.mock('@/hooks/useGlossaryTerms')

describe('Glossary', () => {
  const sampleTerms: GlossaryTerm[] = [
    {
      id: 't1',
      term: '网格交易',
      pinyin: 'wǎng gé jiāo yì',
      category: '策略',
      definition: '按固定价格或比例设置若干买入/卖出档位，跌买涨卖的策略。',
      example: '沪深300ETF 在 3.6–4.2 元之间每隔 0.1 元挂一档。',
      relatedTerms: ['基准价'],
    },
    {
      id: 't2',
      term: '最大回撤',
      category: '风险',
      definition: '账户净值从前期高点下跌到低点的最大幅度。',
      example: '净值从 1.20 元跌到 1.00 元，最大回撤约 16.7%。',
      relatedTerms: ['止损线'],
    },
    {
      id: 't3',
      term: '夏普比率',
      category: '指标',
      definition: '衡量每承担一单位总风险所获得的超额收益。',
      example: '年化收益 12%、波动 10%、无风险利率 2%，夏普比率 ≈ 1.0。',
      relatedTerms: ['年化收益'],
    },
  ]

  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(useGlossaryTerms.useGlossaryTerms).mockReturnValue({ terms: sampleTerms })
    vi.mocked(useGlossaryTerms.saveGlossaryTerm).mockResolvedValue(undefined)
    vi.mocked(useGlossaryTerms.updateGlossaryTerm).mockResolvedValue(undefined)
    vi.mocked(useGlossaryTerms.deleteGlossaryTerm).mockResolvedValue(undefined)
  })

  it('renders header, search input, category filter and term list', async () => {
    render(<Glossary />)

    expect(screen.getByRole('heading', { name: /名词解释/ })).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/搜索术语或定义/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /添加术语/ })).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByText('网格交易')).toBeInTheDocument()
      expect(screen.getByText('最大回撤')).toBeInTheDocument()
      expect(screen.getByText('夏普比率')).toBeInTheDocument()
    })
  })

  it('filters terms by search query', async () => {
    render(<Glossary />)
    const searchInput = screen.getByPlaceholderText(/搜索术语或定义/)

    await userEvent.type(searchInput, '回撤')

    await waitFor(() => {
      expect(screen.getByText('最大回撤')).toBeInTheDocument()
      expect(screen.queryByText('网格交易')).not.toBeInTheDocument()
      expect(screen.queryByText('夏普比率')).not.toBeInTheDocument()
    })
  })

  it('opens add term dialog when add button is clicked', async () => {
    render(<Glossary />)
    await userEvent.click(screen.getByRole('button', { name: /添加术语/ }))

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: /添加术语/ })).toBeInTheDocument()
    })
  })
})
