// Run: node --test src/features/overhang/data-access/overhang-core.test.ts
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  chartPrice,
  computeWalls,
  costBasis,
  plural,
  priceText,
  decodeWalletBytes,
  groupTradeMarks,
  livePnl,
  groupWeekly,
  holderMoves,
  isAddress,
  mergeTail,
  pricePrecision,
  wallBreakEven,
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

test('isAddress only lets real Solana addresses through', () => {
  assert.equal(isAddress('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'), true)
  assert.equal(isAddress('So11111111111111111111111111111111111111112'), true)
  assert.equal(isAddress('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263&outputMint=x'), false) // smuggled query
  assert.equal(isAddress('0OIl' + 'a'.repeat(40)), false) // not base58
  assert.equal(isAddress('short'), false)
  assert.equal(isAddress(['DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263']), false) // repeated ?mint= param
  assert.equal(isAddress(undefined), false)
})

test('groupWeekly merges days into Monday-to-Sunday weeks', () => {
  const utc = (d: number) => Date.UTC(2026, 11, d) / 1000 // December 2026; the 7th and 14th are Mondays
  const day = (d: number) => ({ t: utc(d), o: d, h: d + 0.5, l: d - 0.5, c: d + 0.25, v: 10 })
  const days = Array.from({ length: 11 }, (_, i) => day(5 + i)) // Sat 5 Dec .. Tue 15 Dec, oldest first
  assert.deepEqual(groupWeekly(days), [
    { t: Date.UTC(2026, 10, 30) / 1000, o: 5, h: 6.5, l: 4.5, c: 6.25, v: 20 }, // week of Mon 30 Nov: Sat + Sun only
    { t: utc(7), o: 7, h: 13.5, l: 6.5, c: 13.25, v: 70 }, // full week
    { t: utc(14), o: 14, h: 15.5, l: 13.5, c: 15.25, v: 20 }, // this week, still running
  ])
  assert.deepEqual(groupWeekly([]), [])
})

test('chart prices keep about 4 significant digits and count tiny zeros like CoinGecko', () => {
  const show = (p: number) => chartPrice(p, pricePrecision(p))
  assert.equal(show(0.000001908), '0.0₅1908')
  assert.equal(show(0.000151), '0.0₃1510')
  assert.equal(show(0.0456), '0.04560')
  assert.equal(show(1.234), '1.234')
  assert.equal(show(152.3), '152.30')
  assert.equal(show(98765.4), '98765.40')
  assert.equal(show(1.5e-13), '0.0₁₂1500')
  assert.equal(chartPrice(0, 4), '0')
  assert.equal(pricePrecision(NaN), 2)
})

test('costBasis lists where real holders bought, split at the current price', () => {
  const holders = [
    h(1, 2.0, 5), // bought above today's 1.0: underwater
    h(2, 0.5, 3), // in profit
    h(3, 1.0, 2), // exactly at the price counts as in profit (nothing to win back)
    h(4, null, 9), // no buy price: left out
    h(5, 3.0, 4, null, 50_000), // a bot: left out
  ]
  assert.deepEqual(costBasis(holders, 1.0), [
    { p: 2.0, pct: 5, under: true },
    { p: 0.5, pct: 3, under: false },
    { p: 1.0, pct: 2, under: false },
  ])
})

test('wallBreakEven is the supply-weighted break-even of the holders in that wall', () => {
  const holders = [h(1, 1.1, 6), h(2, 1.2, 2), h(3, 1.4, 5), h(4, 0.5, 9)] // price 1.0: +10%, +20%, +40%, in profit
  const walls = computeWalls(holders, 1.0)
  const zero = walls.bands.find((b) => b.fromPct === 0)!
  assert.equal(wallBreakEven(holders, 1.0, zero).toFixed(3), '1.125') // (1.1*6 + 1.2*2) / 8
  const quarter = walls.bands.find((b) => b.fromPct === 25)!
  assert.equal(wallBreakEven(holders, 1.0, quarter).toFixed(3), '1.400')
  // A band nobody is in (stale data) falls back to its lower edge.
  assert.equal(wallBreakEven(holders, 1.0, { ...quarter, fromPct: 50 }), 1.5)
})

test('groupTradeMarks makes one marker per candle and direction', () => {
  const m = (t: number, p: number, usd: number, sell: boolean, rank: number) => ({ t, p, usd, sell, rank })
  const groups = groupTradeMarks([
    m(60, 1.0, 100, true, 5),
    m(60, 2.0, 300, true, 9), // biggest seller in this candle
    m(60, 1.5, 50, false, 2), // a buy in the same candle stays separate
    m(120, 3.0, 10, true, 4),
  ])
  assert.deepEqual(groups, [
    { t: 60, p: 1.75, usd: 400, sell: true, rank: 9, count: 2 }, // (1*100 + 2*300) / 400
    { t: 60, p: 1.5, usd: 50, sell: false, rank: 2, count: 1 },
    { t: 120, p: 3.0, usd: 10, sell: true, rank: 4, count: 1 },
  ])
  assert.deepEqual(groupTradeMarks([]), [])
})

test('mergeTail replaces the overlap with the fresh candles', () => {
  const c = (t: number, close: number) => ({ t, o: 1, h: 2, l: 0.5, c: close, v: 1 })
  const full = [c(60, 1), c(120, 1), c(180, 1)]
  // The last candle was still running when the history loaded; the tail has its final close plus a new one.
  assert.deepEqual(mergeTail(full, [c(180, 2), c(240, 3)]), [c(60, 1), c(120, 1), c(180, 2), c(240, 3)])
  assert.equal(mergeTail(full, []), full)
})

test('decodeWalletBytes undoes wallet-ui turning base64 text into bytes', () => {
  const signature = Uint8Array.from({ length: 64 }, (_, i) => (i * 37 + 11) % 256)
  const message = new TextEncoder().encode(
    'overhang wants you to sign in with your Solana account:\nAbc\n\nNonce: 1f2e',
  )
  // What the wallet returns over MWA, then what wallet-ui hands the app.
  const fromWalletUi = (bytes: Uint8Array) => new TextEncoder().encode(Buffer.from(bytes).toString('base64'))
  assert.deepEqual(decodeWalletBytes(fromWalletUi(signature)), Array.from(signature))
  assert.deepEqual(decodeWalletBytes(fromWalletUi(message)), Array.from(message))
  // Already real bytes (a fixed wallet-ui): left alone.
  assert.deepEqual(decodeWalletBytes(message), Array.from(message))
})

test('plural and priceText read well', () => {
  assert.equal(plural(1, 'holder'), '1 holder')
  assert.equal(plural(0, 'holder'), '0 holders')
  assert.equal(plural(7, 'holder'), '7 holders')
  assert.equal(priceText(12.345), '12.35')
  assert.equal(priceText(0.5), '0.5000')
  assert.equal(priceText(0.0000708), '0.0000708')
  assert.equal(priceText(1.234e-7), '0.000000123') // not "1.23e-7"
  assert.equal(priceText(9.99e-9), '0.00000000999')
  assert.equal(priceText(0), '0')
})

test('livePnl follows the live price, not the stale PnL field', () => {
  // bought at 0.000465, CoinGecko still says -30%, price has moved to 0.000352: -24%, which matches "rises 32%"
  assert.equal(Math.round(livePnl(h(7, 0.000465, 1.4, -30), 0.000352)!), -24)
  assert.equal(livePnl(h(8, null, 1, 12), 1), 12) // no buy price: fall back to the field
  assert.equal(livePnl(h(9, null, 1), 1), null)
})
