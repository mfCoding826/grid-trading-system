import { useEffect, useMemo, useRef, useState } from 'react'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useTrades } from '@/hooks/useTrades'
import { useWeeklyReview, saveWeeklyReview } from '@/hooks/useWeeklyReviews'
import { useDisciplineLog, saveDisciplineLog } from '@/hooks/useDisciplineLogs'
import { calcWeeklyTradeStats } from '@/lib/weeklyStats'
import type { WeeklyReview, DisciplineLog, TrendMode } from '@/types'

function todayStr() {
  return new Date().toISOString().slice(0, 10)
}

function defaultWeekEnding() {
  const now = new Date()
  const day = now.getDay()
  const diff = day === 0 ? 0 : day
  const sunday = new Date(now)
  sunday.setDate(now.getDate() - diff)
  return sunday.toISOString().slice(0, 10)
}

const DEFAULT_IMPULSE_LABELS = ['追跌买入', '冲高卖出', '临时改网格', '手动干预', '情绪交易']

function buildImpulses(existing: DisciplineLog['impulses'] = []): DisciplineLog['impulses'] {
  const map = new Map(existing.map((i) => [i.label, i]))
  const result = DEFAULT_IMPULSE_LABELS.map((label) => map.get(label) ?? { label, had: false, executed: false })
  for (const i of existing) {
    if (!DEFAULT_IMPULSE_LABELS.includes(i.label)) {
      result.push(i)
    }
  }
  return result
}

function createDefaultReview(weekEnding: string): WeeklyReview {
  return {
    id: crypto.randomUUID(),
    weekEnding,
    hv20: 0,
    ma20: 0,
    ma60: 0,
    trendMode: 'oscillation',
    buyCount: 0,
    sellCount: 0,
    netProfit: 0,
    evaluation: 'normal',
  }
}

function createDefaultLog(date: string): DisciplineLog {
  return {
    id: crypto.randomUUID(),
    date,
    netValue: undefined,
    weeklyProfit: undefined,
    executedPlan: false,
    impulses: buildImpulses([]),
    reflection: '',
    manualInterventionCount: 0,
    accuracyRate: 1,
  }
}

function calcAccuracyRate(impulses: DisciplineLog['impulses']): number {
  const had = impulses.filter((i) => i.had)
  if (had.length === 0) return 1
  const executed = had.filter((i) => i.executed)
  return executed.length / had.length
}

export default function Reflection() {
  const [activeTab, setActiveTab] = useState('weekly')

  const [weekEnding, setWeekEnding] = useState(defaultWeekEnding())
  const [review, setReview] = useState<WeeklyReview>(() => createDefaultReview(weekEnding))
  const [reviewSaved, setReviewSaved] = useState(false)
  const { review: existingReview } = useWeeklyReview(weekEnding)
  const previousReviewRef = useRef<string | undefined>(undefined)

  const [logDate, setLogDate] = useState(todayStr())
  const [log, setLog] = useState<DisciplineLog>(() => createDefaultLog(logDate))
  const [logSaved, setLogSaved] = useState(false)
  const { log: existingLog } = useDisciplineLog(logDate)
  const previousLogRef = useRef<string | undefined>(undefined)

  const { trades } = useTrades()

  useEffect(() => {
    const serialized = existingReview ? JSON.stringify(existingReview) : undefined
    if (serialized === previousReviewRef.current) return
    previousReviewRef.current = serialized
    if (existingReview) {
      setReview(existingReview)
    } else {
      setReview(createDefaultReview(weekEnding))
    }
  }, [weekEnding, existingReview])

  useEffect(() => {
    const serialized = existingLog ? JSON.stringify(existingLog) : undefined
    if (serialized === previousLogRef.current) return
    previousLogRef.current = serialized
    if (existingLog) {
      setLog(existingLog)
    } else {
      setLog(createDefaultLog(logDate))
    }
  }, [logDate, existingLog])

  useEffect(() => {
    if (reviewSaved) {
      const timer = setTimeout(() => setReviewSaved(false), 1500)
      return () => clearTimeout(timer)
    }
  }, [reviewSaved])

  useEffect(() => {
    if (logSaved) {
      const timer = setTimeout(() => setLogSaved(false), 1500)
      return () => clearTimeout(timer)
    }
  }, [logSaved])

  const accuracyRate = useMemo(() => calcAccuracyRate(log.impulses), [log.impulses])

  function handleAutoFill() {
    const stats = calcWeeklyTradeStats(trades, weekEnding)
    setReview((prev) => ({
      ...prev,
      buyCount: stats.buyCount,
      sellCount: stats.sellCount,
      netProfit: stats.netProfit,
    }))
  }

  async function handleSaveReview() {
    const toSave = { ...review, id: review.id || crypto.randomUUID() }
    await saveWeeklyReview(toSave)
    setReviewSaved(true)
  }

  function updateImpulse(label: string, patch: Partial<DisciplineLog['impulses'][number]>) {
    setLog((prev) => {
      const impulses = prev.impulses.map((i) => (i.label === label ? { ...i, ...patch } : i))
      return { ...prev, impulses, accuracyRate: calcAccuracyRate(impulses) }
    })
  }

  function addCustomImpulse(label: string) {
    if (!label.trim()) return
    if (log.impulses.some((i) => i.label === label)) return
    const impulses = [...log.impulses, { label, had: false, executed: false }]
    setLog((prev) => ({ ...prev, impulses, accuracyRate: calcAccuracyRate(impulses) }))
  }

  async function handleSaveLog() {
    const toSave = { ...log, id: log.id || crypto.randomUUID(), accuracyRate }
    await saveDisciplineLog(toSave)
    setLogSaved(true)
  }

  return (
    <div className="space-y-4">
      <PageHeader title="复盘与纪律日志" />

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="weekly">周复盘</TabsTrigger>
          <TabsTrigger value="discipline">纪律日志</TabsTrigger>
        </TabsList>

        <TabsContent value="weekly" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>周复盘</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                <Label htmlFor="week-ending">周结束日</Label>
                <Input
                  id="week-ending"
                  type="date"
                  value={weekEnding}
                  onChange={(e) => setWeekEnding(e.target.value)}
                  className="w-auto"
                />
                <Button variant="outline" onClick={handleAutoFill}>
                  自动填充交易统计
                </Button>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <Label htmlFor="buy-count">买入次数</Label>
                  <Input
                    id="buy-count"
                    type="number"
                    value={review.buyCount}
                    onChange={(e) =>
                      setReview((prev) => ({ ...prev, buyCount: Number(e.target.value) }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="sell-count">卖出次数</Label>
                  <Input
                    id="sell-count"
                    type="number"
                    value={review.sellCount}
                    onChange={(e) =>
                      setReview((prev) => ({ ...prev, sellCount: Number(e.target.value) }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="net-profit">净盈亏</Label>
                  <Input
                    id="net-profit"
                    type="number"
                    step="0.01"
                    value={review.netProfit}
                    onChange={(e) =>
                      setReview((prev) => ({ ...prev, netProfit: Number(e.target.value) }))
                    }
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <Label htmlFor="hv20">HV20</Label>
                  <Input
                    id="hv20"
                    type="number"
                    step="0.0001"
                    value={review.hv20}
                    onChange={(e) =>
                      setReview((prev) => ({ ...prev, hv20: Number(e.target.value) }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="ma20">MA20</Label>
                  <Input
                    id="ma20"
                    type="number"
                    step="0.001"
                    value={review.ma20}
                    onChange={(e) =>
                      setReview((prev) => ({ ...prev, ma20: Number(e.target.value) }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="ma60">MA60</Label>
                  <Input
                    id="ma60"
                    type="number"
                    step="0.001"
                    value={review.ma60}
                    onChange={(e) =>
                      setReview((prev) => ({ ...prev, ma60: Number(e.target.value) }))
                    }
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="trend-mode">趋势判断</Label>
                  <Select
                    value={review.trendMode}
                    onValueChange={(value: TrendMode) =>
                      setReview((prev) => ({ ...prev, trendMode: value }))
                    }
                  >
                    <SelectTrigger id="trend-mode">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="oscillation">震荡</SelectItem>
                      <SelectItem value="uptrend">上涨</SelectItem>
                      <SelectItem value="downtrend">下跌</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="evaluation">本周评估</Label>
                  <Select
                    value={review.evaluation}
                    onValueChange={(value: WeeklyReview['evaluation']) =>
                      setReview((prev) => ({ ...prev, evaluation: value }))
                    }
                  >
                    <SelectTrigger id="evaluation">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="normal">正常</SelectItem>
                      <SelectItem value="attention">关注</SelectItem>
                      <SelectItem value="pause">暂停</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button onClick={handleSaveReview} disabled={reviewSaved}>
                {reviewSaved ? '已保存' : '保存周复盘'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="discipline" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>纪律日志</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                <Label htmlFor="log-date">日期</Label>
                <Input
                  id="log-date"
                  type="date"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="w-auto"
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="net-value">账户净值</Label>
                  <Input
                    id="net-value"
                    type="number"
                    step="0.01"
                    value={log.netValue ?? ''}
                    onChange={(e) =>
                      setLog((prev) => ({
                        ...prev,
                        netValue: e.target.value === '' ? undefined : Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="weekly-profit">周盈亏</Label>
                  <Input
                    id="weekly-profit"
                    type="number"
                    step="0.01"
                    value={log.weeklyProfit ?? ''}
                    onChange={(e) =>
                      setLog((prev) => ({
                        ...prev,
                        weeklyProfit: e.target.value === '' ? undefined : Number(e.target.value),
                      }))
                    }
                  />
                </div>
              </div>

              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={log.executedPlan}
                  onChange={(e) => setLog((prev) => ({ ...prev, executedPlan: e.target.checked }))}
                />
                按计划执行
              </label>

              <div>
                <Label>冲动记录</Label>
                <div className="mt-2 space-y-2">
                  {log.impulses.map((impulse) => (
                    <div key={impulse.label} className="flex items-center gap-4">
                      <span className="w-24 text-sm">{impulse.label}</span>
                      <label className="flex items-center gap-1 text-sm">
                        <input
                          type="checkbox"
                          checked={impulse.had}
                          onChange={(e) => updateImpulse(impulse.label, { had: e.target.checked })}
                        />
                        出现
                      </label>
                      <label className="flex items-center gap-1 text-sm">
                        <input
                          type="checkbox"
                          checked={impulse.executed}
                          onChange={(e) => updateImpulse(impulse.label, { executed: e.target.checked })}
                        />
                        执行
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Input
                  id="custom-impulse"
                  placeholder="自定义冲动标签"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      addCustomImpulse((e.target as HTMLInputElement).value)
                      ;(e.target as HTMLInputElement).value = ''
                    }
                  }}
                />
                <Button
                  variant="outline"
                  onClick={() => {
                    const input = document.getElementById('custom-impulse') as HTMLInputElement
                    addCustomImpulse(input.value)
                    input.value = ''
                  }}
                >
                  添加
                </Button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="manual-intervention-count">人工干预次数</Label>
                  <Input
                    id="manual-intervention-count"
                    type="number"
                    value={log.manualInterventionCount}
                    onChange={(e) =>
                      setLog((prev) => ({ ...prev, manualInterventionCount: Number(e.target.value) }))
                    }
                  />
                </div>
                <div className="flex items-center">
                  <p className="text-sm text-muted-foreground">
                    纪律准确率：{(accuracyRate * 100).toFixed(0)}%
                  </p>
                </div>
              </div>

              <div>
                <Label htmlFor="reflection">复盘记录</Label>
                <textarea
                  id="reflection"
                  value={log.reflection}
                  onChange={(e) => setLog((prev) => ({ ...prev, reflection: e.target.value }))}
                  placeholder="记录今天的纪律执行情况"
                  className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>

              <Button onClick={handleSaveLog} disabled={logSaved}>
                {logSaved ? '已保存' : '保存纪律日志'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
