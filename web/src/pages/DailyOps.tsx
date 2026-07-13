import { useEffect, useMemo, useState } from 'react'
import Decimal from 'decimal.js'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAccount } from '@/hooks/useAccount'
import { useGridPlans } from '@/hooks/useGridPlans'
import { useTrades } from '@/hooks/useTrades'
import { getOrCreateDailyChecklist, saveDailyChecklist } from '@/hooks/useDailyChecklists'
import { calcPositionValue, calcRemainingRequired } from '@/lib/dailySummary'
import { cashCoverage as calcCashCoverage, basePositionRatio as calcBasePositionRatio } from '@/lib/risk'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { db } from '@/db/db'
import type { DailyChecklist, GridLevel } from '@/types'

function todayStr() {
  return new Date().toISOString().slice(0, 10)
}

export default function DailyOps() {
  const [date, setDate] = useState(todayStr())
  const [checklist, setChecklist] = useState<DailyChecklist | undefined>(undefined)
  const [cashOverride, setCashOverride] = useState<string>('')
  const [saved, setSaved] = useState(false)

  const { account } = useAccount()
  const { plans } = useGridPlans()
  const { positions } = useTrades()

  const activePlanIds = useMemo(() => plans.filter((p) => p.status === 'active').map((p) => p.id), [plans])
  const pendingLevels = useLiveQuery(
    () =>
      activePlanIds.length > 0
        ? db.gridLevels.where('planId').anyOf(activePlanIds).and((l) => l.status === 'pending').toArray()
        : Promise.resolve([] as GridLevel[]),
    [activePlanIds.join(',')],
    [] as GridLevel[]
  )

  const positionValue = useMemo(() => calcPositionValue(positions), [positions])
  const totalAssets = account?.totalCapital ?? 0
  const basePositionRatio = useMemo(
    () => calcBasePositionRatio(positionValue, totalAssets),
    [positionValue, totalAssets]
  )
  const computedCash = useMemo(() => new Decimal(totalAssets).minus(positionValue).toNumber(), [totalAssets, positionValue])
  const remainingRequired = useMemo(
    () => calcRemainingRequired(plans, pendingLevels ?? []),
    [plans, pendingLevels]
  )

  const cash = useMemo(() => {
    const value = cashOverride === '' ? computedCash : Number(cashOverride)
    return Number.isFinite(value) ? value : computedCash
  }, [cashOverride, computedCash])

  const cashCoverage = useMemo(
    () => calcCashCoverage(cash, remainingRequired),
    [cash, remainingRequired]
  )

  useEffect(() => {
    let cancelled = false
    getOrCreateDailyChecklist(date).then((draft) => {
      if (cancelled) return
      setChecklist(draft)
      setCashOverride(draft.preMarket?.cash !== undefined ? String(draft.preMarket.cash) : '')
    })
    return () => {
      cancelled = true
    }
  }, [date])

  useEffect(() => {
    if (saved) {
      const timer = setTimeout(() => setSaved(false), 1500)
      return () => clearTimeout(timer)
    }
  }, [saved])

  function updatePreMarket(patch: Partial<DailyChecklist['preMarket']>) {
    setChecklist((prev) => {
      if (!prev) return prev
      return { ...prev, preMarket: { ...prev.preMarket, ...patch } }
    })
  }

  function updateIntraMarket(patch: Partial<DailyChecklist['intraMarket']>) {
    setChecklist((prev) => {
      if (!prev) return prev
      return { ...prev, intraMarket: { ...prev.intraMarket, ...patch } }
    })
  }

  function updatePostMarket(patch: Partial<DailyChecklist['postMarket']>) {
    setChecklist((prev) => {
      if (!prev) return prev
      return { ...prev, postMarket: { ...prev.postMarket, ...patch } }
    })
  }

  async function handleSave() {
    if (!checklist) return
    const toSave: DailyChecklist = {
      ...checklist,
      preMarket: { ...checklist.preMarket, cash, positionValue },
      postMarket: { ...checklist.postMarket, basePositionRatio, cashCoverage },
    }
    await saveDailyChecklist(toSave)
    setSaved(true)
  }

  if (!checklist) {
    return (
      <div className="space-y-4">
        <PageHeader title="每日执行清单" />
        <p className="text-muted-foreground">加载中…</p>
      </div>
    )
  }

  const pre = checklist.preMarket
  const intra = checklist.intraMarket
  const post = checklist.postMarket

  return (
    <div className="space-y-4">
      <PageHeader title="每日执行清单" />

      <div className="flex items-center gap-2">
        <Label htmlFor="date">日期</Label>
        <Input
          id="date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-auto"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>盘前</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={pre.conditionsChecked ?? false}
              onChange={(e) => updatePreMarket({ conditionsChecked: e.target.checked })}
            />
            已检查开仓条件
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={pre.newsChecked ?? false}
              onChange={(e) => updatePreMarket({ newsChecked: e.target.checked })}
            />
            已查看隔夜新闻
          </label>
          <label className="flex items-center gap-2 md:col-span-2">
            <input
              type="checkbox"
              checked={pre.needManualIntervention ?? false}
              onChange={(e) => updatePreMarket({ needManualIntervention: e.target.checked })}
            />
            需要人工干预
          </label>
          <div className="md:col-span-2">
            <Label htmlFor="intervention-reason">干预原因</Label>
            <Input
              id="intervention-reason"
              value={pre.interventionReason ?? ''}
              onChange={(e) => updatePreMarket({ interventionReason: e.target.value })}
              placeholder="如需干预，请填写原因"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>盘中</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={intra.buyTriggered ?? false}
              onChange={(e) => updateIntraMarket({ buyTriggered: e.target.checked })}
            />
            买入触发
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={intra.sellTriggered ?? false}
              onChange={(e) => updateIntraMarket({ sellTriggered: e.target.checked })}
            />
            卖出触发
          </label>
          <div>
            <Label htmlFor="buy-level">买入档位</Label>
            <Input
              id="buy-level"
              type="number"
              value={intra.buyLevel ?? ''}
              onChange={(e) => updateIntraMarket({ buyLevel: Number(e.target.value) })}
            />
          </div>
          <div>
            <Label htmlFor="buy-price">买入价格</Label>
            <Input
              id="buy-price"
              type="number"
              step="0.001"
              value={intra.buyPrice ?? ''}
              onChange={(e) => updateIntraMarket({ buyPrice: Number(e.target.value) })}
            />
          </div>
          <div>
            <Label htmlFor="sell-level">卖出档位</Label>
            <Input
              id="sell-level"
              type="number"
              value={intra.sellLevel ?? ''}
              onChange={(e) => updateIntraMarket({ sellLevel: Number(e.target.value) })}
            />
          </div>
          <div>
            <Label htmlFor="sell-price">卖出价格</Label>
            <Input
              id="sell-price"
              type="number"
              step="0.001"
              value={intra.sellPrice ?? ''}
              onChange={(e) => updateIntraMarket({ sellPrice: Number(e.target.value) })}
            />
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={intra.manualImpulse ?? false}
              onChange={(e) => updateIntraMarket({ manualImpulse: e.target.checked })}
            />
            出现冲动交易
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={intra.extremeMovement ?? false}
              onChange={(e) => updateIntraMarket({ extremeMovement: e.target.checked })}
            />
            极端波动
          </label>
          <div className="md:col-span-2">
            <Label htmlFor="impulse-reason">冲动原因</Label>
            <Input
              id="impulse-reason"
              value={intra.impulseReason ?? ''}
              onChange={(e) => updateIntraMarket({ impulseReason: e.target.value })}
              placeholder="如有冲动交易，请填写原因"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>盘后</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={post.tradesVerified ?? false}
              onChange={(e) => updatePostMarket({ tradesVerified: e.target.checked })}
            />
            已核对成交
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={post.excelUpdated ?? false}
              onChange={(e) => updatePostMarket({ excelUpdated: e.target.checked })}
            />
            已更新 Excel
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={post.idleCashInvested ?? false}
              onChange={(e) => updatePostMarket({ idleCashInvested: e.target.checked })}
            />
            已安排闲置资金
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={post.disciplineLogWritten ?? false}
              onChange={(e) => updatePostMarket({ disciplineLogWritten: e.target.checked })}
            />
            已写纪律日志
          </label>
          <div className="md:col-span-2 grid gap-4 md:grid-cols-2">
            <div>
              <Label htmlFor="cash">可用现金（默认 = 总资产 - 持仓市值）</Label>
              <Input
                id="cash"
                type="number"
                step="0.01"
                placeholder={String(computedCash)}
                value={cashOverride}
                onChange={(e) => setCashOverride(e.target.value)}
              />
            </div>
            <div className="flex flex-col justify-center gap-1">
              <p className="text-sm text-muted-foreground">
                底仓比例：{basePositionRatio.toFixed(4)}
              </p>
              <p className="text-sm text-muted-foreground">
                现金覆盖率：{Number.isFinite(cashCoverage) ? cashCoverage.toFixed(4) : '∞'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>今日总结</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="summary">总结</Label>
            <Input
              id="summary"
              value={checklist.summary}
              onChange={(e) => setChecklist((prev) => (prev ? { ...prev, summary: e.target.value } : prev))}
              placeholder="记录今天的执行感受"
            />
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={checklist.emergencyTriggered}
              onChange={(e) => setChecklist((prev) => (prev ? { ...prev, emergencyTriggered: e.target.checked } : prev))}
            />
            触发应急预案
          </label>
        </CardContent>
      </Card>

      <div>
        <Button onClick={handleSave} disabled={saved}>
          {saved ? '已保存' : '保存清单'}
        </Button>
      </div>
    </div>
  )
}
