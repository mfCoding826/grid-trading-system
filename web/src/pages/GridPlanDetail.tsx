import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import Decimal from 'decimal.js'
import { useGridPlan, useGridLevels, updateGridPlan } from '@/hooks/useGridPlans'
import { useEtfs } from '@/hooks/useEtfs'
import { useTrades, deleteTrade } from '@/hooks/useTrades'
import { useAccount } from '@/hooks/useAccount'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import RiskBadge from '@/components/RiskBadge'
import { pressureTest, roundTripCost } from '@/lib/gridMath'
import { calcPlanPnl } from '@/lib/pnl'

export default function GridPlanDetail() {
  const { id } = useParams()
  const { plan } = useGridPlan(id!)
  const { levels } = useGridLevels(id!)
  const { etfs } = useEtfs()
  const { trades } = useTrades(id!)
  const { account } = useAccount()
  const [testPrice, setTestPrice] = useState('')

  const pnl = useMemo(() => {
    const rate = account?.commissionRate ?? 0.00005
    return calcPlanPnl(trades, levels, rate)
  }, [trades, levels, account])

  if (!plan) return <div>加载中...</div>

  const etf = etfs.find((e) => e.id === plan.etfId)
  const pressure = testPrice ? pressureTest(levels, Number(testPrice)) : null
  const sampleCost = levels[0]
    ? roundTripCost(
        levels[0].actualAmount,
        new Decimal(levels[0].actualAmount).mul(levels[0].sellPrice).div(levels[0].buyPrice).toNumber(),
        account?.commissionRate ?? 0.00005,
        0.001,
        0.0005
      )
    : 0

  async function exportExcel() {
    const XLSX = await import('xlsx')
    const rows = levels.map((l) => ({
      网格序号: l.levelIndex + 1,
      类型: l.gridType,
      买入价: l.buyPrice,
      卖出价: l.sellPrice,
      买入金额: l.actualAmount,
      买入份额: l.shares,
      状态: l.status,
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, '网格表')
    XLSX.writeFile(wb, `${plan!.name}_网格表.xlsx`)
  }

  const statusSeverity = {
    active: 'green',
    paused: 'yellow',
    stopped: 'red',
  } as const

  return (
    <div className="space-y-4">
      <PageHeader title={plan.name}>
        <RiskBadge severity={statusSeverity[plan.status]} />
        <Button variant="outline" onClick={exportExcel}>导出 Excel</Button>
        <Button
          variant={plan.status === 'active' ? 'destructive' : 'default'}
          onClick={() => updateGridPlan(plan.id, { status: plan.status === 'active' ? 'paused' : 'active' })}
        >
          {plan.status === 'active' ? '暂停' : '恢复'}
        </Button>
      </PageHeader>

      <div className="text-muted-foreground">
        标的：{etf?.code} {etf?.name} · 版本：{plan.version} · 基准价：{plan.basePrice} · 间距：{new Decimal(plan.gridSpacingPct).mul(100).toFixed(1)}%
      </div>

      <Card>
        <CardHeader><CardTitle>收益概览</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <div className="text-sm text-muted-foreground">成本</div>
              <div className="text-2xl font-bold">{pnl.cost.toFixed(2)}</div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground">预估利润</div>
              <div className="text-2xl font-bold">{pnl.estimatedProfit.toFixed(2)}</div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground">实际利润</div>
              <div className="text-2xl font-bold">{pnl.actualProfit.toFixed(2)}</div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>网格表</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>层级</TableHead>
                <TableHead>类型</TableHead>
                <TableHead>买入价</TableHead>
                <TableHead>卖出价</TableHead>
                <TableHead>买入金额</TableHead>
                <TableHead>买入份额</TableHead>
                <TableHead>状态</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {levels.map((l) => (
                <TableRow key={l.id}>
                  <TableCell>{l.levelIndex + 1}</TableCell>
                  <TableCell>{l.gridType}</TableCell>
                  <TableCell>{l.buyPrice.toFixed(3)}</TableCell>
                  <TableCell>{l.sellPrice.toFixed(3)}</TableCell>
                  <TableCell>{l.actualAmount.toFixed(2)}</TableCell>
                  <TableCell>{l.shares}</TableCell>
                  <TableCell>{l.status}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>压力测试</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <Label>假设当前价格（元）</Label>
            <Input type="number" step="0.001" value={testPrice} onChange={(e) => setTestPrice(e.target.value)} placeholder="输入价格" />
            {pressure ? (
              <div className="space-y-1 text-sm">
                <p>已投入资金：{pressure.deployedCapital.toFixed(2)}</p>
                <p>持仓市值：{pressure.marketValue.toFixed(2)}</p>
                <p>浮亏：{pressure.paperLoss.toFixed(2)}（{new Decimal(pressure.paperLossPct).mul(100).toFixed(2)}%）</p>
                <p>持仓份额：{pressure.totalShares} · 均价：{pressure.avgCost.toFixed(3)}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>成本测算（首格示例）</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>假设佣金率：万 0.5，价差：0.1%，滑点：0.05%</p>
            <p>单格循环总成本：{sampleCost.toFixed(2)} 元</p>
            <p>成本占首格利润比：{levels[0] ? (() => {
              const profitEstimate = new Decimal(levels[0].actualAmount).mul(plan.gridSpacingPct)
              if (profitEstimate.lte(0)) return '--'
              return new Decimal(sampleCost).div(profitEstimate).mul(100).toFixed(2)
            })() : '--'}%</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>交易记录</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          {trades.length === 0 ? (
            <p className="text-sm text-muted-foreground">暂无交易记录。</p>
          ) : (
            <Table aria-label="交易记录">
              <TableHeader>
                <TableRow>
                  <TableHead>日期</TableHead>
                  <TableHead>方向</TableHead>
                  <TableHead>价格</TableHead>
                  <TableHead>份额</TableHead>
                  <TableHead>金额</TableHead>
                  <TableHead>手续费</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...trades].reverse().map((t) => (
                  <TableRow key={t.id}>
                    <TableCell>{t.date}</TableCell>
                    <TableCell>{t.side === 'buy' ? '买入' : '卖出'}</TableCell>
                    <TableCell>{t.price.toFixed(3)}</TableCell>
                    <TableCell>{t.shares}</TableCell>
                    <TableCell>{t.amount.toFixed(2)}</TableCell>
                    <TableCell>{t.fee.toFixed(2)}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="destructive" size="sm" onClick={() => deleteTrade(t.id)}>撤销</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
