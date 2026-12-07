// Live check of overhang-core against CoinGecko. Run from overhang/: node scripts/live-check.ts ../.env <mint> [<mint>...]
// The key is read from the env file and never printed.
import fs from 'node:fs'

import { computeWalls, holderMoves, profitTakers, takeProfitTargets } from '../src/features/overhang/data-access/overhang-core.ts'

const key = fs.readFileSync(process.argv[2], 'utf8').match(/^COINGECKO_API_KEY=(.+)$/m)![1].trim()
const P = 'https://pro-api.coingecko.com/api/v3/onchain'
const get = async (u: string) => {
  const r = await fetch(P + u, { headers: { 'x-cg-pro-api-key': key } })
  if (!r.ok) throw new Error(`${r.status} ${u}`)
  return r.json()
}
for (const mint of process.argv.slice(3)) {
  const price = Number(Object.values((await get(`/simple/networks/solana/token_price/${mint}`)).data.attributes.token_prices)[0])
  const holders = (await get(`/networks/solana/tokens/${mint}/top_holders?holders=40&include_pnl_details=true`)).data.attributes.holders
  const trades = (await get(`/networks/solana/tokens/${mint}/trades`)).data.map((d: { attributes: unknown }) => d.attributes)
  const w = computeWalls(holders, price)
  console.log(`\n${mint.slice(0, 6)}… price $${price.toPrecision(3)} | priced ${w.pricedHolders}/${w.totalHolders} | enough data: ${w.enoughData}`)
  for (const b of w.bands) console.log(`  +${b.fromPct}..+${b.toPct}%  ${b.wallets} wallets  ${b.supplyPct.toFixed(1)}%  ${b.isWall ? 'WALL' : ''}`)
  console.log('  take-profits:', takeProfitTargets(w).map((t) => `$${t.price.toPrecision(3)} (before +${t.wall.fromPct}% wall)`).join(', ') || 'none')
  console.log('  profit-takers:', profitTakers(holders))
  console.log('  latest holder moves:', holderMoves(holders, trades).slice(0, 3).map((m) => `#${m.holder.rank} ${m.kind} $${Number(m.volume_in_usd).toFixed(0)}`).join(' | ') || 'none')
}
