import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DailyOps from './DailyOps'
import * as useAccount from '@/hooks/useAccount'
import * as useGridPlans from '@/hooks/useGridPlans'
import * as useTrades from '@/hooks/useTrades'
import * as useDailyChecklists from '@/hooks/useDailyChecklists'
import * as useLiveQueryModule from 'dexie-react-hooks'

vi.mock('@/hooks/useAccount')
vi.mock('@/hooks/useGridPlans')
vi.mock('@/hooks/useTrades')
vi.mock('@/hooks/useDailyChecklists')
vi.mock('dexie-react-hooks')

describe('DailyOps', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(useAccount.useAccount).mockReturnValue({ account: { id: 'a1', totalCapital: 100_000, reservedRatio: 0.2, idleYieldTarget: 0.02 } })
    vi.mocked(useGridPlans.useGridPlans).mockReturnValue({ plans: [] })
    vi.mocked(useTrades.useTrades).mockReturnValue({ trades: [], positions: [] })
    vi.mocked(useLiveQueryModule.useLiveQuery).mockReturnValue([])
    vi.mocked(useDailyChecklists.getOrCreateDailyChecklist).mockResolvedValue({
      id: 'draft-1',
      date: '2026-07-10',
      preMarket: {},
      intraMarket: {},
      postMarket: {},
      summary: '',
      emergencyTriggered: false,
    })
    vi.mocked(useDailyChecklists.saveDailyChecklist).mockResolvedValue(undefined)
  })

  it('renders pre-market, intra-market, post-market sections and save button', async () => {
    render(<DailyOps />)

    expect(screen.getByRole('heading', { name: /每日执行清单/ })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText(/盘前/)).toBeInTheDocument())
    expect(screen.getByText(/盘中/)).toBeInTheDocument()
    expect(screen.getByText(/盘后/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /保存清单/ })).toBeInTheDocument()
  })

  it('calls saveDailyChecklist when save button is clicked', async () => {
    render(<DailyOps />)
    await waitFor(() => expect(screen.getByRole('button', { name: /保存清单/ })).toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: /保存清单/ }))

    await waitFor(() => {
      expect(useDailyChecklists.saveDailyChecklist).toHaveBeenCalledTimes(1)
    })
  })

  it('uses the cash override value when entered', async () => {
    render(<DailyOps />)
    await waitFor(() => expect(screen.getByLabelText(/可用现金/)).toBeInTheDocument())

    const cashInput = screen.getByLabelText(/可用现金/)
    await userEvent.type(cashInput, '50000')
    expect(cashInput).toHaveValue(50000)
  })

  it('preserves a saved non-default cash value after interacting with the form', async () => {
    vi.mocked(useDailyChecklists.getOrCreateDailyChecklist).mockResolvedValue({
      id: 'draft-1',
      date: '2026-07-10',
      preMarket: { cash: 77777 },
      intraMarket: {},
      postMarket: {},
      summary: '',
      emergencyTriggered: false,
    })

    render(<DailyOps />)
    await waitFor(() => expect(screen.getByLabelText(/可用现金/)).toHaveValue(77777))

    const cashInput = screen.getByLabelText(/可用现金/)
    await userEvent.clear(cashInput)
    await userEvent.type(cashInput, '77777')

    await userEvent.click(screen.getByRole('button', { name: /保存清单/ }))

    await waitFor(() => {
      expect(useDailyChecklists.saveDailyChecklist).toHaveBeenCalledWith(
        expect.objectContaining({
          preMarket: expect.objectContaining({ cash: 77777 }),
        })
      )
    })
  })

  it('restores computed cash default when the cash override input is cleared', async () => {
    render(<DailyOps />)
    await waitFor(() => expect(screen.getByLabelText(/可用现金/)).toBeInTheDocument())

    const cashInput = screen.getByLabelText(/可用现金/)
    expect(cashInput).toHaveAttribute('placeholder', '100000')

    await userEvent.type(cashInput, '50000')
    await userEvent.clear(cashInput)
    expect(cashInput).toHaveValue(null)
    expect(cashInput).toHaveAttribute('placeholder', '100000')

    await userEvent.click(screen.getByRole('button', { name: /保存清单/ }))

    await waitFor(() => {
      expect(useDailyChecklists.saveDailyChecklist).toHaveBeenCalledWith(
        expect.objectContaining({
          preMarket: expect.objectContaining({ cash: 100000 }),
        })
      )
    })
  })
})
