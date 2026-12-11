import { getBase64Encoder } from '@solana/kit'

// Pure Overhang logic: turns CoinGecko top_holders (with PnL) + trades into walls, profit-takers and holder moves.
// No React / RN imports so it runs under plain Node for tests.

export interface Holder {
  rank: number
  address: string
  label?: string | null
  amount?: string
  percentage: string // % of supply
  value: string // USD value of the position now
  average_buy_price_usd: string | null
  unrealized_pnl_percentage: string | null
  unrealized_pnl_usd?: string | null
  realized_pnl_usd?: string | null
  total_buy_count: number | null
  total_sell_count: number | null
}

export interface Trade {
  tx_from_address: string
  kind: 'buy' | 'sell'
  volume_in_usd: string
  block_timestamp: string
  tx_hash: string
  to_token_address?: string
  price_from_in_usd?: string
  price_to_in_usd?: string
}

// A Solana address (base58, 32-44 characters). Guards anything that comes from outside the app, like a link.
export const isAddress = (s: unknown): s is string => typeof s === 'string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)

// USD price of `mint` in this trade (the trade's own fill, not the pool's current price).
export const tradePrice = (t: Trade, mint: string) =>
  Number(t.to_token_address === mint ? t.price_to_in_usd : t.price_from_in_usd)

export interface Band {
  fromPct: number // break-even this far above current price (lower edge, e.g. 25 = +25%)
  toPct: number
  wallets: number
  supplyPct: number
  usd: number
  isWall: boolean
}

export interface Walls {
  price: number
  bands: Band[]
  pricedHolders: number // holders with a known buy price
  totalHolders: number
  underwaterSupplyPct: number
  enoughData: boolean
}

export const BAND_STEP = 25 // % per band
export const MAX_BAND = 300 // anything above is lumped into the last band
const BOT_TX_COUNT = 20_000 // market makers / bots: their break-even means nothing
// A band only counts as a wall if enough supply and more than one wallet sit there.
const WALL_MIN_SUPPLY_PCT = 3
const WALL_MIN_WALLETS = 2
const MIN_PRICED_HOLDERS = 10

const isPerson = (h: Holder) => (h.total_buy_count ?? 0) + (h.total_sell_count ?? 0) < BOT_TX_COUNT
const buyPrice = (h: Holder) => (h.average_buy_price_usd ? Number(h.average_buy_price_usd) : NaN)

export function computeWalls(holders: Holder[], price: number): Walls {
  const priced = holders.filter((h) => buyPrice(h) > 0 && isPerson(h))
  const under = priced.filter((h) => buyPrice(h) > price)
  const byBand = new Map<number, Band>()
  for (const h of under) {
    const up = (buyPrice(h) / price - 1) * 100
    const from = Math.min(Math.floor(up / BAND_STEP) * BAND_STEP, MAX_BAND)
    const b = byBand.get(from) ?? {
      fromPct: from,
      toPct: from + BAND_STEP,
      wallets: 0,
      supplyPct: 0,
      usd: 0,
      isWall: false,
    }
    b.wallets++
    b.supplyPct += Number(h.percentage)
    b.usd += Number(h.value)
    byBand.set(from, b)
  }
  const bands = [...byBand.values()].sort((a, b) => a.fromPct - b.fromPct)
  for (const b of bands) b.isWall = b.supplyPct >= WALL_MIN_SUPPLY_PCT && b.wallets >= WALL_MIN_WALLETS
  return {
    price,
    bands,
    pricedHolders: priced.length,
    totalHolders: holders.length,
    underwaterSupplyPct: bands.reduce((s, b) => s + b.supplyPct, 0),
    enoughData: priced.length >= MIN_PRICED_HOLDERS,
  }
}

// A wall's break-even price weighted by supply: where the bulk of its selling waits. Falls back to the band's lower
// edge if no holder matches (data changed between the two calls).
export function wallBreakEven(holders: Holder[], price: number, band: Band) {
  const inBand = holders.filter((h) => {
    const b = buyPrice(h)
    if (!(b > price) || !isPerson(h)) return false
    return Math.min(Math.floor(((b / price - 1) * 100) / BAND_STEP) * BAND_STEP, MAX_BAND) === band.fromPct
  })
  const pct = inBand.reduce((s, h) => s + Number(h.percentage), 0)
  if (!(pct > 0)) return price * (1 + band.fromPct / 100)
  return inBand.reduce((s, h) => s + buyPrice(h) * Number(h.percentage), 0) / pct
}

// Where each top holder bought, for the chart's cost-basis bars: above the price they're underwater (likely to sell at
// break-even), at or below it they're in profit. Bots and holders without a buy price are left out, as for walls.
export function costBasis(holders: Holder[], price: number) {
  return holders
    .filter((h) => buyPrice(h) > 0 && isPerson(h))
    .map((h) => ({ p: buyPrice(h), pct: Number(h.percentage), under: buyPrice(h) > price }))
}

// A holder's gain or loss in % at the live price, from their average buy price, so it always agrees with the
// break-even text. CoinGecko's own PnL field lags the price; it is only the fallback when the buy price is unknown.
export function livePnl(h: Holder, price: number) {
  if (buyPrice(h) > 0 && price > 0) return (price / buyPrice(h) - 1) * 100
  return h.unrealized_pnl_percentage == null ? null : Number(h.unrealized_pnl_percentage)
}

// Holders sitting on a big gain: the supply most likely to be sold into any rally.
export function profitTakers(holders: Holder[], minGainPct = 300) {
  const deep = holders.filter((h) => isPerson(h) && Number(h.unrealized_pnl_percentage ?? -Infinity) >= minGainPct)
  return { wallets: deep.length, supplyPct: deep.reduce((s, h) => s + Number(h.percentage), 0) }
}

export interface HolderMove extends Trade {
  holder: Holder
}

// Trades made by one of the top holders, newest first.
export function holderMoves(holders: Holder[], trades: Trade[]): HolderMove[] {
  const byAddress = new Map(holders.map((h) => [h.address, h]))
  return trades
    .filter((t) => byAddress.has(t.tx_from_address))
    .map((t) => ({ ...t, holder: byAddress.get(t.tx_from_address)! }))
    .sort((a, b) => Date.parse(b.block_timestamp) - Date.parse(a.block_timestamp))
}

// Suggested take-profit prices: just below the lower edge of each wall, so you sell before the crowd does.
// A wall starting at +0% is selling pressure right now, not a target, so targets start from the next band.
export function takeProfitTargets(walls: Walls, maxTargets = 3, marginPct = 3) {
  return walls.bands
    .filter((b) => b.isWall && b.fromPct >= BAND_STEP)
    .slice(0, maxTargets)
    .map((b) => ({ wall: b, price: walls.price * (1 + (b.fromPct - marginPct) / 100) }))
}

// Holders whose break-even lies between two prices: when price rises from `from` to `to`, they just got their money back.
// Same thresholds as a wall, so an alert only fires for a crowd big enough to matter.
export function crossedWall(holders: Holder[], from: number, to: number) {
  const crossed = holders.filter((h) => isPerson(h) && buyPrice(h) > from && buyPrice(h) <= to)
  const supplyPct = crossed.reduce((s, h) => s + Number(h.percentage), 0)
  return {
    wallets: crossed.length,
    supplyPct,
    usd: crossed.reduce((s, h) => s + Number(h.value), 0), // their positions' value at today's price
    isWall: supplyPct >= WALL_MIN_SUPPLY_PCT && crossed.length >= WALL_MIN_WALLETS,
  }
}

export const VERDICT_RANGE_PCT = 50 // "overhead" = supply that breaks even within +50% of here

// One-line read of the walls: how much top-holder supply waits to break even just above the price.
export function verdict(walls: Walls) {
  const supplyPct = walls.bands.filter((b) => b.fromPct < VERDICT_RANGE_PCT).reduce((s, b) => s + b.supplyPct, 0)
  const level = supplyPct >= 10 ? 'heavy' : supplyPct >= 4 ? 'some' : 'clear'
  return { level, supplyPct, meter: Math.min(supplyPct / 20, 1) } as const
}

// One chart candle: unix seconds, open/high/low/close in USD, volume in USD.
export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number }

const WEEK = 7 * 86_400
const MONDAY = 4 * 86_400 // 1970-01-05, the first Monday after the Unix epoch

// Merges daily candles (oldest first) into calendar weeks starting Monday 00:00 UTC, like trading charts do.
export function groupWeekly(days: Candle[]): Candle[] {
  const out: Candle[] = []
  for (const d of days) {
    const t = Math.floor((d.t - MONDAY) / WEEK) * WEEK + MONDAY
    const w = out[out.length - 1]
    if (w && w.t === t) {
      w.h = Math.max(w.h, d.h)
      w.l = Math.min(w.l, d.l)
      w.c = d.c
      w.v += d.v
    } else out.push({ ...d, t })
  }
  return out
}

// Decimals that show a price with about 4 significant digits (at least 2): 0.000001908 needs 9, 1.234 needs 3.
export function pricePrecision(p: number) {
  if (!(p > 0)) return 2
  return Math.min(Math.max(3 - Math.floor(Math.log10(p)), 2), 18)
}

const SUB = '₀₁₂₃₄₅₆₇₈₉'

// A chart price with `precision` decimals. Tiny prices count their zeros like CoinGecko: 0.0₅1908 = 0.000001908.
// The chart page has a copy of this (fmt in chart-html.ts), so the readout and the axis always agree.
export function chartPrice(p: number, precision: number) {
  if (!(p > 0)) return '0'
  const s = p.toFixed(precision)
  const m = /^0\.(000+)(\d+)$/.exec(s)
  if (!m) return s
  return `0.0${[...String(m[1].length)].map((d) => SUB[Number(d)]).join('')}${m[2]}`
}

export interface TradeMark {
  t: number // candle the trade falls in
  p: number // fill price
  usd: number
  sell: boolean
  rank: number // holder rank
}

// One chart marker per candle and direction: at the dollar-weighted average fill price, named after the biggest
// trader in it, with how many trades it stands for. Expects marks sorted by candle.
export function groupTradeMarks(marks: TradeMark[]) {
  const groups: (TradeMark & { count: number; top: number })[] = []
  for (const m of marks) {
    const g = groups.find((x) => x.t === m.t && x.sell === m.sell)
    if (!g) {
      groups.push({ ...m, count: 1, top: m.usd })
      continue
    }
    g.p = (g.p * g.usd + m.p * m.usd) / (g.usd + m.usd || 1)
    g.usd += m.usd
    g.count++
    if (m.usd > g.top) {
      g.top = m.usd
      g.rank = m.rank
    }
  }
  return groups.map(({ top: _top, ...g }) => g)
}

// The full history plus a freshly fetched tail (the last few candles): the tail replaces whatever it overlaps.
export function mergeTail(full: Candle[], tail: Candle[]): Candle[] {
  if (tail.length === 0) return full
  return [...full.filter((c) => c.t < tail[0].t), ...tail]
}

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/

// Mobile Wallet Adapter sends a sign-in's signature and signed message as base64 text, and wallet-ui's
// convertSignInResult turns that text into bytes without decoding it (@wallet-ui/core stringToUint8Array is a plain
// TextEncoder). This decodes it; real bytes from a fixed wallet-ui are not base64 text and pass through untouched.
export function decodeWalletBytes(bytes: Uint8Array): number[] {
  const text = String.fromCharCode(...bytes)
  return BASE64.test(text) ? Array.from(getBase64Encoder().encode(text)) : Array.from(bytes)
}

// "1 holder", "3 holders".
export function plural(n: number, word: string): string {
  return `${n} ${n === 1 ? word : `${word}s`}`
}

// A dollar price without the "$": 2 decimals from $1, 4 below that, 3 significant digits below a cent. Never the
// "1.23e-7" that toPrecision gives for the tiny prices long-tail tokens often have.
export function priceText(p: number): string {
  if (p >= 1) return p.toFixed(2)
  if (p >= 0.01) return p.toFixed(4)
  if (!(p > 0)) return '0'
  const s = p.toPrecision(3)
  return s.includes('e') ? p.toFixed(Math.min(20, 2 - Math.floor(Math.log10(p)))) : s
}
