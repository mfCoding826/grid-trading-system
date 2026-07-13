import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Dashboard from './Dashboard'
import * as useAccount from '@/hooks/useAccount'
import * as useGridPlans from '@/hooks/useGridPlans'
import * as useTrades from '@/hooks/useTrades'
import * as useDailyChecklists from '@/hooks/useDailyChecklists'
import * as useBacktests from '@/hooks/useBacktests'
import * as useLiveQueryModule from 'dexie-react-hooks'
import type { BacktestResult, DailyChecklist, GridPlan, Trade } from '@/types'

vi.mock('@/hooks/useAccount')
vi.mock('@/hooks/useGridPlans')
vi.mock('@/hooks/useTrades')
vi.mock('@/hooks/useDailyChecklists')
vi.mock('@/hooks/useBacktests')
vi.mock('dexie-react-hooks')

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

function makeBacktest(overrides: Partial<BacktestResult> & { id: string; planId: string }): BacktestResult {
  return {
    startDate: '2026-01-01',
    endDate: '2026-06-30',
    configSnapshot: makePlan({ id: overrides.planId, name: 'Plan' }),
    metrics: {
      totalCycles: 10,
      winRate: 0.6,
      avgProfitPerCycle: 100,
      annualizedReturnPct: 0.12,
      maxDrawdownPct: 0.05,
      maxHoldingDays: 20,
      sharpeRatio: 1.5,
    },
    equityCurve: [
      { date: '2026-01-01', totalAssets: 100_000 },
      { date: '2026-06-30', totalAssets: 110_000 },
    ],
    trades: [],
    createdAt: Date.now(),
    ...overrides,
  }
}

function makeTrade(overrides: Partial<Trade> & { id: string }): Trade {
  return {
    planId: 'p1',
    gridLevelId: 'l1',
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

function renderDashboard() {
  return render(
    <MemoryRouter>
      <Dashboard />
    </MemoryRouter>
  )
}

describe('Dashboard', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(useAccount.useAccount).mockReturnValue({
      account: { id: 'a1', totalCapital: 100_000, reservedRatio: 0.2, idleYieldTarget: 0.02 },
    })
    vi.mocked(useGridPlans.useGridPlans).mockReturnValue({ plans: [] })
    vi.mocked(useTrades.useTrades).mockReturnValue({ trades: [], positions: [] })
    vi.mocked(useDailyChecklists.useDailyChecklist).mockReturnValue({ checklist: undefined })
    vi.mocked(useBacktests.useBacktests).mockReturnValue({ results: [] })
    vi.mocked(useLiveQueryModule.useLiveQuery).mockReturnValue([])
  })

  it('renders KPI cards and page header', () => {
    renderDashboard()

    expect(screen.getByRole('heading', { name: /首页/ })).toBeInTheDocument()
    expect(screen.getByText(/总资金/)).toBeInTheDocument()
    expect(screen.getByText(/预留资金/)).toBeInTheDocument()
    expect(screen.getByText(/可投现金/)).toBeInTheDocument()
    expect(screen.getByText(/计划状态/)).toBeInTheDocument()
    expect(screen.getByText(/持仓市值/)).toBeInTheDocument()
    expect(screen.getByText(/底仓占比/)).toBeInTheDocument()
    expect(screen.getByText(/现金覆盖率/)).toBeInTheDocument()
    expect(screen.getByText(/今日清单/)).toBeInTheDocument()
    expect(screen.getByText(/最高应急等级/)).toBeInTheDocument()
  })

  it('renders empty chart container when no backtests exist', () => {
    renderDashboard()

    expect(screen.getByTestId('equity-curve-chart')).toBeInTheDocument()
    expect(screen.getByText(/暂无回测结果/)).toBeInTheDocument()
  })

  it('renders chart and emergency quick link when backtest exists', () => {
    vi.mocked(useBacktests.useBacktests).mockReturnValue({
      results: [makeBacktest({ id: 'bt1', planId: 'p1' })],
    })

    renderDashboard()

    expect(screen.getByTestId('equity-curve-chart')).toBeInTheDocument()
    expect(screen.queryByText(/暂无回测结果/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /应急预案/ })).toBeInTheDocument()
  })

  it('renders recent trades list', () => {
    vi.mocked(useGridPlans.useGridPlans).mockReturnValue({
      plans: [makePlan({ id: 'p1', name: '沪深300网格' })],
    })
    vi.mocked(useTrades.useTrades).mockReturnValue({
      trades: [makeTrade({ id: 't1', planId: 'p1', side: 'buy' }), makeTrade({ id: 't2', planId: 'p1', side: 'sell' })],
      positions: [],
    })

    renderDashboard()

    expect(screen.getByText(/最近成交/)).toBeInTheDocument()
    expect(screen.getAllByText(/沪深300网格/)).toHaveLength(2)
    expect(screen.getByText(/买入/)).toBeInTheDocument()
    expect(screen.getByText(/卖出/)).toBeInTheDocument()
  })

  it('shows checklist progress when today checklist exists', () => {
    const checklist: DailyChecklist = {
      id: 'c1',
      date: new Date().toISOString().slice(0, 10),
      preMarket: { conditionsChecked: true, newsChecked: false },
      intraMarket: {},
      postMarket: {},
      summary: '',
      emergencyTriggered: false,
    }
    vi.mocked(useDailyChecklists.useDailyChecklist).mockReturnValue({ checklist })

    renderDashboard()

    expect(screen.getByText(/1 \/ 2/)).toBeInTheDocument()
  })
})
