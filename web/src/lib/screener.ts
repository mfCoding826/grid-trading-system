import type { Etf, PriceBar, Account, ScreenerResult, ScreenerScores, TrendMode } from '@/types'
import { hv20, classifyTrendMode, ma } from './indicators'
import { dynamicSpacing } from './risk'

const MIN_BARS = 70
const MAX_BARS = 252

function lastBars(prices: PriceBar[], count: number): PriceBar[] {
  if (prices.length <= count) return prices
  return prices.slice(-count)
}

function volatilityScore(hv: number): number {
  if (hv <= 0) return 0
  if (hv <= 0.10) return Math.round((hv / 0.10) * 100)
  if (hv <= 0.35) return 100
  if (hv <= 0.60) return Math.round(((0.60 - hv) / 0.25) * 100)
  return 0
}

function trendScore(trend: TrendMode): number {
  switch (trend) {
    case 'oscillation': return 100
    case 'uptrend': return 30
    case 'downtrend': return 10
  }
}

function meanReversionScore(prices: PriceBar[]): number {
  if (prices.length < 25) return 0
  const recent = prices.slice(-60)
  let crossings = 0
  for (let i = 1; i < recent.length; i++) {
    const window = recent.slice(0, i + 1)
    if (window.length < 20) continue
    const ma20 = ma(window, 20)
    const prev = recent[i - 1].close
    const curr = recent[i].close
    if ((prev < ma20 && curr > ma20) || (prev > ma20 && curr < ma20)) {
      crossings++
    }
  }
  return Math.min(crossings / 10, 1) * 100
}

function liquidityScore(etf: Etf): number {
  const scaleScore = etf.scale !== undefined
    ? Math.min(etf.scale / 5_000_000_000, 1) * 100
    : undefined
  const turnoverScore = etf.avgTurnover !== undefined
    ? Math.min(etf.avgTurnover / 500_000_000, 1) * 100
    : undefined

  if (scaleScore !== undefined && turnoverScore !== undefined) {
    return Math.round((scaleScore + turnoverScore) / 2)
  }
  if (scaleScore !== undefined) return Math.round(scaleScore)
  if (turnoverScore !== undefined) return Math.round(turnoverScore)
  return 50
}

function feeEfficiencyScore(hv: number, commissionRate: number): number {
  const spacing = dynamicSpacing(hv)
  const roundTripCostPct = commissionRate * 2 + 0.001 + 0.0005
  const ratio = roundTripCostPct / spacing
  if (ratio <= 0.10) return 100
  if (ratio >= 0.50) return 0
  return Math.round(((0.50 - ratio) / 0.40) * 100)
}

export function screenEtf(etf: Etf, prices: PriceBar[], account: Account): ScreenerResult {
  const dataBars = prices.length

  if (dataBars < MIN_BARS) {
    return {
      etfId: etf.id,
      code: etf.code,
      name: etf.name,
      category: etf.category,
      dataBars,
      sufficient: false,
      hv20: 0,
      trendMode: 'oscillation',
      scores: {
        volatility: 0,
        trend: 0,
        meanReversion: 0,
        liquidity: liquidityScore(etf),
        feeEfficiency: 0,
      },
      compositeScore: 0,
      reason: `K 线数据不足，至少需要 ${MIN_BARS} 个交易日`,
    }
  }

  const recent = lastBars(prices, MAX_BARS)
  const hv = hv20(recent)
  const trend = classifyTrendMode(recent)

  const scores: ScreenerScores = {
    volatility: volatilityScore(hv),
    trend: trendScore(trend),
    meanReversion: Math.round(meanReversionScore(recent)),
    liquidity: liquidityScore(etf),
    feeEfficiency: feeEfficiencyScore(hv, account.commissionRate ?? 0.00005),
  }

  const compositeScore = Math.round(
    scores.volatility * 0.25 +
    scores.trend * 0.25 +
    scores.meanReversion * 0.20 +
    scores.liquidity * 0.15 +
    scores.feeEfficiency * 0.15
  )

  return {
    etfId: etf.id,
    code: etf.code,
    name: etf.name,
    category: etf.category,
    dataBars,
    sufficient: true,
    hv20: hv,
    trendMode: trend,
    scores,
    compositeScore,
  }
}

export function screenEtfs(
  etfs: Etf[],
  pricesByEtf: Map<string, PriceBar[]>,
  account: Account,
): ScreenerResult[] {
  return etfs.map((etf) => {
    const prices = pricesByEtf.get(etf.id) ?? []
    return screenEtf(etf, prices, account)
  })
}

export function gradeBadgeClass(score: number, sufficient: boolean): string {
  if (!sufficient) return 'bg-gray-100 text-gray-600'
  if (score >= 70) return 'bg-green-100 text-green-700'
  if (score >= 40) return 'bg-yellow-100 text-yellow-700'
  return 'bg-red-100 text-red-700'
}
