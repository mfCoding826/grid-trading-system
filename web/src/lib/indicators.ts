import Decimal from 'decimal.js'
import type { PriceBar, TrendMode } from '@/types'

export function ma(prices: PriceBar[], n: number): number {
  if (prices.length < n) return 0
  const slice = prices.slice(-n)
  const sum = slice.reduce((acc, b) => acc.plus(b.close), new Decimal(0))
  return sum.div(n).toNumber()
}

export function hv20(prices: PriceBar[]): number {
  if (prices.length < 21) return 0
  const closes = prices.slice(-21).map((b) => b.close)
  const logReturns: number[] = []
  for (let i = 1; i < closes.length; i++) {
    logReturns.push(Math.log(closes[i] / closes[i - 1]))
  }
  const mean = logReturns.reduce((a, b) => a + b, 0) / logReturns.length
  const variance = logReturns.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (logReturns.length - 1)
  const dailyStd = Math.sqrt(variance)
  return dailyStd * Math.sqrt(252)
}

export function classifyTrendMode(prices: PriceBar[]): TrendMode {
  if (prices.length < 70) return 'oscillation'
  const ma20 = ma(prices, 20)
  const ma60 = ma(prices, 60)
  const current = prices[prices.length - 1].close
  const tenDaysAgo = prices[prices.length - 11]?.close ?? current
  const tenDayReturn = (current - tenDaysAgo) / tenDaysAgo

  if (ma20 > ma60 && current > ma20 && tenDayReturn > 0.03) return 'uptrend'
  if (ma20 < ma60 && current < ma20 && tenDayReturn < -0.03) return 'downtrend'
  return 'oscillation'
}
