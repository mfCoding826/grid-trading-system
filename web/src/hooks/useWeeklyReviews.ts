import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import type { WeeklyReview } from '@/types'

export function useWeeklyReviews(): { reviews: WeeklyReview[] } {
  const reviews = useLiveQuery(
    () => db.weeklyReviews.orderBy('weekEnding').reverse().toArray(),
    [],
    [] as WeeklyReview[]
  )
  return { reviews }
}

export function useWeeklyReview(weekEnding: string): { review: WeeklyReview | undefined } {
  const review = useLiveQuery(
    () => db.weeklyReviews.where('weekEnding').equals(weekEnding).first(),
    [weekEnding],
    undefined
  )
  return { review }
}

export async function saveWeeklyReview(review: WeeklyReview): Promise<void> {
  await db.weeklyReviews.put(review)
}
