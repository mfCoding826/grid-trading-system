import Decimal from 'decimal.js'

export function cashCoverage(cash: number, remainingRequired: number): number {
  if (remainingRequired <= 0) return Infinity
  return new Decimal(cash).div(remainingRequired).toNumber()
}

export function basePositionRatio(positionValue: number, totalAssets: number): number {
  if (totalAssets <= 0) return 0
  return new Decimal(positionValue).div(totalAssets).toNumber()
}

export function evaluateStopLoss({ deployedPct, drawdownPct }: { deployedPct: number; drawdownPct: number }) {
  if (deployedPct > 0.8 && drawdownPct > 0.25) {
    return { level: 3, action: 'stop grid, convert to long-term hold', severity: 'red' as const }
  }
  if (deployedPct > 0.6 && drawdownPct > 0.15) {
    return { level: 2, action: 'halve grid amount and widen spacing', severity: 'orange' as const }
  }
  if (drawdownPct > 0.15) {
    return { level: 1, action: 'pause new buys, keep sells', severity: 'yellow' as const }
  }
  return { level: 0, action: 'normal', severity: 'green' as const }
}

export function dynamicSpacing(hv20Daily: number): number {
  const raw = hv20Daily * 3
  return Math.max(0.03, Math.min(0.1, Number(raw.toFixed(4))))
}
