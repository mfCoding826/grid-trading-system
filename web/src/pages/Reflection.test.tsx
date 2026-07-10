import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Reflection from './Reflection'
import * as useTrades from '@/hooks/useTrades'
import * as useWeeklyReviews from '@/hooks/useWeeklyReviews'
import * as useDisciplineLogs from '@/hooks/useDisciplineLogs'
import * as useLiveQueryModule from 'dexie-react-hooks'

vi.mock('@/hooks/useTrades')
vi.mock('@/hooks/useWeeklyReviews')
vi.mock('@/hooks/useDisciplineLogs')
vi.mock('dexie-react-hooks')

describe('Reflection', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(useTrades.useTrades).mockReturnValue({ trades: [], positions: [] })
    vi.mocked(useLiveQueryModule.useLiveQuery).mockReturnValue(undefined)
    vi.mocked(useWeeklyReviews.useWeeklyReview).mockReturnValue({ review: undefined })
    vi.mocked(useWeeklyReviews.saveWeeklyReview).mockResolvedValue(undefined)
    vi.mocked(useDisciplineLogs.useDisciplineLog).mockReturnValue({ log: undefined })
    vi.mocked(useDisciplineLogs.saveDisciplineLog).mockResolvedValue(undefined)
  })

  it('renders tabs and weekly review form elements', async () => {
    render(<Reflection />)

    expect(screen.getByRole('heading', { name: /复盘与纪律日志/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /周复盘/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /纪律日志/ })).toBeInTheDocument()

    await waitFor(() => expect(screen.getByLabelText(/周结束日/)).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /自动填充交易统计/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /保存周复盘/ })).toBeInTheDocument()
    expect(screen.getByLabelText(/HV20/)).toBeInTheDocument()
    expect(screen.getByLabelText(/MA20/)).toBeInTheDocument()
    expect(screen.getByLabelText(/MA60/)).toBeInTheDocument()
    expect(screen.getByLabelText(/趋势判断/)).toBeInTheDocument()
    expect(screen.getByLabelText(/本周评估/)).toBeInTheDocument()
  })

  it('calls saveWeeklyReview when weekly save button is clicked', async () => {
    render(<Reflection />)

    await waitFor(() => expect(screen.getByRole('button', { name: /保存周复盘/ })).toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: /保存周复盘/ }))

    await waitFor(() => {
      expect(useWeeklyReviews.saveWeeklyReview).toHaveBeenCalledTimes(1)
    })
  })

  it('renders discipline log form elements on the discipline tab', async () => {
    render(<Reflection />)

    await userEvent.click(screen.getByRole('tab', { name: /纪律日志/ }))

    await waitFor(() => expect(screen.getByLabelText(/日期/)).toBeInTheDocument())
    expect(screen.getByLabelText(/账户净值/)).toBeInTheDocument()
    expect(screen.getByLabelText(/周盈亏/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /保存纪律日志/ })).toBeInTheDocument()
    expect(screen.getByLabelText(/复盘记录/)).toBeInTheDocument()
    expect(screen.getByLabelText(/人工干预次数/)).toBeInTheDocument()
    expect(screen.getByText(/纪律准确率/)).toBeInTheDocument()
    expect(screen.getByText(/追跌买入/)).toBeInTheDocument()
    expect(screen.getByText(/冲高卖出/)).toBeInTheDocument()
    expect(screen.getByText(/临时改网格/)).toBeInTheDocument()
    expect(screen.getByText(/手动干预/)).toBeInTheDocument()
    expect(screen.getByText(/情绪交易/)).toBeInTheDocument()
  })

  it('calls saveDisciplineLog when discipline save button is clicked', async () => {
    render(<Reflection />)

    await userEvent.click(screen.getByRole('tab', { name: /纪律日志/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: /保存纪律日志/ })).toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: /保存纪律日志/ }))

    await waitFor(() => {
      expect(useDisciplineLogs.saveDisciplineLog).toHaveBeenCalledTimes(1)
    })
  })
})
