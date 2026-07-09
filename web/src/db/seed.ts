import { db } from './db'
import type { Etf } from '@/types'

const defaultEtfs: Omit<Etf, 'id'>[] = [
  { code: '510300', name: '沪深300ETF', category: '宽基', priceRange: { low: 3.6, high: 4.2 } },
  { code: '510500', name: '中证500ETF', category: '宽基', priceRange: { low: 5.5, high: 6.8 } },
  { code: '512880', name: '证券ETF', category: '行业', priceRange: { low: 0.8, high: 1.2 } },
  { code: '159915', name: '创业板ETF', category: '宽基', priceRange: { low: 1.7, high: 2.3 } },
  { code: '510050', name: '上证50ETF', category: '宽基', priceRange: { low: 2.6, high: 3.1 } },
  { code: '512100', name: '中证1000ETF', category: '宽基', priceRange: { low: 1.9, high: 2.6 } },
  { code: '162411', name: '华宝油气', category: '商品', priceRange: { low: 0.4, high: 0.8 } },
]

export async function seedEtfs(): Promise<void> {
  const count = await db.etfs.count()
  if (count > 0) return
  await db.etfs.bulkAdd(defaultEtfs.map((e) => ({ ...e, id: crypto.randomUUID() })))
}
