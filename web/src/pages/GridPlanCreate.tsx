import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useEtfs } from '@/hooks/useEtfs'
import { savePlanWithLevels } from '@/hooks/useGridPlans'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { GridVersion, GridPlan } from '@/types'

const defaultPlan: Omit<GridPlan, 'id' | 'createdAt' | 'updatedAt'> = {
  name: '',
  etfId: '',
  version: '1.0',
  basePrice: 0,
  gridSpacingPct: 0.05,
  gridCount: 10,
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
    level1: { drawdownPct: 0.15, action: '暂停新买入，保留已挂卖单' },
    level2: { deployedPct: 0.6, drawdownPct: 0, action: '网格减半，间距扩大至8%' },
    level3: { deployedPct: 0.8, drawdownPct: 0.25, action: '无条件停止网格，转为长期持有' },
  },
  status: 'active',
}

export default function GridPlanCreate() {
  const { etfs } = useEtfs()
  const navigate = useNavigate()
  const [form, setForm] = useState(() => structuredClone(defaultPlan))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.etfId) {
      alert('请选择标的 ETF')
      return
    }
    if (form.basePrice <= 0) {
      alert('基准价必须大于 0')
      return
    }
    if (form.gridSpacingPct <= 0) {
      alert('网格间距必须大于 0')
      return
    }
    if (form.gridCount <= 0) {
      alert('格数必须大于 0')
      return
    }
    if (form.baseAmountPerGrid <= 0) {
      alert('每格基础金额必须大于 0')
      return
    }
    if (form.version === '2.2' || form.version === 'combined') {
      if (form.incrementPct < 0) {
        alert('逐格加码系数不能为负数')
        return
      }
    }
    if (form.version === '2.3' || form.version === 'combined') {
      const activePct = Object.values(form.multiGridConfig).map((c) => c.capitalPct)
      if (activePct.some((pct) => pct < 0)) {
        alert('资金占比不能为负数')
        return
      }
      if (activePct.reduce((sum, pct) => sum + pct, 0) <= 0) {
        alert('至少启用一个大中小网的配置（资金占比之和必须大于 0）')
        return
      }
      for (const cfg of Object.values(form.multiGridConfig)) {
        if (cfg.capitalPct > 0 && cfg.spacingPct <= 0) {
          alert('大中小网配置中，每个启用网格的间距必须大于 0')
          return
        }
      }
    }
    const id = await savePlanWithLevels(form)
    navigate(`/plans/${id}`)
  }

  function updateField<K extends keyof typeof form>(key: K, value: typeof form[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function updateNested(path: string, value: number) {
    setForm((prev) => {
      const next = structuredClone(prev)
      const keys = path.split('.')
      let cur: Record<string, unknown> = next
      for (let i = 0; i < keys.length - 1; i++) {
        const key = keys[i]
        cur = cur[key] as Record<string, unknown>
      }
      cur[keys[keys.length - 1]] = value
      return next as typeof prev
    })
  }

  return (
    <div className="space-y-4">
      <PageHeader title="新建网格计划" />
      <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>基础参数</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div>
              <Label htmlFor="plan-name">计划名称</Label>
              <Input id="plan-name" value={form.name} onChange={(e) => updateField('name', e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="etf-id">标的 ETF</Label>
              <Select value={form.etfId} onValueChange={(v) => updateField('etfId', v)}>
                <SelectTrigger id="etf-id" aria-label="选择标的 ETF"><SelectValue placeholder="选择 ETF" /></SelectTrigger>
                <SelectContent>
                  {etfs.map((e) => (
                    <SelectItem key={e.id} value={e.id}>{e.code} {e.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="version">策略版本</Label>
              <Select value={form.version} onValueChange={(v) => updateField('version', v as GridVersion)}>
                <SelectTrigger id="version" aria-label="选择策略版本"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1.0">1.0 基础网格</SelectItem>
                  <SelectItem value="2.1">2.1 留利润</SelectItem>
                  <SelectItem value="2.2">2.2 逐格加码</SelectItem>
                  <SelectItem value="2.3">2.3 大中小网并行</SelectItem>
                  <SelectItem value="combined">综合优化</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="base-price">基准价（元）</Label>
              <Input id="base-price" type="number" step="0.001" value={form.basePrice} onChange={(e) => updateField('basePrice', Number(e.target.value))} required />
            </div>
            <div>
              <Label htmlFor="grid-spacing">网格间距（如 0.05 = 5%）</Label>
              <Input id="grid-spacing" type="number" step="0.001" value={form.gridSpacingPct} onChange={(e) => updateField('gridSpacingPct', Number(e.target.value))} required />
            </div>
            <div>
              <Label htmlFor="grid-count">格数</Label>
              <Input id="grid-count" type="number" value={form.gridCount} onChange={(e) => updateField('gridCount', Number(e.target.value))} required />
            </div>
            <div>
              <Label htmlFor="base-amount">每格基础金额（元）</Label>
              <Input id="base-amount" type="number" step="100" value={form.baseAmountPerGrid} onChange={(e) => updateField('baseAmountPerGrid', Number(e.target.value))} required />
            </div>
          </CardContent>
        </Card>

        {form.version === '2.1' || form.version === 'combined' ? (
          <Card>
            <CardHeader><CardTitle>留利润（2.1）</CardTitle></CardHeader>
            <CardContent>
              <Select value={form.profitRetentionMode} onValueChange={(v) => updateField('profitRetentionMode', v as GridPlan['profitRetentionMode'])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">不留</SelectItem>
                  <SelectItem value="single">留单份利润</SelectItem>
                  <SelectItem value="double">留双份利润</SelectItem>
                  <SelectItem value="triple">留三份利润</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        ) : null}

        {form.version === '2.2' || form.version === 'combined' ? (
          <Card>
            <CardHeader><CardTitle>逐格加码（2.2）</CardTitle></CardHeader>
            <CardContent>
              <Label htmlFor="increment-pct">加码系数（每格 +X%，如 0.05）</Label>
              <Input id="increment-pct" type="number" step="0.001" value={form.incrementPct} onChange={(e) => updateField('incrementPct', Number(e.target.value))} />
            </CardContent>
          </Card>
        ) : null}

        {form.version === '2.3' || form.version === 'combined' ? (
          <Card className="md:col-span-2">
            <CardHeader><CardTitle>大中小网并行（2.3）</CardTitle></CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-3">
              {(['small', 'mid', 'large'] as const).map((k) => (
                <div key={k} className="space-y-2">
                  <p className="font-medium">{k === 'small' ? '小网' : k === 'mid' ? '中网' : '大网'}</p>
                  <Label htmlFor={`multiGridConfig-${k}-spacingPct`}>间距</Label>
                  <Input id={`multiGridConfig-${k}-spacingPct`} type="number" step="0.001" value={form.multiGridConfig[k].spacingPct} onChange={(e) => updateNested(`multiGridConfig.${k}.spacingPct`, Number(e.target.value))} />
                  <Label htmlFor={`multiGridConfig-${k}-capitalPct`}>资金占比（0-1）</Label>
                  <Input id={`multiGridConfig-${k}-capitalPct`} type="number" step="0.1" value={form.multiGridConfig[k].capitalPct} onChange={(e) => updateNested(`multiGridConfig.${k}.capitalPct`, Number(e.target.value))} />
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}

        <Card className="md:col-span-2">
          <CardHeader><CardTitle>优化开关</CardTitle></CardHeader>
          <CardContent className="flex gap-4">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.dynamicSpacingEnabled} onChange={(e) => updateField('dynamicSpacingEnabled', e.target.checked)} />
              动态间距（根据 HV20）
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.trendFilterEnabled} onChange={(e) => updateField('trendFilterEnabled', e.target.checked)} />
              趋势过滤（MA20/MA60）
            </label>
          </CardContent>
        </Card>

        <div className="md:col-span-2">
          <Button type="submit" className="w-full md:w-auto">创建计划</Button>
        </div>
      </form>
    </div>
  )
}
