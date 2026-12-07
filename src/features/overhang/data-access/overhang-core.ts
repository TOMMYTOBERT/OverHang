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
