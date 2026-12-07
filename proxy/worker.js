// Overhang API proxy (Cloudflare Worker). Holds the CoinGecko key as a secret (env.CG_KEY) so it never ships in the APK.
// Only forwards the onchain Solana paths the app uses, and caches responses briefly to save rate limit.
// Deploy: paste into a Worker, add secret CG_KEY. The app calls https://<worker>/onchain/...

const UPSTREAM = 'https://pro-api.coingecko.com/api/v3'
const MINT = '[1-9A-HJ-NP-Za-km-z]{32,44}' // base58 address
// path pattern -> cache seconds
const ROUTES = [
  [new RegExp(`^/onchain/simple/networks/solana/token_price/${MINT}(,${MINT})*$`), 30],
  [new RegExp(`^/onchain/networks/solana/tokens/${MINT}/top_holders$`), 300],
  [new RegExp(`^/onchain/networks/solana/tokens/${MINT}/trades$`), 30],
  [new RegExp(`^/onchain/networks/solana/tokens/${MINT}/(info|pools)$`), 600],
  [new RegExp(`^/onchain/networks/solana/tokens/${MINT}/ohlcv/minute$`), 20], // the chart promises 20s updates
  [new RegExp(`^/onchain/networks/solana/tokens/${MINT}/ohlcv/(hour|day)$`), 120],
  [/^\/onchain\/networks\/solana\/trending_pools$/, 300],
  [new RegExp(`^/onchain/networks/solana/tokens/multi/${MINT}(,${MINT})*$`), 60],
]

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    const route = ROUTES.find(([re]) => re.test(url.pathname))
    if (request.method !== 'GET' || !route) return new Response('not found', { status: 404 })

    const cache = typeof caches !== 'undefined' ? caches.default : null
    const cacheKey = new Request(url.toString())
    const hit = cache && (await cache.match(cacheKey))
    if (hit) return hit

    const upstream = await fetch(UPSTREAM + url.pathname + url.search, {
      headers: { accept: 'application/json', 'x-cg-pro-api-key': env.CG_KEY },
    })
    const res = new Response(upstream.body, {
      status: upstream.status,
      headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${route[1]}` },
    })
    if (cache && upstream.ok) ctx.waitUntil(cache.put(cacheKey, res.clone()))
    return res
  },
}
