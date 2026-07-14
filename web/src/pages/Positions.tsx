import { useMemo, useState } from 'react'
import { useGridPlans, useGridLevels, useAllGridLevels } from '@/hooks/useGridPlans'
import { useTrades, recordTrade } from '@/hooks/useTrades'
import { useAccount } from '@/hooks/useAccount'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import Decimal from 'decimal.js'

export default function Positions() {
  const [planId, setPlanId] = useState('')
  const { plans } = useGridPlans()
  const { trades: allTrades, positions: allPositions } = useTrades()
  const { levels: selectedPlanLevels } = useGridLevels(planId)
  const { levels: allLevels } = useAllGridLevels()

  const [levelId, setLevelId] = useState('')
  const [form, setForm] = useState({
    side: 'buy' as 'buy' | 'sell',
    price: '',
    shares: '',
    date: new Date().toISOString().slice(0, 10),
    note: '',
  })

  const selectedPlan = plans.find((p) => p.id === planId)
  const entryLevels = useMemo(() => selectedPlanLevels ?? [], [selectedPlanLevels])
  const selectedLevel = entryLevels.find((l) => l.id === levelId)

  const displayLevels = useMemo(() => allLevels ?? [], [allLevels])
  const levelById = useMemo(() => new Map(displayLevels.map((l) => [l.id, l])), [displayLevels])

  const trades = useMemo(
    () => (planId ? allTrades.filter((t) => t.planId === planId) : allTrades),
    [allTrades, planId]
  )
  const positions = useMemo(
    () => (planId ? allPositions.filter((p) => p.planId === planId) : allPositions).filter((p) => p.shares > 0),
    [allPositions, planId]
  )

  const totalPositionValue = useMemo(
    () => positions.reduce((sum, p) => sum.plus(new Decimal(p.shares).mul(p.avgCost)), new Decimal(0)).toNumber(),
    [positions]
  )
  const { account } = useAccount()
  const baseRatio = useMemo(
    () =>
      (account?.totalCapital ?? 0) > 0
        ? new Decimal(totalPositionValue).div(account?.totalCapital ?? 0).toNumber()
        : 0,
    [totalPositionValue, account?.totalCapital]
  )

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedPlan || !selectedLevel) return
    const price = Number(form.price)
    const shares = Number(form.shares)
    const amount = new Decimal(price).mul(shares).toNumber()
    const fee = new Decimal(amount).mul(account?.commissionRate ?? 0.00005).toNumber()
    await recordTrade({
      planId: selectedPlan.id,
      gridLevelId: selectedLevel.id,
      side: form.side,
      date: form.date,
      price,
      shares,
      amount,
      fee,
      costBasis: form.side === 'buy' ? amount : selectedLevel.actualAmount,
      type: 'manual',
      note: form.note,
    })
    setForm({ side: 'buy', price: '', shares: '', date: new Date().toISOString().slice(0, 10), note: '' })
  }

  return (
    <div className="space-y-4">
      <PageHeader title="模拟持仓" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>录入成交</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <Label>计划</Label>
                <Select value={planId} onValueChange={(v) => { setPlanId(v); setLevelId('') }}>
                  <SelectTrigger><SelectValue placeholder="选择计划" /></SelectTrigger>
                  <SelectContent>
                    {plans.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>网格层级</Label>
                <Select value={levelId} onValueChange={setLevelId}>
                  <SelectTrigger><SelectValue placeholder="选择层级" /></SelectTrigger>
                  <SelectContent>
                    {entryLevels.map((l) => (
                      <SelectItem key={l.id} value={l.id}>第{l.levelIndex + 1}格 · 买{l.buyPrice.toFixed(3)} / 卖{l.sellPrice.toFixed(3)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>方向</Label>
                <Select value={form.side} onValueChange={(v) => setForm({ ...form, side: v as 'buy' | 'sell' })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="buy">买入</SelectItem>
                    <SelectItem value="sell">卖出</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>价格</Label>
                <Input type="number" step="0.001" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
              </div>
              <div>
                <Label>份额</Label>
                <Input type="number" step="100" value={form.shares} onChange={(e) => setForm({ ...form, shares: e.target.value })} required />
              </div>
              <div>
                <Label>日期</Label>
                <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
              </div>
              <Button type="submit" className="w-full">保存</Button>
            </form>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>持仓概览（底仓占比 {new Decimal(baseRatio).mul(100).toFixed(1)}%）</CardTitle>
            <Select value={planId} onValueChange={(v) => { setPlanId(v); setLevelId('') }}>
              <SelectTrigger className="w-40"><SelectValue placeholder="全部计划" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="">全部计划</SelectItem>
                {plans.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardHeader>
          <CardContent>
            <Table aria-label="持仓概览">
              <TableHeader>
                <TableRow>
                  <TableHead>计划</TableHead>
                  <TableHead>层级</TableHead>
                  <TableHead>持仓份额</TableHead>
                  <TableHead>成本</TableHead>
                  <TableHead>状态</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {positions.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground">暂无持仓</TableCell>
                  </TableRow>
                )}
                {positions.map((p) => {
                  const plan = plans.find((x) => x.id === p.planId)
                  const level = levelById.get(p.gridLevelId)
                  return (
                    <TableRow key={p.id}>
                      <TableCell>{plan?.name ?? p.planId}</TableCell>
                      <TableCell>{level ? `第${level.levelIndex + 1}格 · ${level.gridType}` : p.gridLevelId.slice(0, 6)}</TableCell>
                      <TableCell>{p.shares}</TableCell>
                      <TableCell>{p.avgCost.toFixed(3)}</TableCell>
                      <TableCell>{p.status === 'open' ? '持仓中' : '已平仓'}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>交易流水</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <Table aria-label="交易流水">
            <TableHeader>
              <TableRow>
                <TableHead>日期</TableHead>
                <TableHead>计划</TableHead>
                <TableHead>方向</TableHead>
                <TableHead>价格</TableHead>
                <TableHead>份额</TableHead>
                <TableHead>金额</TableHead>
                <TableHead>手续费</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...trades].reverse().map((t) => (
                <TableRow key={t.id}>
                  <TableCell>{t.date}</TableCell>
                  <TableCell>{plans.find((p) => p.id === t.planId)?.name}</TableCell>
                  <TableCell>{t.side === 'buy' ? '买入' : '卖出'}</TableCell>
                  <TableCell>{t.price.toFixed(3)}</TableCell>
                  <TableCell>{t.shares}</TableCell>
                  <TableCell>{t.amount.toFixed(2)}</TableCell>
                  <TableCell>{t.fee.toFixed(2)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
