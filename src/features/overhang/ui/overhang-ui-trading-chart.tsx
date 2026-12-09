import { type Ref, useEffect, useEffectEvent, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'

import {
  plural,
  chartPrice,
  costBasis,
  crossedWall,
  groupTradeMarks,
  pricePrecision,
  tradePrice,
  wallBreakEven,
  type Band,
  type Candle,
  type Holder,
  type HolderMove,
} from '../data-access/overhang-core'
import { CHART_BG, chartHtml } from './chart/chart-html'
import { fmtPrice, fmtUsd } from './overhang-ui'
import { vibrate } from './vibrate'

export type ChartMode = 'candles' | 'line'

// A screenshot can't see inside a WebView, so for "Share walls" the chart swaps itself for a still picture first.
export interface ChartHandle {
  freeze(): Promise<void>
  unfreeze(): void
}

const HEIGHT = 330
const TAIL_SENT = 3 // live updates only carry the newest candles
const VISIBLE = 90 // candles in view when a chart opens; pinch out for more
const NEAR_PCT = 50 // walls this close above the price stay in view (the same range as the verdict)

// Candle as the chart page wants it: [time, open, high, low, close, volume].
const row = (c: Candle) => [c.t, c.o, c.h, c.l, c.c, c.v]

// A TradingView chart (Lightweight Charts, in a WebView) with Overhang on top: walls as orange bands, top-holder trades
// as arrows at the price they filled, and a readout that says who breaks even at the crosshair's price.
export function OverhangUiTradingChart({
  history,
  tail,
  candles,
  intervalKey,
  mode,
  price,
  bands,
  hasWalls,
  moves,
  holders,
  mint,
  live,
  failed = false,
  onRetry,
  ref,
}: {
  ref?: Ref<ChartHandle>
  history: Candle[] | undefined // full history: drawn once per interval
  tail: Candle[] | undefined // latest few candles: applied as live updates
  candles: Candle[] // history + tail, for the readout
  intervalKey: string // changes when the interval or token changes, to jump to the latest candles
  mode: ChartMode
  price: number
  bands: Band[]
  hasWalls: boolean
  moves: HolderMove[]
  holders: Holder[]
  mint: string
  live: string // caption, e.g. "15m candles · updates every 30s"
  failed?: boolean // the candle history couldn't be loaded
  onRetry?: () => void
}) {
  // WebView<object>, not the default WebView<undefined>: that type turns every prop into `never`.
  const web = useRef<WebView<object>>(null)
  const html = useMemo(() => chartHtml(), [])
  // Bumps each time the page (re)loads, so everything is sent again.
  const [session, setSession] = useState(0)
  const [webKey, setWebKey] = useState(0)
  const [cross, setCross] = useState<{ t: number; price: number } | null>(null)
  const shownKey = useRef('')
  const precision = pricePrecision(price)

  const send = (msg: object) => web.current?.injectJavaScript(`window.ovh && window.ovh(${JSON.stringify(msg)});true;`)

  // Sharing: ask the page for a picture of the chart, show it over the WebView, resolve once it's on screen.
  const [still, setStill] = useState<string | null>(null)
  const onSnapshot = useRef<((uri: string | null) => void) | null>(null)
  const onStillShown = useRef<(() => void) | null>(null)
  useImperativeHandle(ref, () => ({
    freeze: () =>
      new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(timer)
          onSnapshot.current = null
          onStillShown.current = null
          resolve()
        }
        const timer = setTimeout(done, 3000) // never let a stuck chart block sharing
        onSnapshot.current = (uri) => {
          if (!uri) return done()
          onStillShown.current = done
          setStill(uri)
        }
        send({ type: 'snapshot' })
      }),
    unfreeze: () => setStill(null),
  }))

  // Real walls become dashed lines at their holders' average break-even; lo/hi keep the band in view.
  const walls = useMemo(
    () =>
      hasWalls
        ? bands
            .filter((b) => b.isWall)
            .map((b) => ({
              at: wallBreakEven(holders, price, b),
              lo: price * (1 + b.fromPct / 100),
              hi: price * (1 + (b.toPct === Infinity ? b.fromPct + 25 : b.toPct) / 100),
              near: b.fromPct < NEAR_PCT,
              title: `${b.supplyPct.toFixed(1)}% wall`,
            }))
        : [],
    [bands, hasWalls, holders, price],
  )
  // Where every top holder bought: the profile bars. Too few known buy prices would make them misleading.
  const basis = useMemo(() => (hasWalls ? costBasis(holders, price) : []), [hasWalls, holders, price])

  // Top-holder trades, pinned to the candle they happened in.
  const marks = useMemo(() => {
    if (candles.length === 0) return []
    return moves
      .map((m) => ({ m, at: Date.parse(m.block_timestamp) / 1000, p: tradePrice(m, mint) }))
      .filter((k) => k.p > 0 && k.at >= candles[0].t && Number(k.m.volume_in_usd) >= 1) // dust fills aren't news
      .map((k) => {
        let i = candles.length - 1
        while (i > 0 && candles[i].t > k.at) i--
        return { ...k, t: candles[i].t }
      })
      .sort((a, b) => a.t - b.t)
  }, [candles, moves, mint])
  // On the chart: one arrow per candle and direction, or a busy candle turns into a pile of arrows.
  const markRows = useMemo(
    () =>
      groupTradeMarks(
        marks.map((k) => ({
          t: k.t,
          p: k.p,
          usd: Number(k.m.volume_in_usd),
          sell: k.m.kind === 'sell',
          rank: k.m.holder.rank,
        })),
      ).map((g) => ({
        t: g.t,
        p: g.p,
        sell: g.sell,
        text: `#${g.rank}${g.count > 1 ? ` +${g.count - 1}` : ''}`,
        size: g.usd >= 10_000 ? 2 : g.usd >= 1_000 ? 1.5 : 1,
      })),
    [marks],
  )

  // Everything the screen has (history plus every refresh since): on load, on a new interval or token, and when
  // switching between candles and line. Sending the history alone would drop the candles added since it loaded.
  // An effect event reads the newest candles without making every live refresh resend all of them (the small
  // 'tail' message below handles those); walls and trades follow in their own message.
  const sendAll = useEffectEvent(() => {
    send({
      type: 'data',
      mode,
      precision,
      visible: VISIBLE,
      fit: shownKey.current !== `${session}:${intervalKey}`,
      candles: candles.map(row),
    })
    shownKey.current = `${session}:${intervalKey}`
  })
  useEffect(() => {
    if (session && history) sendAll()
  }, [session, history, mode, precision, intervalKey])

  // Live updates: only the newest candles travel, not the whole history again.
  useEffect(() => {
    if (session && history && tail) send({ type: 'tail', candles: tail.slice(-TAIL_SENT).map(row) })
  }, [session, history, tail])

  useEffect(() => {
    if (session) send({ type: 'overlay', walls, basis, marks: markRows })
  }, [session, walls, basis, markRows, history, mode])

  const onMessage = (e: WebViewMessageEvent) => {
    let msg: { type?: unknown; on?: unknown; t?: unknown; price?: unknown; message?: unknown; uri?: unknown }
    try {
      msg = JSON.parse(e.nativeEvent.data)
    } catch {
      return
    }
    if (msg.type === 'ready') setSession((s) => s + 1)
    else if (msg.type === 'cross')
      setCross(
        msg.on && typeof msg.t === 'number' && typeof msg.price === 'number' ? { t: msg.t, price: msg.price } : null,
      )
    else if (msg.type === 'snapshot')
      onSnapshot.current?.(typeof msg.uri === 'string' && msg.uri.startsWith('data:image/png;base64,') ? msg.uri : null)
    else if (msg.type === 'error') console.warn('chart page:', msg.message)
  }

  // The crosshair's height is a price level, its x a candle.
  const level = cross && cross.price > 0 ? cross.price : null
  const candleAt = cross ? candles.find((c) => c.t === cross.t) : undefined
  const tradesAt = cross ? marks.filter((k) => k.t === cross.t) : []
  const crossed = hasWalls && level && level > price ? crossedWall(holders, price, level) : null
  const nextWall = bands.find((b) => b.isWall && b.fromPct >= 0)
  // One haptic tick when the crosshair appears and each time it crosses a wall.
  const wallCount = level ? bands.filter((b) => b.isWall && price * (1 + b.fromPct / 100) <= level).length : null
  useEffect(() => {
    if (wallCount !== null) vibrate(12)
  }, [wallCount])

  const p = (x: number) => chartPrice(x, Math.max(precision, pricePrecision(x)))

  return (
    <View className="gap-2">
      {/* Readout: fixed height so the chart doesn't jump while you move the crosshair. */}
      <View style={{ height: 76 }}>
        {level ? (
          <View className="gap-0.5">
            <Text className="text-base font-bold text-white">
              {p(level)}{' '}
              {price > 0 ? (
                <Text className={level >= price ? 'text-brand' : 'text-neutral-400'}>
                  {level >= price ? '+' : ''}
                  {((level / price - 1) * 100).toFixed(1)}%
                </Text>
              ) : null}
              {tradesAt.length > 0 ? (
                <Text className={tradesAt[0].m.kind === 'sell' ? 'text-sm text-red-500' : 'text-sm text-green-500'}>
                  {'  '}#{tradesAt[0].m.holder.rank} {tradesAt[0].m.kind === 'sell' ? 'sold' : 'bought'}{' '}
                  {fmtUsd(Number(tradesAt[0].m.volume_in_usd))}
                  {tradesAt.length > 1 ? ` +${tradesAt.length - 1} more` : ''}
                </Text>
              ) : null}
            </Text>
            {hasWalls ? (
              <Text className="text-sm text-neutral-400" numberOfLines={1}>
                {crossed
                  ? crossed.wallets === 0
                    ? 'No top holder breaks even on the way up here.'
                    : `${plural(crossed.wallets, 'holder')} ${crossed.wallets === 1 ? 'breaks' : 'break'} even · ${crossed.supplyPct.toFixed(1)}% · ≈${fmtUsd((crossed.usd * level) / price)} could sell`
                  : 'Below the current price.'}
              </Text>
            ) : null}
            {candleAt ? (
              <Text className="text-xs text-neutral-500" numberOfLines={1}>
                O {p(candleAt.o)} H {p(candleAt.h)} L {p(candleAt.l)}{' '}
                <Text style={{ color: candleAt.c >= candleAt.o ? '#22C55E' : '#EF4444' }}>C {p(candleAt.c)}</Text> · vol{' '}
                {fmtUsd(candleAt.v)}
              </Text>
            ) : null}
          </View>
        ) : (
          <Text className="text-sm leading-relaxed text-neutral-500">
            {nextWall ? (
              <Text className="text-white">
                {nextWall.fromPct === 0 ? 'Wall at the current price' : `Next wall +${nextWall.fromPct}%`} ·{' '}
                {nextWall.wallets} holders · {nextWall.supplyPct.toFixed(1)}% supply.{'\n'}
              </Text>
            ) : null}
            Pinch to zoom, drag to scroll. Hold for the crosshair
            {hasWalls ? ' and see who breaks even at that price.' : '.'}
          </Text>
        )}
      </View>

      <View className="overflow-hidden rounded-2xl" style={{ height: HEIGHT, backgroundColor: CHART_BG }}>
        <WebView
          // Gestures stay inside the chart (pinch, scroll, crosshair); the page scrolls when you touch outside it.
          nestedScrollEnabled
          onMessage={onMessage}
          key={webKey}
          // Android killed the renderer (memory pressure): that WebView is dead, so mount a new one.
          onRenderProcessGone={() => setWebKey((k) => k + 1)}
          // The only way out of the page is the TradingView logo: open it in the browser, never inside the app.
          onShouldStartLoadWithRequest={(r) => {
            if (r.url === 'about:blank') return true
            if (/^https:\/\//.test(r.url)) void Linking.openURL(r.url)
            return false
          }}
          originWhitelist={['*']}
          overScrollMode="never"
          ref={web}
          scrollEnabled={false}
          setSupportMultipleWindows={false}
          source={{ html }}
          style={{ backgroundColor: CHART_BG }}
        />
        {!history ? (
          <View className="absolute inset-0 items-center justify-center" pointerEvents="box-none">
            {failed ? (
              <Pressable accessibilityRole="button" hitSlop={12} onPress={onRetry}>
                <Text className="text-sm text-neutral-400">Couldn&apos;t load the candles. Tap to try again.</Text>
              </Pressable>
            ) : (
              <Text className="text-sm text-neutral-500">Loading candles…</Text>
            )}
          </View>
        ) : null}
        {still ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Image
              onError={() => onStillShown.current?.()}
              onLoad={() => onStillShown.current?.()}
              resizeMode="stretch"
              source={{ uri: still }}
              style={StyleSheet.absoluteFill}
            />
            {/* The TradingView logo is part of the page, not the picture; keep the credit on shared images. */}
            <Text className="absolute bottom-2 left-2 text-[10px] text-neutral-500">Chart by TradingView</Text>
          </View>
        ) : null}
      </View>

      <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
        {history && history.length > 0 && history.length < 30 ? (
          <Text className="w-full text-xs text-neutral-400">
            Only {plural(history.length, 'candle')}: this token is young. Try a shorter interval.
          </Text>
        ) : null}
        <Text className="text-[10px] font-semibold text-brand">● LIVE</Text>
        <Text className="text-[10px] text-neutral-500">
          {live}
          {price > 0 ? ` · now ${fmtPrice(price)}` : ''}
        </Text>
        {holders.length > 0 ? (
          <Text className="text-[10px] text-neutral-500">
            <Text className="text-green-500">▲</Text> top-holder buy <Text className="text-red-500">▼</Text> sell
          </Text>
        ) : null}
        {basis.length > 0 ? (
          <Text className="w-full text-[10px] leading-relaxed text-neutral-500">
            Bars on the left: where top holders bought, by % of supply. <Text className="text-brand">Orange</Text> =
            underwater, likely to sell at break-even. <Text className="text-green-500">Green</Text> = in profit. Dashed
            lines: walls.
          </Text>
        ) : null}
        {/* Indicators and drawing tools live on GeckoTerminal; its token page opens the token's busiest pool. */}
        <Pressable
          accessibilityLabel="Open the full chart on GeckoTerminal"
          accessibilityRole="link"
          className="w-full pt-1"
          hitSlop={8}
          onPress={() =>
            void Linking.openURL(`https://www.geckoterminal.com/solana/tokens/${encodeURIComponent(mint)}`)
          }
        >
          <Text className="text-xs text-neutral-400">
            Candles by CoinGecko · <Text className="text-white">Open on GeckoTerminal ↗</Text>
          </Text>
        </Pressable>
      </View>
    </View>
  )
}
