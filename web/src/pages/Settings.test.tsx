import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Settings from './Settings'
import * as useAccount from '@/hooks/useAccount'
import { db } from '@/db/db'

vi.mock('@/hooks/useAccount')
vi.mock('@/db/seed', () => ({
  seedEtfs: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('@/db/seedGlossary', () => ({
  seedGlossaryTerms: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('@/db/db', async () => {
  const actual = await vi.importActual('@/db/db')
  return {
    ...actual,
    getOrCreateAccount: vi.fn().mockResolvedValue({
      id: 'seeded-account',
      totalCapital: 100_000,
      reservedRatio: 0.2,
      idleYieldTarget: 0.02,
      commissionRate: 0.00005,
    }),
  }
})

describe('Settings', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    vi.mocked(useAccount.useAccount).mockReturnValue({
      account: { id: 'a1', totalCapital: 100_000, reservedRatio: 0.205, idleYieldTarget: 0.02, commissionRate: 0.00005 },
    })
    vi.mocked(useAccount.updateAccount).mockResolvedValue(1)
    await db.delete()
    await db.open()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders account inputs and data management buttons', () => {
    render(<Settings />)

    expect(screen.getByRole('heading', { name: /设置/ })).toBeInTheDocument()
    expect(screen.getByLabelText(/总资金/)).toHaveValue(100000.00)
    expect(screen.getByLabelText(/预留比例/)).toHaveValue(20.50)
    expect(screen.getByLabelText(/闲钱收益目标/)).toHaveValue(2.00)
    expect(screen.getByLabelText(/ETF 手续费率/)).toHaveValue(0.50)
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
    const commissionInput = screen.getByLabelText(/ETF 手续费率/)

    await userEvent.clear(totalInput)
    await userEvent.type(totalInput, '150000')
    await userEvent.clear(reservedInput)
    await userEvent.type(reservedInput, '25')
    await userEvent.clear(idleInput)
    await userEvent.type(idleInput, '3.5')
    await userEvent.clear(commissionInput)
    await userEvent.type(commissionInput, '0.5')

    await userEvent.click(screen.getByRole('button', { name: /保存账户设置/ }))

    await waitFor(() => {
      expect(useAccount.updateAccount).toHaveBeenCalledWith('a1', {
        totalCapital: 150000,
        reservedRatio: 0.25,
        idleYieldTarget: 0.035,
        commissionRate: 0.00005,
      })
    })
  })

  it('exports data and revokes the object url', async () => {
    const createObjectURLSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url')
    const revokeObjectURLSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    render(<Settings />)
    await userEvent.click(screen.getByRole('button', { name: /导出数据/ }))

    await waitFor(() => {
      expect(createObjectURLSpy).toHaveBeenCalled()
    })
    await waitFor(() => {
      expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-url')
    })
  })

  it('imports data when a valid backup file is selected and confirmed', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)

    const backup = {
      accounts: [
        { id: 'imported-account', totalCapital: 99_999, reservedRatio: 0.3, idleYieldTarget: 0.03, commissionRate: 0.00005 },
      ],
    }
    const file = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' })

    render(<Settings />)
    await userEvent.upload(screen.getByTestId('import-file-input'), file)

    await waitFor(() => {
      expect(confirmSpy).toHaveBeenCalledWith(
        '导入将覆盖当前所有数据（标的、计划、交易、持仓、回测、清单、日志、名词解释等）。确定继续？'
      )
    })

    const imported = await db.accounts.get('imported-account')
    expect(imported).toBeDefined()
    expect(imported?.totalCapital).toBe(99_999)
  })

  it('defaults commissionRate when importing an old backup without it', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    const backup = {
      accounts: [
        { id: 'legacy-account', totalCapital: 99_999, reservedRatio: 0.3, idleYieldTarget: 0.03 },
      ],
    }
    const file = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' })

    render(<Settings />)
    await userEvent.upload(screen.getByTestId('import-file-input'), file)

    await waitFor(async () => {
      const imported = await db.accounts.get('legacy-account')
      expect(imported).toBeDefined()
      expect(imported?.commissionRate).toBe(0.00005)
    })
  })

  it('rejects a backup with non-array table values', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})

    const backup = { accounts: { not: 'an array' } }
    const file = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' })

    render(<Settings />)
    await userEvent.upload(screen.getByTestId('import-file-input'), file)

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('备份文件格式不正确：顶层必须包含所有数据表数组')
    })
  })

  it('rejects a backup with malformed accounts rows and preserves existing data', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})

    await db.accounts.add({ id: 'old-account', totalCapital: 1, reservedRatio: 0, idleYieldTarget: 0, commissionRate: 0.00005 })

    const backup = { accounts: [{ id: 'bad-account', totalCapital: 100_000 }] }
    const file = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' })

    render(<Settings />)
    await userEvent.upload(screen.getByTestId('import-file-input'), file)

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('备份文件中 accounts 表数据格式不正确：缺少必要字段')
    })

    const old = await db.accounts.get('old-account')
    expect(old).toBeDefined()
  })

  it('rejects a backup with malformed rows in a non-account table and preserves existing data', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})

    await db.accounts.add({ id: 'old-account', totalCapital: 1, reservedRatio: 0, idleYieldTarget: 0, commissionRate: 0.00005 })

    const backup = {
      accounts: [{ id: 'imported-account', totalCapital: 99_999, reservedRatio: 0.3, idleYieldTarget: 0.03, commissionRate: 0.00005 }],
      positions: [{ id: 'bad-position', planId: 'p1', gridLevelId: 'l1', shares: 100, status: 'open', retainedShares: 0 }],
    }
    const file = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' })

    render(<Settings />)
    await userEvent.upload(screen.getByTestId('import-file-input'), file)

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('备份文件中 positions 表数据格式不正确：缺少必要字段')
    })

    const old = await db.accounts.get('old-account')
    expect(old).toBeDefined()
    const imported = await db.accounts.get('imported-account')
    expect(imported).toBeUndefined()
  })

  it('alerts when the import transaction fails', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})
    vi.spyOn(db, 'transaction').mockRejectedValue(new Error('bulkAdd failed'))

    const backup = {
      accounts: [{ id: 'imported-account', totalCapital: 99_999, reservedRatio: 0.3, idleYieldTarget: 0.03, commissionRate: 0.00005 }],
    }
    const file = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' })

    render(<Settings />)
    await userEvent.upload(screen.getByTestId('import-file-input'), file)

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('导入失败：bulkAdd failed')
    })
  })

  it('clears all data when clear button is clicked and confirmed', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)

    await db.accounts.add({ id: 'old-account', totalCapital: 1, reservedRatio: 0, idleYieldTarget: 0, commissionRate: 0.00005 })

    render(<Settings />)
    await userEvent.click(screen.getByRole('button', { name: /清空所有数据/ }))

    expect(confirmSpy).toHaveBeenCalledWith('确定要清空所有数据吗？此操作不可恢复。')

    await waitFor(async () => {
      const old = await db.accounts.get('old-account')
      expect(old).toBeUndefined()
    })
  })
})
