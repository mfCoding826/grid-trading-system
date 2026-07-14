import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import GridPlanDetail from './GridPlanDetail'
import * as useGridPlans from '@/hooks/useGridPlans'
import * as useEtfs from '@/hooks/useEtfs'
import * as useTrades from '@/hooks/useTrades'
import * as useAccount from '@/hooks/useAccount'
import type { GridPlan, GridLevel, Trade, Etf } from '@/types'

vi.mock('@/hooks/useGridPlans')
vi.mock('@/hooks/useEtfs')
vi.mock('@/hooks/useTrades')
vi.mock('@/hooks/useAccount')

function makePlan(overrides: Partial<GridPlan> & { id: string; name: string }): GridPlan {
  return {
    etfId: 'etf-1',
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
    ...overrides,
  }
}

function makeLevel(overrides: Partial<GridLevel> & { id: string; planId: string }): GridLevel {
  return {
    levelIndex: 0,
    gridType: 'small',
    buyPrice: 1.0,
    sellPrice: 1.05,
    baseAmount: 10_000,
    actualAmount: 10_000,
    coefficient: 1,
    shares: 10_000,
    status: 'pending',
    tradeIds: [],
    ...overrides,
  }
}

function makeTrade(overrides: Partial<Trade> & { id: string; planId: string; gridLevelId: string }): Trade {
  return {
    side: 'buy',
    date: '2026-07-10',
    price: 1.0,
    shares: 1000,
    amount: 1000,
    fee: 0.05,
    costBasis: 1000,
    type: 'manual',
    ...overrides,
  } as Trade
}

const deleteTradeSpy = vi.fn()

function renderPlanDetail(planId = 'p1') {
  return render(
    <MemoryRouter initialEntries={[`/plans/${planId}`]}>
      <Routes>
        <Route path="/plans/:id" element={<GridPlanDetail />} />
      </Routes>
    </MemoryRouter>
  )
}

describe('GridPlanDetail', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(useGridPlans.useGridPlan).mockReturnValue({ plan: makePlan({ id: 'p1', name: '沪深300网格' }) })
    vi.mocked(useGridPlans.useGridLevels).mockReturnValue({ levels: [makeLevel({ id: 'l1', planId: 'p1' })] })
    vi.mocked(useEtfs.useEtfs).mockReturnValue({ etfs: [{ id: 'etf-1', code: '510300', name: '沪深300ETF', category: '宽基' } as Etf] })
    vi.mocked(useTrades.useTrades).mockReturnValue({ trades: [], positions: [] })
    vi.mocked(useTrades.deleteTrade).mockImplementation(deleteTradeSpy)
    vi.mocked(useAccount.useAccount).mockReturnValue({ account: { id: 'a1', totalCapital: 100_000, reservedRatio: 0.2, idleYieldTarget: 0.02, commissionRate: 0.00005 } })
  })

  it('renders plan header and grid table', () => {
    renderPlanDetail()
    expect(screen.getByRole('heading', { name: /沪深300网格/ })).toBeInTheDocument()
    expect(screen.getByText(/网格表/)).toBeInTheDocument()
    expect(screen.getByText(/暂无交易记录/)).toBeInTheDocument()
  })

  it('renders PnL overview with cost, estimated profit and actual profit', () => {
    vi.mocked(useTrades.useTrades).mockReturnValue({
      trades: [
        makeTrade({ id: 't1', planId: 'p1', gridLevelId: 'l1', side: 'buy', shares: 1000, amount: 1000, fee: 0.5 }),
        makeTrade({ id: 't2', planId: 'p1', gridLevelId: 'l1', side: 'sell', shares: 1000, amount: 1050, fee: 0.5 }),
      ],
      positions: [],
    })

    renderPlanDetail()

    const overviewHeading = screen.getByText(/收益概览/)
    expect(overviewHeading).toBeInTheDocument()
    const card = overviewHeading.closest('div[class*="rounded-lg"]')
    expect(card).toBeInTheDocument()
    if (!card) return

    expect(within(card as HTMLElement).getByText(/成本/)).toBeInTheDocument()
    expect(within(card as HTMLElement).getByText(/预估利润/)).toBeInTheDocument()
    expect(within(card as HTMLElement).getByText(/实际利润/)).toBeInTheDocument()
    expect(within(card as HTMLElement).getAllByText('0.00').length).toBeGreaterThanOrEqual(1)
    expect(within(card as HTMLElement).getByText('49.00')).toBeInTheDocument()
  })

  it('lists trades with undo buttons', () => {
    vi.mocked(useTrades.useTrades).mockReturnValue({
      trades: [
        makeTrade({ id: 't1', planId: 'p1', gridLevelId: 'l1', side: 'buy', shares: 1000 }),
        makeTrade({ id: 't2', planId: 'p1', gridLevelId: 'l1', side: 'sell', shares: 500 }),
      ],
      positions: [],
    })

    renderPlanDetail()

    const tradeTable = screen.getByRole('table', { name: /交易记录/ })
    expect(within(tradeTable).getByText(/买入/)).toBeInTheDocument()
    expect(within(tradeTable).getByText(/卖出/)).toBeInTheDocument()
    const undoButtons = within(tradeTable).getAllByRole('button', { name: /撤销/ })
    expect(undoButtons).toHaveLength(2)
  })

  it('calls deleteTrade when undo is clicked', () => {
    vi.mocked(useTrades.useTrades).mockReturnValue({
      trades: [makeTrade({ id: 't1', planId: 'p1', gridLevelId: 'l1' })],
      positions: [],
    })

    renderPlanDetail()

    const undoButton = screen.getByRole('button', { name: /撤销/ })
    fireEvent.click(undoButton)
    expect(deleteTradeSpy).toHaveBeenCalledWith('t1')
  })
})
