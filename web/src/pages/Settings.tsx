import { useEffect, useRef, useState } from 'react'
import Decimal from 'decimal.js'
import { useAccount, updateAccount } from '@/hooks/useAccount'
import { db, getOrCreateAccount } from '@/db/db'
import { seedEtfs } from '@/db/seed'
import { seedGlossaryTerms } from '@/db/seedGlossary'
import PageHeader from '@/components/PageHeader'
import type {
  Account,
  Etf,
  GridPlan,
  GridLevel,
  Trade,
  Position,
  BacktestResult,
  DailyChecklist,
  WeeklyReview,
  DisciplineLog,
  GlossaryTerm,
} from '@/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import packageJson from '../../package.json'

const TABLE_NAMES = [
  'etfs',
  'accounts',
  'gridPlans',
  'gridLevels',
  'trades',
  'positions',
  'priceHistory',
  'backtestResults',
  'dailyChecklists',
  'weeklyReviews',
  'disciplineLogs',
  'glossaryTerms',
] as const

type TableName = (typeof TABLE_NAMES)[number]
type Backup = Partial<Record<TableName, Record<string, unknown>[]>>

function isBackup(data: unknown): data is Backup {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return false
  const obj = data as Record<string, unknown>
  return TABLE_NAMES.every((name) => {
    const value = obj[name]
    return value === undefined || Array.isArray(value)
  })
}

function timestampLabel(): string {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
}

function isValidAccountRow(row: unknown): row is Account {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) return false
  const obj = row as Record<string, unknown>
  return (
    typeof obj.id === 'string' &&
    typeof obj.totalCapital === 'number' &&
    typeof obj.reservedRatio === 'number' &&
    typeof obj.idleYieldTarget === 'number' &&
    (obj.commissionRate === undefined || typeof obj.commissionRate === 'number')
  )
}

function isValidEtfRow(row: unknown): row is Etf {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) return false
  const obj = row as Record<string, unknown>
  return (
    typeof obj.id === 'string' &&
    typeof obj.code === 'string' &&
    typeof obj.name === 'string' &&
    typeof obj.category === 'string'
  )
}

function isValidGridPlanRow(row: unknown): row is GridPlan {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) return false
  const obj = row as Record<string, unknown>
  const validVersions = ['1.0', '2.1', '2.2', '2.3', 'combined']
  const validProfitRetentionModes = ['none', 'single', 'double', 'triple']
  const validStatuses = ['active', 'paused', 'stopped']
  if (
    typeof obj.id !== 'string' ||
    typeof obj.name !== 'string' ||
    typeof obj.etfId !== 'string' ||
    typeof obj.basePrice !== 'number' ||
    typeof obj.gridSpacingPct !== 'number' ||
    typeof obj.gridCount !== 'number' ||
    typeof obj.baseAmountPerGrid !== 'number' ||
    typeof obj.incrementPct !== 'number' ||
    typeof obj.createdAt !== 'number' ||
    typeof obj.updatedAt !== 'number'
  ) {
    return false
  }
  if (!validVersions.includes(obj.version as string)) return false
  if (!validProfitRetentionModes.includes(obj.profitRetentionMode as string)) return false
  if (typeof obj.dynamicSpacingEnabled !== 'boolean') return false
  if (typeof obj.trendFilterEnabled !== 'boolean') return false
  if (!validStatuses.includes(obj.status as string)) return false
  const rules = obj.stopLossRules
  if (typeof rules !== 'object' || rules === null || Array.isArray(rules)) return false
  const r = rules as Record<string, unknown>
  for (const level of ['level1', 'level2', 'level3']) {
    const levelRule = r[level]
    if (typeof levelRule !== 'object' || levelRule === null || Array.isArray(levelRule)) return false
    const lr = levelRule as Record<string, unknown>
    if (typeof lr.drawdownPct !== 'number' || typeof lr.action !== 'string') return false
    if (level !== 'level1' && typeof lr.deployedPct !== 'number') return false
  }
  const multiGrid = obj.multiGridConfig
  if (typeof multiGrid !== 'object' || multiGrid === null || Array.isArray(multiGrid)) return false
  const mg = multiGrid as Record<string, unknown>
  for (const size of ['small', 'mid', 'large']) {
    const cfg = mg[size]
    if (typeof cfg !== 'object' || cfg === null || Array.isArray(cfg)) return false
    const c = cfg as Record<string, unknown>
    if (typeof c.spacingPct !== 'number' || typeof c.capitalPct !== 'number') return false
  }
  return true
}

function isValidGridLevelRow(row: unknown): row is GridLevel {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) return false
  const obj = row as Record<string, unknown>
  return (
    typeof obj.id === 'string' &&
    typeof obj.planId === 'string' &&
    typeof obj.levelIndex === 'number' &&
    typeof obj.gridType === 'string' &&
    typeof obj.buyPrice === 'number' &&
    typeof obj.sellPrice === 'number' &&
    typeof obj.baseAmount === 'number' &&
    typeof obj.actualAmount === 'number' &&
    typeof obj.coefficient === 'number' &&
    typeof obj.shares === 'number' &&
    typeof obj.status === 'string' &&
    Array.isArray(obj.tradeIds)
  )
}

function isValidTradeRow(row: unknown): row is Trade {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) return false
  const obj = row as Record<string, unknown>
  return (
    typeof obj.id === 'string' &&
    typeof obj.planId === 'string' &&
    typeof obj.gridLevelId === 'string' &&
    (obj.side === 'buy' || obj.side === 'sell') &&
    typeof obj.date === 'string' &&
    typeof obj.price === 'number' &&
    typeof obj.shares === 'number' &&
    typeof obj.amount === 'number' &&
    typeof obj.fee === 'number' &&
    typeof obj.costBasis === 'number' &&
    (obj.type === 'manual' || obj.type === 'backtest')
  )
}

function isValidPositionRow(row: unknown): row is Position {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) return false
  const obj = row as Record<string, unknown>
  return (
    typeof obj.id === 'string' &&
    typeof obj.planId === 'string' &&
    typeof obj.gridLevelId === 'string' &&
    typeof obj.shares === 'number' &&
    typeof obj.avgCost === 'number' &&
    (obj.status === 'open' || obj.status === 'closed') &&
    typeof obj.retainedShares === 'number'
  )
}

function isValidPriceHistoryRow(row: unknown): row is { id: string; etfId: string; date: string; open: number; high: number; low: number; close: number } {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) return false
  const obj = row as Record<string, unknown>
  return (
    typeof obj.id === 'string' &&
    typeof obj.etfId === 'string' &&
    typeof obj.date === 'string' &&
    typeof obj.open === 'number' &&
    typeof obj.high === 'number' &&
    typeof obj.low === 'number' &&
    typeof obj.close === 'number'
  )
}

function isValidBacktestResultRow(row: unknown): row is BacktestResult {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) return false
  const obj = row as Record<string, unknown>
  return (
    typeof obj.id === 'string' &&
    typeof obj.planId === 'string' &&
    typeof obj.startDate === 'string' &&
    typeof obj.endDate === 'string' &&
    isValidGridPlanRow(obj.configSnapshot) &&
    typeof obj.metrics === 'object' &&
    obj.metrics !== null &&
    !Array.isArray(obj.metrics) &&
    Array.isArray(obj.equityCurve) &&
    Array.isArray(obj.trades) &&
    obj.trades.every((t) => isValidTradeRow(t)) &&
    typeof obj.createdAt === 'number'
  )
}

function isValidDailyChecklistRow(row: unknown): row is DailyChecklist {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) return false
  const obj = row as Record<string, unknown>
  return (
    typeof obj.id === 'string' &&
    typeof obj.date === 'string' &&
    typeof obj.preMarket === 'object' &&
    obj.preMarket !== null &&
    !Array.isArray(obj.preMarket) &&
    typeof obj.intraMarket === 'object' &&
    obj.intraMarket !== null &&
    !Array.isArray(obj.intraMarket) &&
    typeof obj.postMarket === 'object' &&
    obj.postMarket !== null &&
    !Array.isArray(obj.postMarket) &&
    typeof obj.summary === 'string' &&
    typeof obj.emergencyTriggered === 'boolean'
  )
}

function isValidWeeklyReviewRow(row: unknown): row is WeeklyReview {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) return false
  const obj = row as Record<string, unknown>
  const validTrendModes = ['oscillation', 'uptrend', 'downtrend']
  const validEvaluations = ['normal', 'attention', 'pause']
  return (
    typeof obj.id === 'string' &&
    typeof obj.weekEnding === 'string' &&
    typeof obj.hv20 === 'number' &&
    typeof obj.ma20 === 'number' &&
    typeof obj.ma60 === 'number' &&
    validTrendModes.includes(obj.trendMode as string) &&
    typeof obj.buyCount === 'number' &&
    typeof obj.sellCount === 'number' &&
    typeof obj.netProfit === 'number' &&
    validEvaluations.includes(obj.evaluation as string)
  )
}

function isValidDisciplineLogRow(row: unknown): row is DisciplineLog {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) return false
  const obj = row as Record<string, unknown>
  return (
    typeof obj.id === 'string' &&
    typeof obj.date === 'string' &&
    typeof obj.executedPlan === 'boolean' &&
    Array.isArray(obj.impulses) &&
    obj.impulses.every((impulse: unknown) => {
      if (typeof impulse !== 'object' || impulse === null || Array.isArray(impulse)) return false
      const i = impulse as Record<string, unknown>
      return typeof i.label === 'string' && typeof i.had === 'boolean' && typeof i.executed === 'boolean'
    }) &&
    typeof obj.reflection === 'string' &&
    typeof obj.manualInterventionCount === 'number' &&
    typeof obj.accuracyRate === 'number'
  )
}

function isValidGlossaryTermRow(row: unknown): row is GlossaryTerm {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) return false
  const obj = row as Record<string, unknown>
  return (
    typeof obj.id === 'string' &&
    typeof obj.term === 'string' &&
    typeof obj.category === 'string' &&
    typeof obj.definition === 'string' &&
    typeof obj.example === 'string' &&
    Array.isArray(obj.relatedTerms) &&
    obj.relatedTerms.every((r) => typeof r === 'string')
  )
}

const TABLE_VALIDATORS: {
  [K in TableName]: (row: unknown) => boolean
} = {
  etfs: isValidEtfRow,
  accounts: isValidAccountRow,
  gridPlans: isValidGridPlanRow,
  gridLevels: isValidGridLevelRow,
  trades: isValidTradeRow,
  positions: isValidPositionRow,
  priceHistory: isValidPriceHistoryRow,
  backtestResults: isValidBacktestResultRow,
  dailyChecklists: isValidDailyChecklistRow,
  weeklyReviews: isValidWeeklyReviewRow,
  disciplineLogs: isValidDisciplineLogRow,
  glossaryTerms: isValidGlossaryTermRow,
}

export default function Settings() {
  const { account } = useAccount()
  const [totalCapital, setTotalCapital] = useState('')
  const [reservedRatio, setReservedRatio] = useState('')
  const [idleYieldTarget, setIdleYieldTarget] = useState('')
  const [commissionRate, setCommissionRate] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (account) {
      setTotalCapital(new Decimal(account.totalCapital).toFixed(2))
      setReservedRatio(new Decimal(account.reservedRatio).mul(100).toFixed(2))
      setIdleYieldTarget(new Decimal(account.idleYieldTarget).mul(100).toFixed(2))
      setCommissionRate(new Decimal(account.commissionRate).mul(10000).toFixed(2))
    }
  }, [account])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!account) return

    let total: number
    let reserved: number
    let idle: number
    let commission: number
    try {
      total = new Decimal(totalCapital).toNumber()
      reserved = new Decimal(reservedRatio).div(100).toNumber()
      idle = new Decimal(idleYieldTarget).div(100).toNumber()
      commission = new Decimal(commissionRate).div(10000).toNumber()
    } catch {
      window.alert('请输入有效的数字')
      return
    }

    if (total < 0) {
      window.alert('总资金必须是非负数')
      return
    }
    if (reserved < 0 || reserved > 1) {
      window.alert('预留比例必须在 0%–100% 之间')
      return
    }
    if (idle < 0) {
      window.alert('闲钱收益目标必须是非负数')
      return
    }
    if (commission < 0) {
      window.alert('手续费率必须是非负数')
      return
    }

    setSaving(true)
    try {
      await updateAccount(account.id, {
        totalCapital: total,
        reservedRatio: reserved,
        idleYieldTarget: idle,
        commissionRate: commission,
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } finally {
      setSaving(false)
    }
  }

  async function handleExport() {
    const backup: Backup = {}
    for (const name of TABLE_NAMES) {
      backup[name] = await db.table(name).toArray()
    }
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `band-grid-backup-${timestampLabel()}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    let parsed: unknown
    try {
      const text = await file.text()
      parsed = JSON.parse(text)
    } catch {
      window.alert('无法解析 JSON 文件')
      return
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }

    if (!isBackup(parsed)) {
      window.alert('备份文件格式不正确：顶层必须包含所有数据表数组')
      return
    }

    if (!window.confirm('导入将覆盖当前所有数据（标的、计划、交易、持仓、回测、清单、日志、名词解释等）。确定继续？')) return

    for (const name of TABLE_NAMES) {
      const rows = parsed[name]
      if (!rows || rows.length === 0) continue
      const validator = TABLE_VALIDATORS[name]
      if (!rows.every(validator)) {
        window.alert(`备份文件中 ${name} 表数据格式不正确：缺少必要字段`)
        return
      }
    }

    const tables = TABLE_NAMES.map((name) => db.table(name))
    try {
      await db.transaction('rw', tables, async () => {
        for (const name of TABLE_NAMES) {
          await db.table(name).clear()
          let rows = parsed[name]
          if (rows && rows.length > 0) {
            if (name === 'accounts') {
              rows = rows.map((row) => ({
                ...row,
                commissionRate: typeof row.commissionRate === 'number' ? row.commissionRate : 0.00005,
              }))
            }
            await db.table(name).bulkAdd(rows)
          }
        }
      })
    } catch (err) {
      window.alert('导入失败：' + (err instanceof Error ? err.message : String(err)))
    }
  }

  async function handleClearAll() {
    if (!window.confirm('确定要清空所有数据吗？此操作不可恢复。')) return
    await db.delete()
    await db.open()
    await seedEtfs()
    await getOrCreateAccount()
    await seedGlossaryTerms()
  }

  return (
    <div className="space-y-4">
      <PageHeader title="设置" />

      <Card>
        <CardHeader>
          <CardTitle>账户设置</CardTitle>
          <CardDescription>设置总资金、预留比例、闲钱收益目标与 ETF 手续费率</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="totalCapital">总资金（元）</Label>
              <Input
                id="totalCapital"
                type="number"
                step="0.01"
                min="0"
                value={totalCapital}
                onChange={(e) => setTotalCapital(e.target.value)}
                placeholder="例如 100000"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="reservedRatio">预留比例（%）</Label>
              <Input
                id="reservedRatio"
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={reservedRatio}
                onChange={(e) => setReservedRatio(e.target.value)}
                placeholder="例如 20"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="idleYieldTarget">闲钱收益目标（%）</Label>
              <Input
                id="idleYieldTarget"
                type="number"
                step="0.01"
                min="0"
                value={idleYieldTarget}
                onChange={(e) => setIdleYieldTarget(e.target.value)}
                placeholder="例如 2"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="commissionRate">ETF 手续费率（万）</Label>
              <Input
                id="commissionRate"
                type="number"
                step="0.01"
                min="0"
                value={commissionRate}
                onChange={(e) => setCommissionRate(e.target.value)}
                placeholder="例如 0.5"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              {saved && <span className="text-sm text-green-600">已保存</span>}
              <Button type="submit" disabled={saving || !account}>
                保存账户设置
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>数据管理</CardTitle>
          <CardDescription>导出、导入或清空本地数据</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Button variant="outline" onClick={handleExport}>
              导出数据
            </Button>
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
            >
              导入数据
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImport}
              data-testid="import-file-input"
            />
          </div>

          <div className="rounded-md border border-destructive/50 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium text-destructive">危险操作</p>
                <p className="text-sm text-muted-foreground">
                  清空所有本地数据，恢复默认 ETF、账户与术语。
                </p>
              </div>
              <Button variant="destructive" onClick={handleClearAll}>
                清空所有数据
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <p className="text-center text-xs text-muted-foreground">
        版本 {packageJson.version}
      </p>
    </div>
  )
}
