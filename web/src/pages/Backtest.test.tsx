import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Backtest from './Backtest'
import * as useAccount from '@/hooks/useAccount'
import * as useGridPlans from '@/hooks/useGridPlans'
import * as useBacktests from '@/hooks/useBacktests'
import * as backtestLib from '@/lib/backtest'
import type { BacktestResult, GridPlan } from '@/types'

vi.mock('@/hooks/useAccount')
vi.mock('@/hooks/useGridPlans')
vi.mock('@/hooks/useBacktests')
vi.mock('@/components/ui/select', () => ({
  Select: ({ value, onValueChange, children }: any) => (
    <select value={value} onChange={(e) => onValueChange?.(e.target.value)} data-testid="plan-select">
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ value, children }: any) => <option value={value}>{children}</option>,
}))
vi.mock('xlsx', () => ({
  read: vi.fn(() => ({
    SheetNames: ['Sheet1'],
    Sheets: { Sheet1: {} },
  })),
  utils: {
    sheet_to_json: vi.fn(() => [
      ['日期', '开盘', '最高', '最低', '收盘', '成交量'],
      ['2026-01-02', 1, 1, 1, 1, 1000],
    ]),
  },
}))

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

function mockBacktestResult(planId: string): BacktestResult {
  return {
    id: 'bt-1',
    planId,
    startDate: '2026-01-01',
    endDate: '2026-01-02',
    configSnapshot: makePlan({ id: planId, name: 'Plan' }),
    metrics: {
      totalCycles: 0,
      winRate: 0,
      avgProfitPerCycle: 0,
      annualizedReturnPct: 0,
      maxDrawdownPct: 0,
      maxHoldingDays: 0,
      sharpeRatio: 0,
    },
    equityCurve: [],
    trades: [],
    createdAt: Date.now(),
  }
}

describe('Backtest', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(useAccount.useAccount).mockReturnValue({
      account: { id: 'a1', totalCapital: 100_000, reservedRatio: 0.25, idleYieldTarget: 0.02 },
    })
    vi.mocked(useGridPlans.useGridPlans).mockReturnValue({
      plans: [makePlan({ id: 'p1', name: '测试计划' })],
    })
    vi.mocked(useBacktests.useBacktests).mockReturnValue({ results: [] })
    vi.mocked(useBacktests.saveBacktestResult).mockResolvedValue('bt-1')
  })

  it('calls runBacktest with the account reservedRatio', async () => {
    const spy = vi
      .spyOn(backtestLib, 'runBacktest')
      .mockReturnValue(mockBacktestResult('p1'))

    const { container } = render(<Backtest />)

    await userEvent.selectOptions(screen.getByTestId('plan-select'), 'p1')

    const file = new File(['dummy'], 'prices.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement
    await userEvent.upload(fileInput, file)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /运行回测/ })).not.toBeDisabled()
    })

    await userEvent.click(screen.getByRole('button', { name: /运行回测/ }))

    await waitFor(() => {
      expect(spy).toHaveBeenCalled()
    })

    expect(spy).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(Array),
      expect.objectContaining({
        totalCapital: 100_000,
        reservedRatio: 0.25,
      })
    )
  })
})
