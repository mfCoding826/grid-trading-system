import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Positions from './Positions'
import * as useGridPlans from '@/hooks/useGridPlans'
import * as useTrades from '@/hooks/useTrades'
import * as useAccount from '@/hooks/useAccount'
import type { GridPlan, GridLevel, Position, Trade } from '@/types'

vi.mock('@/hooks/useGridPlans')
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
    status: 'bought',
    tradeIds: [],
    ...overrides,
  }
}

function makePosition(overrides: Partial<Position> & { id: string; planId: string; gridLevelId: string }): Position {
  return {
    shares: 1000,
    avgCost: 1.0,
    status: 'open',
    retainedShares: 0,
    ...overrides,
  } as Position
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

function renderPositions() {
  return render(
    <MemoryRouter>
      <Positions />
    </MemoryRouter>
  )
}

describe('Positions', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(useAccount.useAccount).mockReturnValue({ account: { id: 'a1', totalCapital: 100_000, reservedRatio: 0.2, idleYieldTarget: 0.02, commissionRate: 0.00005 } })
    vi.mocked(useGridPlans.useGridPlans).mockReturnValue({ plans: [] })
    vi.mocked(useGridPlans.useGridLevels).mockReturnValue({ levels: [] })
    vi.mocked(useGridPlans.useAllGridLevels).mockReturnValue({ levels: [] })
    vi.mocked(useTrades.useTrades).mockReturnValue({ trades: [], positions: [] })
  })

  it('renders holdings overview form and empty state', () => {
    renderPositions()
    expect(screen.getByRole('heading', { name: /模拟持仓/ })).toBeInTheDocument()
    expect(screen.getByText(/录入成交/)).toBeInTheDocument()
    expect(screen.getByText(/持仓概览/)).toBeInTheDocument()
    expect(screen.getByText(/暂无持仓/)).toBeInTheDocument()
  })

  it('lists open positions across all plans by default', () => {
    vi.mocked(useGridPlans.useGridPlans).mockReturnValue({
      plans: [
        makePlan({ id: 'p1', name: '沪深300网格' }),
        makePlan({ id: 'p2', name: '中证500网格' }),
      ],
    })
    vi.mocked(useGridPlans.useAllGridLevels).mockReturnValue({
      levels: [
        makeLevel({ id: 'l1', planId: 'p1', levelIndex: 0 }),
        makeLevel({ id: 'l2', planId: 'p2', levelIndex: 1 }),
      ],
    })
    vi.mocked(useTrades.useTrades).mockReturnValue({
      trades: [
        makeTrade({ id: 't1', planId: 'p1', gridLevelId: 'l1' }),
        makeTrade({ id: 't2', planId: 'p2', gridLevelId: 'l2' }),
      ],
      positions: [
        makePosition({ id: 'pos1', planId: 'p1', gridLevelId: 'l1', shares: 1000 }),
        makePosition({ id: 'pos2', planId: 'p2', gridLevelId: 'l2', shares: 2000 }),
      ],
    })

    renderPositions()

    const table = screen.getByRole('table', { name: /持仓概览/ })
    expect(within(table).getByText(/沪深300网格/)).toBeInTheDocument()
    expect(within(table).getByText(/中证500网格/)).toBeInTheDocument()
    expect(within(table).getByText('1000')).toBeInTheDocument()
    expect(within(table).getByText('2000')).toBeInTheDocument()
  })

  it('renders trade history', () => {
    vi.mocked(useGridPlans.useGridPlans).mockReturnValue({
      plans: [makePlan({ id: 'p1', name: '沪深300网格' })],
    })
    vi.mocked(useGridPlans.useAllGridLevels).mockReturnValue({
      levels: [makeLevel({ id: 'l1', planId: 'p1', levelIndex: 0 })],
    })
    vi.mocked(useTrades.useTrades).mockReturnValue({
      trades: [makeTrade({ id: 't1', planId: 'p1', gridLevelId: 'l1', side: 'buy', shares: 1000 })],
      positions: [makePosition({ id: 'pos1', planId: 'p1', gridLevelId: 'l1', shares: 1000 })],
    })

    renderPositions()

    const tradeTable = screen.getByRole('table', { name: /交易流水/ })
    expect(within(tradeTable).getByText(/买入/)).toBeInTheDocument()
    expect(within(tradeTable).getByText('1000')).toBeInTheDocument()
  })
})
