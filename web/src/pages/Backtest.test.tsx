import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Backtest from './Backtest'
import * as useAccount from '@/hooks/useAccount'
import * as useGridPlans from '@/hooks/useGridPlans'
import * as useBacktests from '@/hooks/useBacktests'
import * as backtestLib from '@/lib/backtest'
import { db } from '@/db/db'
import type { BacktestResult, GridPlan, PriceBar } from '@/types'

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

function makeSheetRows(count: number) {
  const rows: any[][] = [['日期', '开盘', '最高', '最低', '收盘', '成交量']]
  let year = 2026
  let month = 1
  let day = 1
  for (let i = 0; i < count; i++) {
    rows.push([`${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, 1, 1, 1, 1, 1000])
    day++
    if (day > 28) {
      day = 1
      month++
    }
    if (month > 12) {
      month = 1
      year++
    }
  }
  return rows
}

vi.mock('xlsx', () => {
  const rows80 = makeSheetRows(80)
  return {
    read: vi.fn(() => ({
      SheetNames: ['Sheet1'],
      Sheets: { Sheet1: {} },
    })),
    utils: {
      sheet_to_json: vi.fn(() => rows80),
    },
  }
})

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

const FIRST_MOCK_DATE = '2026-01-01'
const LAST_MOCK_DATE = '2026-03-24'

describe('Backtest', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(useAccount.useAccount).mockReturnValue({
      account: { id: 'a1', totalCapital: 100_000, reservedRatio: 0.25, idleYieldTarget: 0.02, commissionRate: 0.00005 },
    })
    vi.mocked(useGridPlans.useGridPlans).mockReturnValue({
      plans: [makePlan({ id: 'p1', name: '测试计划' })],
    })
    vi.mocked(useBacktests.useBacktests).mockReturnValue({ results: [] })
    vi.mocked(useBacktests.saveBacktestResult).mockResolvedValue('bt-1')
  })

  async function uploadFile(container: HTMLElement) {
    const file = new File(['dummy'], 'prices.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement
    await userEvent.upload(fileInput, file)
  }

  it('sets default date range to full uploaded data when fewer than 504 bars', async () => {
    const { container } = render(<Backtest />)
    await userEvent.selectOptions(screen.getByTestId('plan-select'), 'p1')
    await uploadFile(container)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /运行回测/ })).not.toBeDisabled()
    })

    const inputs = container.querySelectorAll('input[type="date"]')
    const startInput = inputs[0] as HTMLInputElement
    const endInput = inputs[1] as HTMLInputElement
    expect(startInput.value).toBe(FIRST_MOCK_DATE)
    expect(endInput.value).toBe(LAST_MOCK_DATE)
  })

  it('calls runBacktest with the account reservedRatio and filtered prices', async () => {
    const spy = vi
      .spyOn(backtestLib, 'runBacktest')
      .mockReturnValue(mockBacktestResult('p1'))

    const { container } = render(<Backtest />)

    await userEvent.selectOptions(screen.getByTestId('plan-select'), 'p1')
    await uploadFile(container)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /运行回测/ })).not.toBeDisabled()
    })

    await userEvent.click(screen.getByRole('button', { name: /运行回测/ }))

    await waitFor(() => {
      expect(spy).toHaveBeenCalled()
    })

    expect(spy).toHaveBeenCalledWith(
      expect.anything(),
      expect.arrayContaining([
        expect.objectContaining({ date: FIRST_MOCK_DATE }),
        expect.objectContaining({ date: LAST_MOCK_DATE }),
      ]),
      expect.objectContaining({
        totalCapital: 100_000,
        reservedRatio: 0.25,
      })
    )
    const passedPrices = spy.mock.calls[0][1] as PriceBar[]
    expect(passedPrices.length).toBe(80)
  })

  it('filters prices by selected date range before calling runBacktest', async () => {
    const spy = vi
      .spyOn(backtestLib, 'runBacktest')
      .mockReturnValue(mockBacktestResult('p1'))

    const { container } = render(<Backtest />)
    await userEvent.selectOptions(screen.getByTestId('plan-select'), 'p1')
    await uploadFile(container)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /运行回测/ })).not.toBeDisabled()
    })

    const inputs = container.querySelectorAll('input[type="date"]')
    const startInput = inputs[0] as HTMLInputElement
    const endInput = inputs[1] as HTMLInputElement

    await userEvent.clear(startInput)
    await userEvent.type(startInput, '2026-01-01')
    await userEvent.clear(endInput)
    await userEvent.type(endInput, '2026-03-14')

    await userEvent.click(screen.getByRole('button', { name: /运行回测/ }))

    await waitFor(() => {
      expect(spy).toHaveBeenCalled()
    })

    const passedPrices = spy.mock.calls[0][1] as PriceBar[]
    expect(passedPrices.length).toBe(70)
    expect(passedPrices[0].date).toBe('2026-01-01')
    expect(passedPrices[passedPrices.length - 1].date).toBe('2026-03-14')
  })

  it('persists the full uploaded prices, not just the selected range', async () => {
    vi.spyOn(backtestLib, 'runBacktest').mockReturnValue(mockBacktestResult('p1'))

    const { container } = render(<Backtest />)
    await userEvent.selectOptions(screen.getByTestId('plan-select'), 'p1')
    await uploadFile(container)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /运行回测/ })).not.toBeDisabled()
    })

    const inputs = container.querySelectorAll('input[type="date"]')
    const startInput = inputs[0] as HTMLInputElement
    const endInput = inputs[1] as HTMLInputElement

    await userEvent.clear(startInput)
    await userEvent.type(startInput, '2026-02-01')
    await userEvent.clear(endInput)
    await userEvent.type(endInput, '2026-02-10')

    await userEvent.click(screen.getByRole('button', { name: /运行回测/ }))

    await waitFor(async () => {
      const stored = await db.priceHistory.where('etfId').equals('etf-1').sortBy('date')
      expect(stored.length).toBe(80)
    })
  })

  it('disables run button and shows alert when start date is after end date', async () => {
    const spy = vi.spyOn(backtestLib, 'runBacktest').mockReturnValue(mockBacktestResult('p1'))
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})

    const { container } = render(<Backtest />)
    await userEvent.selectOptions(screen.getByTestId('plan-select'), 'p1')
    await uploadFile(container)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /运行回测/ })).not.toBeDisabled()
    })

    const inputs = container.querySelectorAll('input[type="date"]')
    const startInput = inputs[0] as HTMLInputElement
    const endInput = inputs[1] as HTMLInputElement

    await userEvent.clear(startInput)
    await userEvent.type(startInput, '2026-03-01')
    await userEvent.clear(endInput)
    await userEvent.type(endInput, '2026-01-01')

    const runButton = screen.getByRole('button', { name: /运行回测/ })
    expect(runButton).toBeDisabled()

    await userEvent.click(runButton)
    expect(spy).not.toHaveBeenCalled()
    expect(alertSpy).not.toHaveBeenCalled()
  })

  it('shows alert when selected range has fewer than 70 bars', async () => {
    const spy = vi.spyOn(backtestLib, 'runBacktest').mockReturnValue(mockBacktestResult('p1'))
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})

    const { container } = render(<Backtest />)
    await userEvent.selectOptions(screen.getByTestId('plan-select'), 'p1')
    await uploadFile(container)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /运行回测/ })).not.toBeDisabled()
    })

    const inputs = container.querySelectorAll('input[type="date"]')
    const startInput = inputs[0] as HTMLInputElement
    const endInput = inputs[1] as HTMLInputElement

    await userEvent.clear(startInput)
    await userEvent.type(startInput, '2026-01-01')
    await userEvent.clear(endInput)
    await userEvent.type(endInput, '2026-01-10')

    await userEvent.click(screen.getByRole('button', { name: /运行回测/ }))

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('回测区间至少需要 70 根 K 线')
    })
    expect(spy).not.toHaveBeenCalled()
  })
})
