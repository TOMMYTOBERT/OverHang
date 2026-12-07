// Run: node --test src/features/overhang/data-access/alerts-core.test.ts
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { checkWatch, type Watch } from './alerts-core.ts'
import type { Holder, Trade } from './overhang-core.ts'

const holder = (rank: number, pct: string, pnl: string | null): Holder => ({
  rank,
  address: `W${rank}`,
  percentage: pct,
  value: '0',
  average_buy_price_usd: '1',
  unrealized_pnl_percentage: pnl,
  total_buy_count: 1,
  total_sell_count: 1,
})
const trade = (from: string, kind: 'buy' | 'sell', usd: string, at: string): Trade => ({
  tx_from_address: from,
  kind,
  volume_in_usd: usd,
  block_timestamp: at,
  tx_hash: at,
})
const holders = [holder(4, '6.2', '480'), holder(9, '1.1', null)]
const w: Watch = { mint: 'M', symbol: 'HKR', targetPrice: 2, lastTradeAt: '2026-12-07T10:00:00Z' }

test('take-profit fires once, then clears', () => {
  const below = checkWatch(w, 1.9, holders, [])
  assert.equal(below.alerts.length, 0)
  const hit = checkWatch(w, 2.1, holders, [])
  assert.equal(hit.alerts[0].title, 'HKR hit your take-profit')
  assert.equal(hit.next.targetPrice, undefined)
})

test('top holder sells since last check are grouped per holder; old, small, buys and strangers ignored', () => {
  const trades = [
    trade('W4', 'sell', '700', '2026-12-07T10:05:00Z'),
    trade('W4', 'sell', '500', '2026-12-07T10:06:00Z'),
    trade('W4', 'sell', '900', '2026-12-07T09:59:00Z'), // before last check
    trade('W9', 'sell', '20', '2026-12-07T10:07:00Z'), // dust
    trade('W9', 'buy', '5000', '2026-12-07T10:08:00Z'), // buy
    trade('X', 'sell', '9000', '2026-12-07T10:09:00Z'), // not a top holder
  ]
  const r = checkWatch({ ...w, targetPrice: undefined }, 1, holders, trades)
  assert.deepEqual(
    r.alerts.map((a) => [a.title, a.body]),
    [['HKR: top holder #4 is selling', 'Sold $1200. They hold 6.2% of supply, +480% on their position.']],
  )
  assert.equal(r.next.lastTradeAt, '2026-12-07T10:09:00.000Z')
  assert.equal(r.next.lastAlert, '#4 sold $1.2k')
  // same data again: nothing new
  assert.equal(checkWatch(r.next, 1, holders, trades).alerts.length, 0)
})

test('wall-break fires when price rises through enough holders break-even, once', () => {
  const wall = [
    { ...holder(2, '3.0', '-20'), average_buy_price_usd: '1.2' },
    { ...holder(3, '2.5', '-15'), average_buy_price_usd: '1.25' },
    { ...holder(5, '4.0', '-60'), average_buy_price_usd: '3' }, // further up, not crossed
  ]
  const base: Watch = { mint: 'M', symbol: 'HKR' }
  assert.equal(checkWatch(base, 1.1, wall, []).alerts.length, 0) // first check only records price
  const r = checkWatch({ ...base, lastPrice: 1.1 }, 1.3, wall, [])
  assert.deepEqual(
    r.alerts.map((a) => a.short),
    ['Wall broken · 5.5% supply'],
  )
  assert.equal(r.next.lastPrice, 1.3)
  assert.equal(checkWatch(r.next, 1.3, wall, []).alerts.length, 0)
  // one wallet alone is not a wall
  assert.equal(checkWatch({ ...base, lastPrice: 1.1 }, 1.22, wall, []).alerts.length, 0)
})
