import Dexie, { type EntityTable } from 'dexie'
import type {
  Etf, Account, GridPlan, GridLevel, Trade, Position,
  PriceBar, BacktestResult, DailyChecklist, WeeklyReview,
  DisciplineLog, GlossaryTerm
} from '@/types'

class TradingDb extends Dexie {
  etfs!: EntityTable<Etf, 'id'>
  accounts!: EntityTable<Account, 'id'>
  gridPlans!: EntityTable<GridPlan, 'id'>
  gridLevels!: EntityTable<GridLevel, 'id'>
  trades!: EntityTable<Trade, 'id'>
  positions!: EntityTable<Position, 'id'>
  priceHistory!: EntityTable<PriceBar & { id: string; etfId: string }, 'id'>
  backtestResults!: EntityTable<BacktestResult, 'id'>
  dailyChecklists!: EntityTable<DailyChecklist, 'id'>
  weeklyReviews!: EntityTable<WeeklyReview, 'id'>
  disciplineLogs!: EntityTable<DisciplineLog, 'id'>
  glossaryTerms!: EntityTable<GlossaryTerm, 'id'>

  constructor() {
    super('BandGridTradingDB')
    this.version(2).stores({
      etfs: 'id, code',
      accounts: 'id',
      gridPlans: 'id, etfId, status',
      gridLevels: 'id, planId, levelIndex, gridType, status',
      trades: 'id, planId, gridLevelId, date',
      positions: 'id, planId, gridLevelId, status',
      priceHistory: 'id, etfId, date',
      backtestResults: 'id, planId, createdAt',
      dailyChecklists: 'id, date',
      weeklyReviews: 'id, weekEnding',
      disciplineLogs: 'id, date',
      glossaryTerms: 'id, term, category',
    })
  }
}

export const db = new TradingDb()

export async function getOrCreateAccount(): Promise<Account> {
  const existing = await db.accounts.toCollection().first()
  if (existing) {
    if (typeof existing.commissionRate !== 'number') {
      await db.accounts.update(existing.id, { commissionRate: 0.00005 })
      return { ...existing, commissionRate: 0.00005 }
    }
    return existing
  }
  const account: Account = {
    id: crypto.randomUUID(),
    totalCapital: 100_000,
    reservedRatio: 0.2,
    idleYieldTarget: 0.02,
    commissionRate: 0.00005,
  }
  await db.accounts.add(account)
  return account
}
