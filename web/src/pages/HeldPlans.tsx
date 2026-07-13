import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import Decimal from 'decimal.js'
import { useGridPlans } from '@/hooks/useGridPlans'
import { useTrades } from '@/hooks/useTrades'
import PageHeader from '@/components/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Button } from '@/components/ui/button'

interface HeldPlanSummary {
  planId: string
  planName: string
  totalShares: number
  totalCost: number
  levelCount: number
  lastTradeDate: string | null
}

export default function HeldPlans() {
  const { plans } = useGridPlans()
  const { trades, positions } = useTrades()

  const summaries = useMemo(() => {
    const planMap = new Map<string, HeldPlanSummary>()
    for (const p of plans) {
      planMap.set(p.id, {
        planId: p.id,
        planName: p.name,
        totalShares: 0,
        totalCost: 0,
        levelCount: 0,
        lastTradeDate: null,
      })
    }

    for (const pos of positions) {
      if (pos.shares <= 0) continue
      const summary = planMap.get(pos.planId)
      if (!summary) continue
      summary.totalShares = new Decimal(summary.totalShares).plus(pos.shares).toNumber()
      summary.totalCost = new Decimal(summary.totalCost).plus(new Decimal(pos.shares).mul(pos.avgCost)).toNumber()
      summary.levelCount++
    }

    for (const t of trades) {
      const summary = planMap.get(t.planId)
      if (!summary) continue
      if (!summary.lastTradeDate || t.date > summary.lastTradeDate) {
        summary.lastTradeDate = t.date
      }
    }

    return [...planMap.values()].filter((s) => s.totalShares > 0)
  }, [plans, positions, trades])

  return (
    <div className="space-y-4">
      <PageHeader title="已持有计划" />

      <Card>
        <CardHeader>
          <CardTitle>当前持仓计划</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {summaries.length === 0 ? (
            <p className="text-sm text-muted-foreground">暂无持有计划，请先录入成交。</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>计划名称</TableHead>
                  <TableHead>持仓格子数</TableHead>
                  <TableHead>总份额</TableHead>
                  <TableHead>总成本</TableHead>
                  <TableHead>最近交易</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summaries.map((s) => (
                  <TableRow key={s.planId}>
                    <TableCell className="font-medium">{s.planName}</TableCell>
                    <TableCell>{s.levelCount}</TableCell>
                    <TableCell>{s.totalShares}</TableCell>
                    <TableCell>¥{new Decimal(s.totalCost).toFixed(2)}</TableCell>
                    <TableCell>{s.lastTradeDate ?? '-'}</TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="outline" size="sm">
                        <Link to={`/plans/${s.planId}`}>查看详情</Link>
                      </Button>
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
