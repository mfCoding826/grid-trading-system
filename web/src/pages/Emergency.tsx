import { useMemo, useState } from 'react'
import Decimal from 'decimal.js'
import { useAccount } from '@/hooks/useAccount'
import { useGridPlans, useGridLevels, updateGridPlan } from '@/hooks/useGridPlans'
import { useEtfs } from '@/hooks/useEtfs'
import { assessPlanEmergency } from '@/lib/emergency'
import PageHeader from '@/components/PageHeader'
import RiskBadge from '@/components/RiskBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { GridPlan } from '@/types'

const CHECKLIST_ITEMS = ['停止新买入', '保留底仓', '记录原因', '通知自己']

function PlanCard({ plan, deployableCapital }: { plan: GridPlan; deployableCapital: number }) {
  const { levels } = useGridLevels(plan.id)
  const { etfs } = useEtfs()
  const [currentPrice, setCurrentPrice] = useState(plan.basePrice)

  const assessment = useMemo(
    () => assessPlanEmergency(plan, levels, currentPrice, deployableCapital),
    [plan, levels, currentPrice, deployableCapital]
  )

  const etf = useMemo(() => etfs.find((e) => e.id === plan.etfId), [etfs, plan.etfId])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">
          {plan.name}
          <span className="ml-2 text-sm font-normal text-muted-foreground">
            {etf ? `${etf.code} ${etf.name}` : plan.etfId}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label htmlFor={`price-${plan.id}`}>当前价格</Label>
          <Input
            id={`price-${plan.id}`}
            type="number"
            step="0.001"
            value={currentPrice}
            onChange={(e) => setCurrentPrice(Number(e.target.value))}
          />
        </div>

        <div className="grid grid-cols-2 gap-2 text-sm">
          <div>已部署资金：{assessment.deployedCapital.toFixed(2)}</div>
          <div>已部署比例：{(assessment.deployedPct * 100).toFixed(2)}%</div>
          <div>回撤比例：{(assessment.drawdownPct * 100).toFixed(2)}%</div>
          <div>建议：{assessment.evaluation.action}</div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">风险等级</span>
          <RiskBadge severity={assessment.evaluation.severity} />
        </div>
      </CardContent>
    </Card>
  )
}

export default function Emergency() {
  const { account } = useAccount()
  const { plans } = useGridPlans()
  const [pausing, setPausing] = useState(false)
  const [checklist, setChecklist] = useState<Record<string, boolean>>({})

  const relevantPlans = useMemo(
    () => plans.filter((p) => p.status === 'active' || p.status === 'paused'),
    [plans]
  )
  const activePlans = useMemo(() => plans.filter((p) => p.status === 'active'), [plans])

  const deployableCapital = new Decimal(account?.totalCapital ?? 0)
    .mul(new Decimal(1).minus(account?.reservedRatio ?? 0))
    .toNumber()

  async function handlePauseAll() {
    if (activePlans.length === 0) return
    setPausing(true)
    try {
      await Promise.all(activePlans.map((p) => updateGridPlan(p.id, { status: 'paused' })))
    } finally {
      setPausing(false)
    }
  }

  function toggleCheckItem(item: string) {
    setChecklist((prev) => ({ ...prev, [item]: !prev[item] }))
  }

  return (
    <div className="space-y-4">
      <PageHeader title="应急预案">
        <Button
          onClick={handlePauseAll}
          disabled={pausing || activePlans.length === 0}
          variant="destructive"
        >
          {pausing ? '暂停中…' : '暂停全部网格'}
        </Button>
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle>应急检查清单</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 md:grid-cols-2">
          {CHECKLIST_ITEMS.map((item) => (
            <label key={item} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={checklist[item] ?? false}
                onChange={() => toggleCheckItem(item)}
              />
              {item}
            </label>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {relevantPlans.map((plan) => (
          <PlanCard key={plan.id} plan={plan} deployableCapital={deployableCapital} />
        ))}
      </div>
    </div>
  )
}
