import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Emergency from './Emergency'
import * as useAccount from '@/hooks/useAccount'
import * as useGridPlans from '@/hooks/useGridPlans'
import * as useEtfs from '@/hooks/useEtfs'
import type { GridPlan } from '@/types'

vi.mock('@/hooks/useAccount')
vi.mock('@/hooks/useGridPlans')
vi.mock('@/hooks/useEtfs')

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

describe('Emergency', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(useAccount.useAccount).mockReturnValue({
      account: { id: 'a1', totalCapital: 100_000, reservedRatio: 0, idleYieldTarget: 0.02, commissionRate: 0.00005 },
    })
    vi.mocked(useGridPlans.useGridPlans).mockReturnValue({ plans: [] })
    vi.mocked(useGridPlans.useGridLevels).mockReturnValue({ levels: [] })
    vi.mocked(useGridPlans.updateGridPlan).mockResolvedValue(1)
    vi.mocked(useEtfs.useEtfs).mockReturnValue({
      etfs: [{ id: 'etf-1', code: '510300', name: '沪深300', category: '宽基' }],
    })
  })

  it('renders page header, checklist and pause-all button', () => {
    render(<Emergency />)

    expect(screen.getByRole('heading', { name: /应急预案/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /暂停全部网格/ })).toBeInTheDocument()
    expect(screen.getByText(/停止新买入/)).toBeInTheDocument()
    expect(screen.getByText(/保留底仓/)).toBeInTheDocument()
    expect(screen.getByText(/记录原因/)).toBeInTheDocument()
    expect(screen.getByText(/通知自己/)).toBeInTheDocument()
  })

  it('renders cards for active and paused plans', () => {
    vi.mocked(useGridPlans.useGridPlans).mockReturnValue({
      plans: [
        makePlan({ id: 'p1', name: 'Active Plan' }),
        makePlan({ id: 'p2', name: 'Paused Plan', status: 'paused' }),
      ],
    })

    render(<Emergency />)

    expect(screen.getByText(/Active Plan/)).toBeInTheDocument()
    expect(screen.getByText(/Paused Plan/)).toBeInTheDocument()
    expect(screen.getAllByText(/510300 沪深300/)).toHaveLength(2)
  })

  it('pauses all active plans when pause-all button is clicked', async () => {
    vi.mocked(useGridPlans.useGridPlans).mockReturnValue({
      plans: [
        makePlan({ id: 'p1', name: 'Plan One' }),
        makePlan({ id: 'p2', name: 'Plan Two' }),
        makePlan({ id: 'p3', name: 'Plan Three', status: 'paused' }),
      ],
    })

    render(<Emergency />)

    await userEvent.click(screen.getByRole('button', { name: /暂停全部网格/ }))

    await waitFor(() => {
      expect(useGridPlans.updateGridPlan).toHaveBeenCalledTimes(2)
    })
    expect(useGridPlans.updateGridPlan).toHaveBeenCalledWith('p1', { status: 'paused' })
    expect(useGridPlans.updateGridPlan).toHaveBeenCalledWith('p2', { status: 'paused' })
  })
})
