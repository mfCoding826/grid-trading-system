import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import EtfScreener from './EtfScreener'
import { useEtfs } from '@/hooks/useEtfs'
import { useAccount } from '@/hooks/useAccount'
import { useAllPriceHistory } from '@/hooks/usePriceHistory'

vi.mock('@/hooks/useEtfs')
vi.mock('@/hooks/useAccount')
vi.mock('@/hooks/usePriceHistory', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/usePriceHistory')>()
  return {
    ...actual,
    useAllPriceHistory: vi.fn(),
  }
})

function renderPage() {
  return render(
    <MemoryRouter>
      <EtfScreener />
    </MemoryRouter>
  )
}

function makeBars(count: number, generator: (i: number) => number) {
  return Array.from({ length: count }, (_, i) => {
    const close = generator(i)
    return {
      date: `2026-01-${String((i % 31) + 1).padStart(2, '0')}`,
      open: close,
      high: close,
      low: close,
      close,
    }
  })
}

describe('EtfScreener', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(useAccount).mockReturnValue({
      account: {
        id: 'a1',
        totalCapital: 100_000,
        reservedRatio: 0.2,
        idleYieldTarget: 0.02,
        commissionRate: 0.00005,
      },
    })
  })

  it('renders empty state when no ETFs', () => {
    vi.mocked(useEtfs).mockReturnValue({ etfs: [] })
    vi.mocked(useAllPriceHistory).mockReturnValue([])
    renderPage()
    expect(screen.getByText(/暂无 ETF/)).toBeInTheDocument()
  })

  it('renders results and sorts by composite score descending by default', () => {
    vi.mocked(useEtfs).mockReturnValue({
      etfs: [
        { id: 'e1', code: '510300', name: '沪深300', category: '宽基' },
        { id: 'e2', code: '512880', name: '证券ETF', category: '行业' },
      ],
    })
    vi.mocked(useAllPriceHistory).mockReturnValue([
      ...makeBars(80, (i) => 1.0 + Math.sin(i * 0.4) * 0.05).map((bar) => ({ ...bar, id: 'h1', etfId: 'e1' })),
      ...makeBars(80, (i) => 1.0 + i * 0.005).map((bar) => ({ ...bar, id: 'h2', etfId: 'e2' })),
    ])

    renderPage()
    expect(screen.getByText('沪深300')).toBeInTheDocument()
    expect(screen.getByText('证券ETF')).toBeInTheDocument()

    const rows = screen.getAllByRole('row')
    // 第一行是表头，后续是数据行；震荡行情综合分应高于单边上涨
    const firstDataRow = rows[1]
    expect(firstDataRow.textContent).toContain('沪深300')
  })

  it('renders category filter select', () => {
    vi.mocked(useEtfs).mockReturnValue({
      etfs: [
        { id: 'e1', code: '510300', name: '沪深300', category: '宽基' },
        { id: 'e2', code: '512880', name: '证券ETF', category: '行业' },
      ],
    })
    vi.mocked(useAllPriceHistory).mockReturnValue([])

    renderPage()
    expect(screen.getByRole('combobox', { name: /类别/ })).toBeInTheDocument()
  })

  it('shows insufficient data badge when no history', () => {
    vi.mocked(useEtfs).mockReturnValue({
      etfs: [{ id: 'e1', code: '510300', name: '沪深300', category: '宽基' }],
    })
    vi.mocked(useAllPriceHistory).mockReturnValue([])

    renderPage()
    expect(screen.getByText('数据不足')).toBeInTheDocument()
    expect(screen.getByText('去回测上传')).toBeInTheDocument()
  })
})
