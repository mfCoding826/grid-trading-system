import Decimal from 'decimal.js'
import { pressureTest } from './gridMath'
import { evaluateStopLoss } from './risk'
import type { GridPlan, GridLevel } from '@/types'

export interface EmergencyAssessment {
  planId: string
  planName: string
  currentPrice: number
  deployedCapital: number
  deployedPct: number
  drawdownPct: number
  evaluation: ReturnType<typeof evaluateStopLoss>
}

export function assessPlanEmergency(
  plan: GridPlan,
  levels: GridLevel[],
  currentPrice: number,
  deployableCapital: number
): EmergencyAssessment {
  const test = pressureTest(levels, currentPrice)
  const deployedCapital = test.deployedCapital

  const deployedPct =
    deployableCapital > 0
      ? new Decimal(deployedCapital).div(deployableCapital).toNumber()
      : 0

  const drawdownPct = new Decimal(test.paperLossPct).abs().toNumber()

  const evaluation = evaluateStopLoss({ deployedPct, drawdownPct })

  return {
    planId: plan.id,
    planName: plan.name,
    currentPrice,
    deployedCapital,
    deployedPct,
    drawdownPct,
    evaluation,
  }
}
