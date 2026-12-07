// Pure alert logic: what to notify about, given a watched token's state and fresh data. Runs under plain Node for tests.
import { crossedWall, holderMoves, type Holder, type Trade } from './overhang-core.ts'

export interface Watch {
  mint: string
  symbol: string
  targetPrice?: number // take-profit alert; cleared after it fires
  lastTradeAt?: string // newest trade already checked, so a sale is only reported once
  lastAlert?: string // short text for the home-screen widget
  lastAlertAt?: string
  lastPrice?: number // price at the previous check, to spot a wall being broken
}

export interface Alert {
  mint: string
  title: string
  body: string
  short: string // fits one widget row
}

// Ignore dust: a top holder selling $20 is noise, not news.
export const MIN_SELL_USD = 100

export function checkWatch(
  w: Watch,
  price: number,
  holders: Holder[],
  trades: Trade[],
): { alerts: Alert[]; next: Watch } {
  const alerts: Alert[] = []
  const next: Watch = { ...w }

  if (w.targetPrice && price >= w.targetPrice) {
    alerts.push({
      mint: w.mint,
      title: `${w.symbol} hit your take-profit`,
      body: `Price is $${price.toPrecision(3)}, your target was $${w.targetPrice.toPrecision(3)}. Tap to sell.`,
      short: `TP $${w.targetPrice.toPrecision(3)} hit`,
    })
    next.targetPrice = undefined
  }

  if (w.lastPrice && price > w.lastPrice) {
    const wall = crossedWall(holders, w.lastPrice, price)
    if (wall.isWall) {
      alerts.push({
        mint: w.mint,
        title: `${w.symbol} broke through a wall`,
        body: `${wall.wallets} top holders (${wall.supplyPct.toFixed(1)}% of supply) are back at break-even. Expect them to sell.`,
        short: `Wall broken · ${wall.supplyPct.toFixed(1)}% supply`,
      })
    }
  }
  next.lastPrice = price

  const since = w.lastTradeAt ? Date.parse(w.lastTradeAt) : -Infinity
  const sells = holderMoves(holders, trades).filter(
    (m) => m.kind === 'sell' && Date.parse(m.block_timestamp) > since && Number(m.volume_in_usd) >= MIN_SELL_USD,
  )
  // One alert per holder, summing their sells since the last check.
  const byHolder = new Map<string, { holder: Holder; usd: number }>()
  for (const s of sells) {
    const e = byHolder.get(s.holder.address) ?? { holder: s.holder, usd: 0 }
    e.usd += Number(s.volume_in_usd)
    byHolder.set(s.holder.address, e)
  }
  for (const { holder, usd } of byHolder.values()) {
    const pnl = holder.unrealized_pnl_percentage ? Number(holder.unrealized_pnl_percentage) : null
    alerts.push({
      mint: w.mint,
      title: `${w.symbol}: top holder #${holder.rank} is selling`,
      body: `Sold $${usd.toFixed(0)}. They hold ${Number(holder.percentage).toFixed(1)}% of supply${
        pnl === null ? '' : `, ${pnl >= 0 ? '+' : ''}${pnl.toFixed(0)}% on their position`
      }.`,
      short: `#${holder.rank} sold $${usd >= 1000 ? `${(usd / 1000).toFixed(1)}k` : usd.toFixed(0)}`,
    })
  }

  if (alerts.length > 0) {
    next.lastAlert = alerts[alerts.length - 1].short
    next.lastAlertAt = new Date().toISOString()
  }

  const newest = trades.reduce((t, x) => Math.max(t, Date.parse(x.block_timestamp)), since)
  if (Number.isFinite(newest)) next.lastTradeAt = new Date(newest).toISOString()
  return { alerts, next }
}
