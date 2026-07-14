import { useState } from 'react'
import { useGridPlans } from '@/hooks/useGridPlans'
import { useAccount } from '@/hooks/useAccount'
import { saveBacktestResult } from '@/hooks/useBacktests'
import { runBacktest } from '@/lib/backtest'
import { db } from '@/db/db'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import type { PriceBar } from '@/types'

export default function Backtest() {
  const { plans } = useGridPlans()
  const { account } = useAccount()
  const [planId, setPlanId] = useState('')
  const [prices, setPrices] = useState<PriceBar[]>([])
  const [result, setResult] = useState<ReturnType<typeof runBacktest> | null>(null)

  const plan = plans.find((p) => p.id === planId)
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  function setDefaultRange(bars: PriceBar[]) {
    if (bars.length === 0) {
      setStartDate('')
      setEndDate('')
      return
    }
    const end = bars[bars.length - 1].date
    const start = bars.length >= 504 ? bars[bars.length - 504].date : bars[0].date
    setStartDate(start)
    setEndDate(end)
  }

  async function persistPrices(etfId: string, bars: PriceBar[]) {
    await db.transaction('rw', db.priceHistory, async () => {
      await db.priceHistory.where('etfId').equals(etfId).delete()
      await db.priceHistory.bulkAdd(
        bars.map((bar) => ({ ...bar, id: crypto.randomUUID(), etfId }))
      )
    })
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async (ev) => {
      try {
        const XLSX = await import('xlsx')
        const data = new Uint8Array(ev.target?.result as ArrayBuffer)
        const workbook = XLSX.read(data, { type: 'array' })
        const sheet = workbook.Sheets[workbook.SheetNames[0]]
        const json = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as any[][]
        const parsed: PriceBar[] = []
        for (let i = 1; i < json.length; i++) {
          const row = json[i]
          if (!row[0]) continue
          parsed.push({
            date: String(row[0]),
            open: Number(row[1]),
            high: Number(row[2]),
            low: Number(row[3]),
            close: Number(row[4]),
            volume: row[5] ? Number(row[5]) : undefined,
          })
        }
        parsed.sort((a, b) => (a.date > b.date ? 1 : a.date < b.date ? -1 : 0))
        setPrices(parsed)
        setDefaultRange(parsed)
      } catch (err) {
        window.alert('文件解析失败：' + (err instanceof Error ? err.message : String(err)))
      }
    }
    reader.onerror = () => {
      window.alert('无法读取文件，请重试或换一个文件')
    }
    reader.readAsArrayBuffer(file)
  }

  async function handleRun() {
    if (!plan || prices.length === 0) return
    if (startDate > endDate) {
      window.alert('开始日期不能晚于结束日期')
      return
    }
    const backtestPrices = prices.filter((bar) => bar.date >= startDate && bar.date <= endDate)
    if (backtestPrices.length < 70) {
      window.alert('回测区间至少需要 70 根 K 线')
      return
    }
    await persistPrices(plan.etfId, prices)
    const res = runBacktest(plan, backtestPrices, {
      totalCapital: account?.totalCapital ?? 100_000,
      reservedRatio: account?.reservedRatio ?? 0.2,
      commissionRate: account?.commissionRate ?? 0.00005,
      spreadPct: 0.001,
      slippagePct: 0.0005,
    })
    setResult(res)
    await saveBacktestResult(res)
  }

  const m = result?.metrics

  return (
    <div className="space-y-4">
      <PageHeader title="回测" />

      <Card>
        <CardHeader><CardTitle>参数与数据</CardTitle></CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div>
            <Label>选择网格计划</Label>
            <Select value={planId} onValueChange={setPlanId}>
              <SelectTrigger><SelectValue placeholder="选择计划" /></SelectTrigger>
              <SelectContent>
                {plans.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>上传历史行情（CSV/Excel，列：日期/开盘/最高/最低/收盘/成交量）</Label>
            <Input type="file" accept=".csv,.xlsx,.xls" onChange={handleFile} />
          </div>
          <div>
            <Label>开始日期</Label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              disabled={prices.length === 0}
            />
          </div>
          <div>
            <Label>结束日期</Label>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              disabled={prices.length === 0}
            />
          </div>
          <div className="md:col-span-2 space-y-2">
            <Button onClick={handleRun} disabled={!plan || prices.length === 0 || startDate > endDate}>运行回测</Button>
            {prices.length > 0 && (
              <span className="ml-4 text-sm text-muted-foreground">
                已加载 {prices.length} 条行情，回测区间 {prices.filter((bar) => bar.date >= startDate && bar.date <= endDate).length} 条
              </span>
            )}
            {plan && prices.length > 0 && (
              <p className="text-xs text-muted-foreground">运行后会将该 ETF 的 K 线保存到 priceHistory，供 ETF 筛选使用。</p>
            )}
          </div>
        </CardContent>
      </Card>

      {result && m && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm">完整循环次数</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">{m.totalCycles}</p></CardContent></Card>
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm">胜率</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">{(m.winRate * 100).toFixed(1)}%</p></CardContent></Card>
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm">年化收益</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">{(m.annualizedReturnPct * 100).toFixed(2)}%</p></CardContent></Card>
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm">最大回撤</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">{(m.maxDrawdownPct * 100).toFixed(2)}%</p></CardContent></Card>
          </div>

          <Card>
            <CardHeader><CardTitle>总资产曲线</CardTitle></CardHeader>
            <CardContent className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={result.equityCurve}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="totalAssets" stroke="#2563eb" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>成交记录</CardTitle></CardHeader>
            <CardContent className="max-h-96 overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>日期</TableHead>
                    <TableHead>方向</TableHead>
                    <TableHead>价格</TableHead>
                    <TableHead>份额</TableHead>
                    <TableHead>金额</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.trades.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell>{t.date}</TableCell>
                      <TableCell>{t.side === 'buy' ? '买入' : '卖出'}</TableCell>
                      <TableCell>{t.price.toFixed(3)}</TableCell>
                      <TableCell>{t.shares}</TableCell>
                      <TableCell>{t.amount.toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
