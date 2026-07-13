import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Settings from './Settings'
import * as useAccount from '@/hooks/useAccount'

vi.mock('@/hooks/useAccount')

describe('Settings', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(useAccount.useAccount).mockReturnValue({
      account: { id: 'a1', totalCapital: 100_000, reservedRatio: 0.2, idleYieldTarget: 0.02 },
    })
    vi.mocked(useAccount.updateAccount).mockResolvedValue(1)
  })

  it('renders account inputs and data management buttons', () => {
    render(<Settings />)

    expect(screen.getByRole('heading', { name: /设置/ })).toBeInTheDocument()
    expect(screen.getByLabelText(/总资金/)).toHaveValue('100000.00')
    expect(screen.getByLabelText(/预留比例/)).toHaveValue('20')
    expect(screen.getByLabelText(/闲钱收益目标/)).toHaveValue('2.00')
    expect(screen.getByRole('button', { name: /保存账户设置/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /导出数据/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /导入数据/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /清空所有数据/ })).toBeInTheDocument()
    expect(screen.getByText(/版本/)).toBeInTheDocument()
  })

  it('updates account fields and calls updateAccount on save', async () => {
    render(<Settings />)

    const totalInput = screen.getByLabelText(/总资金/)
    const reservedInput = screen.getByLabelText(/预留比例/)
    const idleInput = screen.getByLabelText(/闲钱收益目标/)

    await userEvent.clear(totalInput)
    await userEvent.type(totalInput, '150000')
    await userEvent.clear(reservedInput)
    await userEvent.type(reservedInput, '25')
    await userEvent.clear(idleInput)
    await userEvent.type(idleInput, '3.5')

    await userEvent.click(screen.getByRole('button', { name: /保存账户设置/ }))

    await waitFor(() => {
      expect(useAccount.updateAccount).toHaveBeenCalledWith('a1', {
        totalCapital: 150000,
        reservedRatio: 0.25,
        idleYieldTarget: 0.035,
      })
    })
  })
})
