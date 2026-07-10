import Decimal from 'decimal.js'
import type { Trade } from '@/types'

export function calcWeeklyTradeStats(trades: Trade[], weekEnding: string) {
  const end = new Date(weekEnding)
  const start = new Date(end)
  start.setDate(start.getDate() - 6)

  const startStr = start.toISOString().slice(0, 10)
  const endStr = end.toISOString().slice(0, 10)

  let buyCount = 0
  let sellCount = 0
  let netProfit = new Decimal(0)

  for (const trade of trades) {
    if (trade.date < startStr || trade.date > endStr) continue
    if (trade.side === 'buy') {
      buyCount++
      netProfit = netProfit.minus(trade.amount)
    } else if (trade.side === 'sell') {
      sellCount++
      netProfit = netProfit.plus(trade.amount)
    }
  }

  return { buyCount, sellCount, netProfit: netProfit.toNumber() }
}
