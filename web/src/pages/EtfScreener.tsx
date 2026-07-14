import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useEtfs } from '@/hooks/useEtfs'
import { useAccount } from '@/hooks/useAccount'
import { useAllPriceHistory, groupPriceHistoryByEtf } from '@/hooks/usePriceHistory'
import { screenEtfs, gradeBadgeClass } from '@/lib/screener'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { ScreenerResult } from '@/types'

type SortKey = 'compositeScore' | 'hv20' | 'dataBars' | 'volatility' | 'trend' | 'meanReversion' | 'liquidity' | 'feeEfficiency'

const trendLabels: Record<ScreenerResult['trendMode'], string> = {
  oscillation: '震荡',
  uptrend: '上涨',
  downtrend: '下跌',
}

export default function EtfScreener() {
  const { etfs } = useEtfs()
  const { account } = useAccount()
  const historyRecords = useAllPriceHistory()

  const [category, setCategory] = useState<string>('全部')
  const [minScore, setMinScore] = useState<number>(0)
  const [onlyWithData, setOnlyWithData] = useState(false)
  const [onlySufficient, setOnlySufficient] = useState(false)
  const [sortKey, setSortKey] = useState<SortKey>('compositeScore')
  const [sortDesc, setSortDesc] = useState(true)

  const categories = useMemo(() => {
    const set = new Set(etfs.map((e) => e.category))
    return ['全部', ...Array.from(set).sort()]
  }, [etfs])

  const results = useMemo(() => {
    if (!account) return []
    const pricesByEtf = groupPriceHistoryByEtf(historyRecords)
    return screenEtfs(etfs, pricesByEtf, account)
  }, [etfs, historyRecords, account])

  const filtered = useMemo(() => {
    let list = results.filter((r) => {
      if (category !== '全部' && r.category !== category) return false
      if (r.compositeScore < minScore) return false
      if (onlyWithData && r.dataBars === 0) return false
      if (onlySufficient && !r.sufficient) return false
      return true
    })

    list = [...list].sort((a, b) => {
      let aVal: number
      let bVal: number
      if (sortKey === 'compositeScore') {
        aVal = a.compositeScore
        bVal = b.compositeScore
      } else if (sortKey === 'hv20') {
        aVal = a.hv20
        bVal = b.hv20
      } else if (sortKey === 'dataBars') {
        aVal = a.dataBars
        bVal = b.dataBars
      } else {
        aVal = a.scores[sortKey]
        bVal = b.scores[sortKey]
      }
      return sortDesc ? bVal - aVal : aVal - bVal
    })

    return list
  }, [results, category, minScore, onlyWithData, onlySufficient, sortKey, sortDesc])

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDesc((d) => !d)
    } else {
      setSortKey(key)
      setSortDesc(true)
    }
  }

  function sortIndicator(key: SortKey) {
    if (sortKey !== key) return ''
    return sortDesc ? ' ↓' : ' ↑'
  }

  if (!account) {
    return (
      <div className="space-y-4">
        <PageHeader title="ETF 网格筛选" />
        <p className="text-sm text-muted-foreground">加载中…</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <PageHeader title="ETF 网格筛选">
        <p className="text-sm text-muted-foreground">基于 priceHistory 中的历史 K 线数据打分</p>
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle>筛选条件</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-4">
          <div>
            <Label htmlFor="category">类别</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="category"><SelectValue /></SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="min-score">最低综合分（0–100）</Label>
            <Input
              id="min-score"
              type="number"
              min={0}
              max={100}
              value={minScore}
              onChange={(e) => setMinScore(Math.max(0, Math.min(100, Number(e.target.value))))}
            />
          </div>
          <label className="flex items-center gap-2 pt-6">
            <input type="checkbox" checked={onlyWithData} onChange={(e) => setOnlyWithData(e.target.checked)} />
            仅显示有数据
          </label>
          <label className="flex items-center gap-2 pt-6">
            <input type="checkbox" checked={onlySufficient} onChange={(e) => setOnlySufficient(e.target.checked)} />
            仅显示数据充足
          </label>
        </CardContent>
      </Card>

      {etfs.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          暂无 ETF，请先在<Link to="/etfs" className="underline">标的管理</Link>页面添加。
        </p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          没有符合条件的 ETF。有 ETF 但无数据？请先在<Link to="/backtest" className="underline">回测</Link>页面上传 K 线。
        </p>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>代码</TableHead>
                  <TableHead>名称</TableHead>
                  <TableHead>类别</TableHead>
                  <TableHead className="cursor-pointer" onClick={() => toggleSort('dataBars')}>K线天数{sortIndicator('dataBars')}</TableHead>
                  <TableHead className="cursor-pointer" onClick={() => toggleSort('hv20')}>HV20{sortIndicator('hv20')}</TableHead>
                  <TableHead>趋势</TableHead>
                  <TableHead className="cursor-pointer" onClick={() => toggleSort('volatility')}>波动{sortIndicator('volatility')}</TableHead>
                  <TableHead className="cursor-pointer" onClick={() => toggleSort('trend')}>趋势分{sortIndicator('trend')}</TableHead>
                  <TableHead className="cursor-pointer" onClick={() => toggleSort('meanReversion')}>均值回归{sortIndicator('meanReversion')}</TableHead>
                  <TableHead className="cursor-pointer" onClick={() => toggleSort('liquidity')}>流动性{sortIndicator('liquidity')}</TableHead>
                  <TableHead className="cursor-pointer" onClick={() => toggleSort('feeEfficiency')}>费率效率{sortIndicator('feeEfficiency')}</TableHead>
                  <TableHead className="cursor-pointer" onClick={() => toggleSort('compositeScore')}>综合分{sortIndicator('compositeScore')}</TableHead>
                  <TableHead>操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => (
                  <TableRow key={r.etfId}>
                    <TableCell className="font-medium">{r.code}</TableCell>
                    <TableCell>{r.name}</TableCell>
                    <TableCell>{r.category}</TableCell>
                    <TableCell className={r.dataBars < 70 ? 'text-red-600' : undefined}>
                      {r.dataBars}
                    </TableCell>
                    <TableCell>{(r.hv20 * 100).toFixed(1)}%</TableCell>
                    <TableCell>{r.sufficient ? trendLabels[r.trendMode] : '—'}</TableCell>
                    <TableCell>{r.sufficient ? r.scores.volatility : '—'}</TableCell>
                    <TableCell>{r.sufficient ? r.scores.trend : '—'}</TableCell>
                    <TableCell>{r.sufficient ? r.scores.meanReversion : '—'}</TableCell>
                    <TableCell>{r.scores.liquidity}</TableCell>
                    <TableCell>{r.sufficient ? r.scores.feeEfficiency : '—'}</TableCell>
                    <TableCell>
                      {r.sufficient ? (
                        <Badge className={gradeBadgeClass(r.compositeScore, r.sufficient)}>
                          {r.compositeScore}
                        </Badge>
                      ) : (
                        <Badge variant="outline">数据不足</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {r.sufficient && r.compositeScore >= minScore ? (
                        <Button asChild size="sm" variant="outline">
                          <Link to={`/plans/new?etfId=${r.etfId}`}>新建计划</Link>
                        </Button>
                      ) : (
                        <Button asChild size="sm" variant="ghost">
                          <Link to="/backtest">去回测上传</Link>
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
