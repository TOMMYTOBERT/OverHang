import type { Address } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'

import { mainnetRpc } from '@/features/wallet/data-access/mainnet-rpc'

import { computeWalls, holderMoves, profitTakers, takeProfitTargets, type Holder, type Trade } from './overhang-core'

// The proxy holds the CoinGecko key (see proxy/worker.js). Set EXPO_PUBLIC_API_URL to the Worker URL.
const API = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:8787'
const TOKEN_PROGRAMS = [
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
  'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
] as const

async function api<T>(path: string): Promise<T> {
  const r = await fetch(API + path)
  if (!r.ok) throw new Error(`CoinGecko proxy ${r.status}`)
  return r.json()
}

// Tokens the wallet holds (both token programs), largest balances first.
export function useWalletTokens(owner: Address | undefined) {
  return useQuery({
    queryKey: ['wallet-tokens', owner],
    enabled: !!owner,
    queryFn: async () => {
      const lists = await Promise.all(
        TOKEN_PROGRAMS.map((programId) =>
          mainnetRpc
            .getTokenAccountsByOwner(owner!, { programId: programId as Address }, { encoding: 'jsonParsed' })
            .send(),
        ),
      )
      return lists
        .flatMap((l) => l.value)
        .map((a) => {
          const info = (
            a.account.data as {
              parsed: {
                info: { mint: string; tokenAmount: { amount: string; decimals: number; uiAmount: number | null } }
              }
            }
          ).parsed.info
          return {
            mint: info.mint,
            amount: info.tokenAmount.uiAmount ?? 0,
            raw: info.tokenAmount.amount,
            decimals: info.tokenAmount.decimals,
          }
        })
        .filter((t) => t.amount > 0)
    },
    staleTime: 60_000,
  })
}

// Raw CoinGecko data for one token. Also used by the background alert check, so no React here.
export async function fetchTokenData(mint: string) {
  const base = `/onchain/networks/solana/tokens/${mint}`
  const [priceRes, holdersRes, tradesRes] = await Promise.all([
    api<{ data: { attributes: { token_prices: Record<string, string> } } }>(
      `/onchain/simple/networks/solana/token_price/${mint}`,
    ),
    api<{ data: { attributes: { holders: Holder[] } } }>(`${base}/top_holders?holders=40&include_pnl_details=true`),
    api<{ data: { attributes: Trade }[] }>(`${base}/trades`),
  ])
  const price = Number(Object.values(priceRes.data.attributes.token_prices)[0])
  // Without a price every wall is meaningless; fail loudly instead of showing "clear air".
  if (!(price > 0)) throw new Error('No price for this token')
  return {
    price,
    holders: holdersRes.data.attributes.holders,
    trades: tradesRes.data.map((d) => d.attributes),
  }
}

// Everything Overhang shows for one token.
export function useOverhang(mint: string) {
  return useQuery({
    queryKey: ['overhang', mint],
    queryFn: async () => {
      const { price, holders, trades } = await fetchTokenData(mint)
      const walls = computeWalls(holders, price)
      return {
        price,
        walls,
        targets: takeProfitTargets(walls),
        profitTakers: profitTakers(holders),
        moves: holderMoves(holders, trades),
        holders,
        trades,
      }
    },
    refetchInterval: 30_000,
  })
}

export type Candle = { t: number; o: number; h: number; l: number; c: number }

// Chart windows. CoinGecko only allows minute 1/5/15 and hour 1/4/12 aggregates.
export const TIMEFRAMES = {
  '1H': { path: 'minute?aggregate=1&limit=60', refresh: 20_000 },
  '1D': { path: 'minute?aggregate=15&limit=96', refresh: 20_000 },
  '1W': { path: 'hour?aggregate=4&limit=42', refresh: 60_000 },
} as const
export type Timeframe = keyof typeof TIMEFRAMES

// Price of the token's most liquid pool, oldest first, refreshed while the screen is open.
export function useOhlcv(mint: string, tf: Timeframe) {
  return useQuery({
    queryKey: ['ohlcv', mint, tf],
    queryFn: async () => {
      const r = await api<{ data: { attributes: { ohlcv_list: number[][] } } }>(
        `/onchain/networks/solana/tokens/${mint}/ohlcv/${TIMEFRAMES[tf].path}`,
      )
      return r.data.attributes.ohlcv_list.map(([t, o, h, l, c]): Candle => ({ t, o, h, l, c })).reverse()
    },
    refetchInterval: TIMEFRAMES[tf].refresh,
    placeholderData: (prev) => prev, // keep the old line on screen while a new timeframe loads
  })
}

export interface TokenInfo {
  address: string
  name: string
  symbol: string
  image_url: string | null
  price_usd: string | null
}

// Name, symbol, logo and price for up to 30 mints per call. Mints CoinGecko doesn't know are simply missing.
export function useTokenInfos(mints: string[]) {
  return useQuery({
    queryKey: ['token-infos', mints],
    enabled: mints.length > 0,
    queryFn: async () => {
      const chunks = Array.from({ length: Math.ceil(mints.length / 30) }, (_, i) => mints.slice(i * 30, i * 30 + 30))
      const res = await Promise.all(
        chunks.map((c) =>
          api<{ data: { attributes: TokenInfo }[] }>(`/onchain/networks/solana/tokens/multi/${c.join(',')}`),
        ),
      )
      // GeckoTerminal sends a "missing.png" placeholder URL for tokens without a logo; treat it as none.
      const clean = (t: TokenInfo) => (t.image_url?.includes('missing') ? { ...t, image_url: null } : t)
      return new Map(res.flatMap((r) => r.data.map((d) => [d.attributes.address, clean(d.attributes)] as const)))
    },
    staleTime: 5 * 60_000,
  })
}

// Trending Solana pools, reduced to their base token (one row per token).
export function useTrendingTokens() {
  return useQuery({
    queryKey: ['trending'],
    queryFn: async () => {
      const r = await api<{
        data: {
          attributes: {
            name: string
            reserve_in_usd: string
            base_token_price_usd: string
            price_change_percentage: { h24: string }
          }
          relationships: { base_token: { data: { id: string } } }
        }[]
      }>('/onchain/networks/solana/trending_pools')
      const seen = new Set<string>()
      return r.data
        .map((p) => ({
          mint: p.relationships.base_token.data.id.replace(/^solana_/, ''),
          symbol: p.attributes.name.split(' / ')[0],
          liquidityUsd: Number(p.attributes.reserve_in_usd),
          price: Number(p.attributes.base_token_price_usd),
          change24h: Number(p.attributes.price_change_percentage.h24),
        }))
        .filter((t) => !seen.has(t.mint) && seen.add(t.mint))
    },
    staleTime: 5 * 60_000,
  })
}

// Overhang's one-line signal for a list row: the nearest wall above, or clear air. One top_holders call per token.
export function useWallSignal(mint: string, price: number) {
  return useQuery({
    queryKey: ['wall-signal', mint],
    enabled: price > 0,
    queryFn: async () => {
      const r = await api<{ data: { attributes: { holders: Holder[] } } }>(
        `/onchain/networks/solana/tokens/${mint}/top_holders?holders=40&include_pnl_details=true`,
      )
      const walls = computeWalls(r.data.attributes.holders, price)
      // React Query forbids undefined results, so thin data gets its own marker.
      return walls.enoughData ? (walls.bands.find((b) => b.isWall) ?? null) : ('thin' as const)
    },
    staleTime: 5 * 60_000,
  })
}

// Last 24 hourly closes, for a list sparkline.
export function useSparkline(mint: string) {
  return useQuery({
    queryKey: ['spark', mint],
    queryFn: async () => {
      const r = await api<{ data: { attributes: { ohlcv_list: number[][] } } }>(
        `/onchain/networks/solana/tokens/${mint}/ohlcv/hour?aggregate=1&limit=24`,
      )
      return r.data.attributes.ohlcv_list.map((c) => c[4]).reverse()
    },
    staleTime: 5 * 60_000,
  })
}

// SOL in USD, to price limit orders (Jupiter orders are denominated in SOL).
export function useSolUsd() {
  return useQuery({
    queryKey: ['sol-usd'],
    queryFn: async () => {
      const r = await api<{ data: { attributes: { token_prices: Record<string, string> } } }>(
        '/onchain/simple/networks/solana/token_price/So11111111111111111111111111111111111111112',
      )
      return Number(Object.values(r.data.attributes.token_prices)[0])
    },
    staleTime: 60_000,
  })
}
