// Run: node --test src/features/overhang/data-access/overhang-core.test.ts
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  computeWalls,
  holderMoves,
  profitTakers,
  takeProfitTargets,
  verdict,
  type Holder,
  type Trade,
} from './overhang-core.ts'

const h = (rank: number, buy: number | null, pct: number, pnlPct: number | null = null, txs = 10): Holder => ({
  rank,
  address: `W${rank}`,
  percentage: String(pct),
  value: String(pct * 100),
  average_buy_price_usd: buy === null ? null : String(buy),
  unrealized_pnl_percentage: pnlPct === null ? null : String(pnlPct),
  total_buy_count: txs,
  total_sell_count: 0,
})

// price 1.0: two wallets break even at +30%/+40% (a wall), one lone wallet at +110%, one bot, one in profit, one unknown
const holders = [
  h(1, 1.3, 2.5),
  h(2, 1.4, 1.5),
  h(3, 2.1, 6),
  h(4, 1.35, 9, null, 50_000), // bot: ignored
  h(5, 0.2, 4, 400), // deep in profit
  h(6, null, 10), // no buy price
]

test('walls group underwater holders into 25% bands and flag real walls', () => {
  const w = computeWalls(holders, 1)
  assert.equal(w.pricedHolders, 4) // excludes bot and unknown
  assert.deepEqual(
    w.bands.map((b) => [b.fromPct, b.wallets, b.supplyPct, b.isWall]),
    [
      [25, 2, 4, true], // 2 wallets, 4% supply
      [100, 1, 6, false], // one wallet is not a wall, however big
    ],
  )
  assert.equal(w.enoughData, false) // fewer than 10 priced holders
})

test('take-profit lands just below the wall', () => {
  const [t] = takeProfitTargets(computeWalls(holders, 1))
  assert.ok(Math.abs(t.price - 1.22) < 1e-9)
})

test('a wall right at the price is pressure, not a take-profit target', () => {
  const close = [h(1, 1.05, 3), h(2, 1.1, 3)] // both break even within +25%
  const w = computeWalls(close, 1)
  assert.equal(w.bands[0].isWall, true)
  assert.deepEqual(takeProfitTargets(w), [])
})

test('profit-takers and holder moves', () => {
  assert.deepEqual(profitTakers(holders), { wallets: 1, supplyPct: 4 })
  const trades: Trade[] = [
    {
      tx_from_address: 'W3',
      kind: 'sell',
      volume_in_usd: '500',
      block_timestamp: '2026-12-07T01:00:00Z',
      tx_hash: 'a',
    },
    {
      tx_from_address: 'stranger',
      kind: 'buy',
      volume_in_usd: '9',
      block_timestamp: '2026-12-07T02:00:00Z',
      tx_hash: 'b',
    },
    { tx_from_address: 'W1', kind: 'buy', volume_in_usd: '50', block_timestamp: '2026-12-07T03:00:00Z', tx_hash: 'c' },
  ]
  assert.deepEqual(
    holderMoves(holders, trades).map((m) => [m.holder.rank, m.kind]),
    [
      [1, 'buy'],
      [3, 'sell'],
    ],
  )
})

test('verdict counts supply breaking even within +50% only', () => {
  const band = (fromPct: number, supplyPct: number) => ({
    fromPct,
    toPct: fromPct + 25,
    wallets: 2,
    supplyPct,
    usd: 0,
    isWall: true,
  })
  const w = (bands: ReturnType<typeof band>[]) => ({
    price: 1,
    bands,
    pricedHolders: 30,
    totalHolders: 40,
    underwaterSupplyPct: 0,
    enoughData: true,
  })
  assert.deepEqual(verdict(w([band(0, 6), band(25, 5), band(75, 30)])), { level: 'heavy', supplyPct: 11, meter: 0.55 })
  assert.equal(verdict(w([band(25, 4)])).level, 'some')
  assert.equal(verdict(w([band(50, 40)])).level, 'clear')
})
