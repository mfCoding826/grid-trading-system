import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import GridPlanCreate from './GridPlanCreate'
import { useEtfs } from '@/hooks/useEtfs'
import { savePlanWithLevels } from '@/hooks/useGridPlans'

vi.mock('@/hooks/useEtfs')
vi.mock('@/hooks/useGridPlans', () => ({
  savePlanWithLevels: vi.fn(),
}))

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

function renderPage() {
  return render(
    <MemoryRouter>
      <GridPlanCreate />
    </MemoryRouter>
  )
}

function changeSelect(container: HTMLElement, index: number, value: string) {
  const selects = container.querySelectorAll('select')
  fireEvent.change(selects[index], { target: { value } })
}

function setNumberInput(label: RegExp | string, value: string) {
  const input = screen.getByLabelText(label)
  fireEvent.change(input, { target: { value } })
}

async function fillBaseFields(container: HTMLElement) {
  await userEvent.type(screen.getByLabelText(/计划名称/), '测试计划')
  changeSelect(container, 0, 'etf-1')

  setNumberInput(/基准价/, '1.5')
  setNumberInput(/网格间距/, '0.05')
  setNumberInput(/格数/, '10')
  setNumberInput(/每格基础金额/, '10000')
}

describe('GridPlanCreate', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('alert', vi.fn())
    vi.mocked(useEtfs).mockReturnValue({
      etfs: [
        { id: 'etf-1', code: '510300', name: '沪深300', category: '宽基' },
      ],
    })
    vi.mocked(savePlanWithLevels).mockResolvedValue('plan-123')
  })

  it('renders the form with default plan name empty', () => {
    renderPage()
    expect(screen.getByLabelText(/计划名称/)).toHaveValue('')
    expect(screen.getByRole('button', { name: /创建计划/ })).toBeInTheDocument()
  })

  it('blocks save when basePrice is not positive', async () => {
    const { container } = renderPage()

    await userEvent.type(screen.getByLabelText(/计划名称/), '测试计划')
    changeSelect(container, 0, 'etf-1')

    setNumberInput(/基准价/, '0')
    setNumberInput(/网格间距/, '0.05')
    setNumberInput(/格数/, '10')
    setNumberInput(/每格基础金额/, '10000')

    await userEvent.click(screen.getByRole('button', { name: /创建计划/ }))

    await waitFor(() => {
      expect(window.alert).toHaveBeenCalledWith('基准价必须大于 0')
    })
    expect(savePlanWithLevels).not.toHaveBeenCalled()
  })

  it('validates version-specific fields for combined', async () => {
    const { container } = renderPage()

    await fillBaseFields(container)
    changeSelect(container, 1, 'combined')

    setNumberInput(/加码系数/, '-0.01')

    await userEvent.click(screen.getByRole('button', { name: /创建计划/ }))
    await waitFor(() => {
      expect(window.alert).toHaveBeenCalledWith('逐格加码系数不能为负数')
    })

    vi.mocked(window.alert as ReturnType<typeof vi.fn>).mockClear()

    setNumberInput(/加码系数/, '0.05')

    const spacingInputs = screen.getAllByLabelText('间距')
    fireEvent.change(spacingInputs[0], { target: { value: '0' } })

    await userEvent.click(screen.getByRole('button', { name: /创建计划/ }))
    await waitFor(() => {
      expect(window.alert).toHaveBeenCalledWith('大中小网配置中，每个启用网格的间距必须大于 0')
    })
  })

  it('calls savePlanWithLevels and navigates on valid submit', async () => {
    const { container } = renderPage()

    await fillBaseFields(container)
    changeSelect(container, 1, 'combined')

    await userEvent.click(screen.getByRole('button', { name: /创建计划/ }))

    await waitFor(() => {
      expect(savePlanWithLevels).toHaveBeenCalledTimes(1)
    })
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/plans/plan-123')
    })
  })
})
