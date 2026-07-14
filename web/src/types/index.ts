export type GridVersion = '1.0' | '2.1' | '2.2' | '2.3' | 'combined'

export type GridType = 'small' | 'mid' | 'large'

export type TrendMode = 'oscillation' | 'uptrend' | 'downtrend'

export type PlanStatus = 'active' | 'paused' | 'stopped'

export type LevelStatus = 'pending' | 'bought' | 'sold'

export interface Etf {
  id: string
  code: string
  name: string
  category: string
  scale?: number
  avgTurnover?: number
  priceRange?: { low: number; high: number }
  note?: string
}

export interface Account {
  id: string
  totalCapital: number
  reservedRatio: number
  idleYieldTarget: number
  commissionRate: number
}

export interface StopLossRules {
  level1: { drawdownPct: number; action: string }
  level2: { deployedPct: number; drawdownPct: number; action: string }
  level3: { deployedPct: number; drawdownPct: number; action: string }
}

export interface MultiGridConfig {
  small: { spacingPct: number; capitalPct: number }
  mid: { spacingPct: number; capitalPct: number }
  large: { spacingPct: number; capitalPct: number }
}

export interface GridPlan {
  id: string
  name: string
  etfId: string
  version: GridVersion
  basePrice: number
  gridSpacingPct: number
  gridCount: number
  baseAmountPerGrid: number
  profitRetentionMode: 'none' | 'single' | 'double' | 'triple'
  incrementPct: number
  multiGridConfig: MultiGridConfig
  dynamicSpacingEnabled: boolean
  trendFilterEnabled: boolean
  stopLossRules: StopLossRules
  status: PlanStatus
  createdAt: number
  updatedAt: number
}

export interface GridLevel {
  id: string
  planId: string
  levelIndex: number
  gridType: GridType
  buyPrice: number
  sellPrice: number
  baseAmount: number
  actualAmount: number
  coefficient: number
  shares: number
  status: LevelStatus
  triggeredBuyAt?: string
  triggeredSellAt?: string
  tradeIds: string[]
}

export interface Trade {
  id: string
  planId: string
  gridLevelId: string
  side: 'buy' | 'sell'
  date: string
  price: number
  shares: number
  amount: number
  fee: number
  costBasis: number
  type: 'manual' | 'backtest'
  note?: string
}

export interface Position {
  id: string
  planId: string
  gridLevelId: string
  shares: number
  avgCost: number
  status: 'open' | 'closed'
  retainedShares: number
  realizedProfit: number
}

export interface PriceBar {
  date: string
  open: number
  high: number
  low: number
  close: number
  volume?: number
}

export interface BacktestMetrics {
  totalCycles: number
  winRate: number
  avgProfitPerCycle: number
  annualizedReturnPct: number
  maxDrawdownPct: number
  maxHoldingDays: number
  sharpeRatio: number
}

export interface BacktestResult {
  id: string
  planId: string
  startDate: string
  endDate: string
  configSnapshot: GridPlan
  metrics: BacktestMetrics
  equityCurve: { date: string; totalAssets: number }[]
  trades: Trade[]
  createdAt: number
}

export interface ScreenerScores {
  volatility: number
  trend: number
  meanReversion: number
  liquidity: number
  feeEfficiency: number
}

export interface ScreenerResult {
  etfId: string
  code: string
  name: string
  category: string
  dataBars: number
  sufficient: boolean
  hv20: number
  trendMode: TrendMode
  scores: ScreenerScores
  compositeScore: number
  reason?: string
}

export interface DailyChecklist {
  id: string
  date: string
  preMarket: {
    positionValue?: number
    cash?: number
    conditionsChecked?: boolean
    newsChecked?: boolean
    needManualIntervention?: boolean
    interventionReason?: string
  }
  intraMarket: {
    buyTriggered?: boolean
    buyLevel?: number
    buyPrice?: number
    sellTriggered?: boolean
    sellLevel?: number
    sellPrice?: number
    manualImpulse?: boolean
    impulseReason?: string
    extremeMovement?: boolean
  }
  postMarket: {
    tradesVerified?: boolean
    excelUpdated?: boolean
    basePositionRatio?: number
    cashCoverage?: number
    idleCashInvested?: boolean
    disciplineLogWritten?: boolean
  }
  summary: string
  emergencyTriggered: boolean
}

export interface WeeklyReview {
  id: string
  weekEnding: string
  hv20: number
  ma20: number
  ma60: number
  trendMode: TrendMode
  buyCount: number
  sellCount: number
  netProfit: number
  evaluation: 'normal' | 'attention' | 'pause'
}

export interface DisciplineLog {
  id: string
  date: string
  netValue?: number
  weeklyProfit?: number
  executedPlan: boolean
  impulses: { label: string; had: boolean; executed: boolean }[]
  reflection: string
  manualInterventionCount: number
  accuracyRate: number
}

export interface GlossaryTerm {
  id: string
  term: string
  pinyin?: string
  category: string
  definition: string
  example: string
  source?: string
  relatedTerms: string[]
}
