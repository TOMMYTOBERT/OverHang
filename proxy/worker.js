// Overhang API proxy (Cloudflare Worker). Holds the CoinGecko key as a secret (env.CG_KEY) so it never ships in the APK.
// Only forwards the onchain Solana paths the app uses, and caches responses briefly to save rate limit.
// Deploy: paste into a Worker, add secret CG_KEY. The app calls https://<worker>/onchain/...

import { handleSeeker } from './seeker.js'

// The Durable Object class must be exported from the main module.
export { SeekerNonces } from './seeker.js'

const UPSTREAM = 'https://pro-api.coingecko.com/api/v3'
const MINT = '[1-9A-HJ-NP-Za-km-z]{32,44}' // base58 address
// path pattern -> cache seconds
const ROUTES = [
  [new RegExp(`^/onchain/simple/networks/solana/token_price/${MINT}(,${MINT}){0,29}$`), 30],
  [new RegExp(`^/onchain/networks/solana/tokens/${MINT}/top_holders$`), 300],
  [new RegExp(`^/onchain/networks/solana/tokens/${MINT}/trades$`), 30],
  [new RegExp(`^/onchain/networks/solana/tokens/${MINT}/(info|pools)$`), 600],
  [new RegExp(`^/onchain/networks/solana/tokens/${MINT}/ohlcv/minute$`), 20], // the chart promises 20s updates
  [new RegExp(`^/onchain/networks/solana/tokens/${MINT}/ohlcv/(hour|day)$`), 120],
  [/^\/onchain\/networks\/solana\/trending_pools$/, 300],
  [new RegExp(`^/onchain/networks/solana/tokens/multi/${MINT}(,${MINT}){0,29}$`), 60], // the app asks 30 at a time
]

// The only query settings the app sends, with the only values it uses. Anything else is dropped, so neither junk
// like ?x=1 nor a made-up value like ?limit=999 can skip the cache and spend the CoinGecko key on a new call.
const PARAMS = {
  holders: ['40'],
  include_pnl_details: ['true'],
  aggregate: ['1', '4', '5', '15'],
  limit: ['3', '24', '1000'],
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    // HTTPS only: send plain-http callers to the same address over https (308 keeps the method and body).
    if (url.protocol === 'http:') {
      url.protocol = 'https:'
      return Response.redirect(url.toString(), 308)
    }

    // Seeker owner check (Sign-in-with-Solana + Seeker Genesis Token): POST routes, same per-visitor limit.
    if (url.pathname.startsWith('/seeker/')) {
      if (env.LIMITER) {
        const { success } = await env.LIMITER.limit({
          key: `seeker:${request.headers.get('cf-connecting-ip') ?? 'unknown'}`,
        })
        if (!success) return new Response('slow down', { status: 429 })
      }
      return handleSeeker(request, env, url.pathname)
    }

    const route = ROUTES.find(([re]) => re.test(url.pathname))
    if (request.method !== 'GET' || !route) return new Response('not found', { status: 404 })

    const query = new URLSearchParams()
    for (const [k, allowed] of Object.entries(PARAMS)) {
      const v = url.searchParams.get(k)
      if (v !== null && allowed.includes(v)) query.set(k, v)
    }
    const search = query.size ? `?${query}` : ''

    const cache = typeof caches !== 'undefined' ? caches.default : null
    const cacheKey = new Request(url.origin + url.pathname + search)
    const hit = cache && (await cache.match(cacheKey))
    if (hit) return hit

    // Only cache misses spend the CoinGecko key, so only they count toward the per-visitor limit (wrangler.toml).
    if (env.LIMITER) {
      const { success } = await env.LIMITER.limit({ key: request.headers.get('cf-connecting-ip') ?? 'unknown' })
      if (!success) return new Response('slow down', { status: 429 })
    }

    const upstream = await fetch(UPSTREAM + url.pathname + search, {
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
