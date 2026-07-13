import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import HeldPlans from './HeldPlans'
import * as useGridPlans from '@/hooks/useGridPlans'
import * as useTrades from '@/hooks/useTrades'
import type { GridPlan, Position, Trade } from '@/types'

vi.mock('@/hooks/useGridPlans')
vi.mock('@/hooks/useTrades')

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

function renderHeldPlans() {
  return render(
    <MemoryRouter>
      <HeldPlans />
    </MemoryRouter>
  )
}

describe('HeldPlans', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(useGridPlans.useGridPlans).mockReturnValue({ plans: [] })
    vi.mocked(useTrades.useTrades).mockReturnValue({ trades: [], positions: [] })
  })

  it('renders empty state when no holdings', () => {
    renderHeldPlans()
    expect(screen.getByRole('heading', { name: /已持有计划/ })).toBeInTheDocument()
    expect(screen.getByText(/暂无持有计划/)).toBeInTheDocument()
  })

  it('lists plans with open positions', () => {
    vi.mocked(useGridPlans.useGridPlans).mockReturnValue({
      plans: [
        makePlan({ id: 'p1', name: '沪深300网格' }),
        makePlan({ id: 'p2', name: '中证500网格' }),
      ],
    })
    vi.mocked(useTrades.useTrades).mockReturnValue({
      trades: [
        makeTrade({ id: 't1', planId: 'p1', gridLevelId: 'l1' }),
        makeTrade({ id: 't2', planId: 'p2', gridLevelId: 'l2' }),
      ],
      positions: [
        makePosition({ id: 'pos1', planId: 'p1', gridLevelId: 'l1', shares: 1000, avgCost: 1.0 }),
        makePosition({ id: 'pos2', planId: 'p2', gridLevelId: 'l2', shares: 0, avgCost: 1.0 }),
      ],
    })

    renderHeldPlans()

    const table = screen.getByRole('table')
    expect(within(table).getByText(/沪深300网格/)).toBeInTheDocument()
    expect(within(table).queryByText(/中证500网格/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /查看详情/ })).toHaveAttribute('href', '/plans/p1')
  })

  it('aggregates multiple positions for the same plan', () => {
    vi.mocked(useGridPlans.useGridPlans).mockReturnValue({
      plans: [makePlan({ id: 'p1', name: '沪深300网格' })],
    })
    vi.mocked(useTrades.useTrades).mockReturnValue({
      trades: [makeTrade({ id: 't1', planId: 'p1', gridLevelId: 'l1', date: '2026-07-10' })],
      positions: [
        makePosition({ id: 'pos1', planId: 'p1', gridLevelId: 'l1', shares: 1000, avgCost: 1.0 }),
        makePosition({ id: 'pos2', planId: 'p1', gridLevelId: 'l2', shares: 2000, avgCost: 0.95 }),
      ],
    })

    renderHeldPlans()

    expect(screen.getByText('3000')).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
    expect(screen.getByText('2026-07-10')).toBeInTheDocument()
  })
})
