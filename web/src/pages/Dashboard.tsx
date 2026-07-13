import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Decimal from 'decimal.js'
import { useAccount } from '@/hooks/useAccount'
import { useGridPlans, useAllGridLevels } from '@/hooks/useGridPlans'
import { useTrades } from '@/hooks/useTrades'
import { useDailyChecklist } from '@/hooks/useDailyChecklists'
import { useBacktests } from '@/hooks/useBacktests'
import { calcPositionValue, calcRemainingRequired } from '@/lib/dailySummary'
import { cashCoverage as calcCashCoverage, basePositionRatio as calcBasePositionRatio } from '@/lib/risk'
import { assessPlanEmergency } from '@/lib/emergency'
import PageHeader from '@/components/PageHeader'
import RiskBadge from '@/components/RiskBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import type { DailyChecklist, GridLevel } from '@/types'

function todayStr() {
  return new Date().toISOString().slice(0, 10)
}

const CHECKLIST_CHECKBOX_KEYS = {
  preMarket: ['conditionsChecked', 'newsChecked', 'needManualIntervention'],
  intraMarket: ['buyTriggered', 'sellTriggered', 'manualImpulse', 'extremeMovement'],
  postMarket: ['tradesVerified', 'excelUpdated', 'idleCashInvested', 'disciplineLogWritten'],
} as const

function countChecklistProgress(checklist: DailyChecklist | undefined) {
  let checked = 0
  let total = 0
  for (const section of ['preMarket', 'intraMarket', 'postMarket'] as const) {
    const keys = CHECKLIST_CHECKBOX_KEYS[section]
    const obj = checklist?.[section] ?? {}
    for (const key of keys) {
      total++
      if (obj[key as keyof typeof obj]) checked++
    }
  }
  return { checked, total }
}

function severityFromLevel(level: number): 'green' | 'yellow' | 'orange' | 'red' {
  if (level >= 3) return 'red'
  if (level >= 2) return 'orange'
  if (level >= 1) return 'yellow'
  return 'green'
}

function KpiCard({ title, value, children }: { title: string; value: string; children?: ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold">{value}</p>
        {children}
      </CardContent>
    </Card>
  )
}

export default function Dashboard() {
  const { account } = useAccount()
  const { plans } = useGridPlans()
  const { trades, positions } = useTrades()
  const { checklist } = useDailyChecklist(todayStr())
  const { results: backtests } = useBacktests()
  const { levels } = useAllGridLevels()

  if (levels === undefined) {
    return (
      <div className="space-y-4">
        <PageHeader title="首页">
          <span className="text-sm text-muted-foreground">{todayStr()}</span>
        </PageHeader>
        <div className="flex h-64 items-center justify-center text-muted-foreground">加载中...</div>
      </div>
    )
  }

  const totalCapital = useMemo(() => new Decimal(account?.totalCapital ?? 0), [account?.totalCapital])
  const reservedRatio = account?.reservedRatio ?? 0
  const reservedCapital = useMemo(() => totalCapital.mul(reservedRatio), [totalCapital, reservedRatio])
  const positionValue = useMemo(() => new Decimal(calcPositionValue(positions)), [positions])
  const deployableCash = useMemo(
    () => totalCapital.minus(reservedCapital).minus(positionValue),
    [totalCapital, reservedCapital, positionValue]
  )
  const baseRatio = useMemo(
    () => calcBasePositionRatio(positionValue.toNumber(), totalCapital.toNumber()),
    [positionValue, totalCapital]
  )

  const activePlans = useMemo(() => plans.filter((p) => p.status === 'active'), [plans])

  const remainingRequired = useMemo(
    () => calcRemainingRequired(plans, levels),
    [plans, levels]
  )

  const cashCoverageValue = useMemo(
    () => calcCashCoverage(deployableCash.toNumber(), remainingRequired),
    [deployableCash, remainingRequired]
  )

  const planStatusCounts = useMemo(() => {
    const counts: Record<string, number> = { active: 0, paused: 0, stopped: 0 }
    for (const p of plans) {
      counts[p.status] = (counts[p.status] ?? 0) + 1
    }
    return counts
  }, [plans])

  const highestEmergencyLevel = useMemo(() => {
    const byPlan = new Map<string, GridLevel[]>()
    for (const l of levels) {
      if (!byPlan.has(l.planId)) byPlan.set(l.planId, [])
      byPlan.get(l.planId)!.push(l)
    }

    const deployableCapital = totalCapital.mul(1 - reservedRatio).toNumber()
    let maxLevel = 0
    for (const plan of activePlans) {
      const planLevels = byPlan.get(plan.id) ?? []
      // NOTE: 仪表盘尚未接入实时行情，因此使用 plan.basePrice 作为当前价格代理来评估应急等级。
      const assessment = assessPlanEmergency(plan, planLevels, plan.basePrice, deployableCapital)
      maxLevel = Math.max(maxLevel, assessment.evaluation.level)
    }
    return maxLevel
  }, [activePlans, levels, totalCapital, reservedRatio])

  const latestBacktest = useMemo(
    () => [...backtests].sort((a, b) => b.createdAt - a.createdAt)[0],
    [backtests]
  )

  const recentTrades = useMemo(
    () => [...trades].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 5),
    [trades]
  )

  const checklistProgress = useMemo(() => countChecklistProgress(checklist), [checklist])

  return (
    <div className="space-y-4">
      <PageHeader title="首页">
        <span className="text-sm text-muted-foreground">{todayStr()}</span>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <KpiCard title="总资金" value={`¥${totalCapital.toFixed(2)}`} />
        <KpiCard title="预留资金" value={`¥${reservedCapital.toFixed(2)}`}>
          <p className="text-xs text-muted-foreground">{new Decimal(reservedRatio).mul(100).toFixed(0)}% of total</p>
        </KpiCard>
        <KpiCard title="可投现金" value={`¥${deployableCash.toFixed(2)}`} />
        <KpiCard title="计划状态" value={`${planStatusCounts.active} / ${planStatusCounts.paused} / ${planStatusCounts.stopped}`}>
          <p className="text-xs text-muted-foreground">活跃 / 暂停 / 停止</p>
        </KpiCard>
        <KpiCard title="持仓市值" value={`¥${positionValue.toFixed(2)}`} />
        <KpiCard title="底仓占比" value={`${new Decimal(baseRatio).mul(100).toFixed(1)}%`} />
        <KpiCard title="现金覆盖率" value={Number.isFinite(cashCoverageValue) ? `${new Decimal(cashCoverageValue).toFixed(2)}x` : '∞'} />
        <KpiCard
          title="今日清单"
          value={checklist ? `${checklistProgress.checked} / ${checklistProgress.total}` : '-'}
        >
          <Link to="/daily" className="text-xs text-primary hover:underline">
            去填写
          </Link>
        </KpiCard>
        <KpiCard title="最高应急等级" value={`Level ${highestEmergencyLevel}`}>
          <RiskBadge severity={severityFromLevel(highestEmergencyLevel)} />
          <p className="text-xs text-muted-foreground mt-1">
            基于计划基准价估算，未接入实时行情
          </p>
        </KpiCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>最新回测资产曲线</CardTitle>
          </CardHeader>
          <CardContent className="h-72" data-testid="equity-curve-chart">
            {latestBacktest ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={latestBacktest.equityCurve}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="totalAssets" stroke="#2563eb" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                暂无回测结果，请先运行回测
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>快捷入口</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2">
            <Button asChild variant="outline">
              <Link to="/plans/new">新建计划</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/positions">持仓</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/daily">每日执行</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/backtest">回测</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/reflection">复盘纪律</Link>
            </Button>
            <Button asChild variant="destructive">
              <Link to="/emergency">应急预案</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>最近成交</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {recentTrades.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>日期</TableHead>
                  <TableHead>计划</TableHead>
                  <TableHead>方向</TableHead>
                  <TableHead>价格</TableHead>
                  <TableHead>份额</TableHead>
                  <TableHead>金额</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentTrades.map((t) => {
                  const plan = plans.find((p) => p.id === t.planId)
                  return (
                    <TableRow key={t.id}>
                      <TableCell>{t.date}</TableCell>
                      <TableCell>{plan?.name ?? t.planId}</TableCell>
                      <TableCell>{t.side === 'buy' ? '买入' : '卖出'}</TableCell>
                      <TableCell>{new Decimal(t.price).toFixed(3)}</TableCell>
                      <TableCell>{t.shares}</TableCell>
                      <TableCell>{new Decimal(t.amount).toFixed(2)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          ) : (
            <p className="text-sm text-muted-foreground">暂无成交记录</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
