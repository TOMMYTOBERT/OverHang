import Ionicons from '@expo/vector-icons/Ionicons'
import { Link, Stack } from 'expo-router'
import * as Sharing from 'expo-sharing'
import { type ComponentRef, useEffect, useRef, useState } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'
import { captureRef } from 'react-native-view-shot'

import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'

import { verdict, VERDICT_RANGE_PCT, type Band, type Walls } from './data-access/overhang-core'
import { TIMEFRAMES, type Timeframe, useOhlcv, useOverhang, useTokenInfos } from './data-access/use-overhang'
import { OverhangFeatureOrder } from './overhang-feature-order'
import { OverhangFeatureSell } from './overhang-feature-sell'
import { OverhangFeatureWatch } from './overhang-feature-watch'
import {
  ago,
  fmtPct,
  fmtPrice,
  fmtUsd,
  LivePrice,
  PANEL_BG,
  Section,
  short,
  SkeletonPanel,
  Stat,
  useCountUp,
  Logo,
} from './ui/overhang-ui'
import { OverhangUiWallChart } from './ui/overhang-ui-wall-chart'

function WallRow({ band, max, price, i }: { band: Band; max: number; price: number; i: number }) {
  return (
    <Animated.View className="gap-1.5" entering={FadeInDown.delay(i * 60).duration(350)}>
      <View className="flex-row items-baseline justify-between">
        <Text className={band.isWall ? 'text-base font-bold text-white' : 'text-base text-neutral-500'}>
          +{band.fromPct}%{band.toPct === Infinity ? '+' : ''}
          <Text className="text-sm font-normal text-neutral-500"> {fmtPrice(price * (1 + band.fromPct / 100))}</Text>
        </Text>
        <Text className={band.isWall ? 'font-semibold text-wall' : 'text-neutral-500'}>
          {fmtPct(band.supplyPct)} · {band.wallets} {band.wallets === 1 ? 'wallet' : 'wallets'}
        </Text>
      </View>
      <View className="h-1.5 rounded-full bg-neutral-900">
        <View
          className={band.isWall ? 'h-1.5 rounded-full bg-wall' : 'h-1.5 rounded-full bg-neutral-700'}
          style={{ width: `${Math.max((band.supplyPct / max) * 100, 3)}%` }}
        />
      </View>
    </Animated.View>
  )
}

const VERDICT = {
  heavy: { title: 'Heavy overhead', bar: '#F97316' },
  some: { title: 'Some overhead', bar: '#F97316' },
  clear: { title: 'Clear air above', bar: '#FFFFFF' },
} as const

// The 2-second read: how much top-holder supply waits to break even just above the price.
function VerdictCard({ walls }: { walls: Walls }) {
  const v = verdict(walls)
  const look = VERDICT[v.level]
  const shown = useCountUp(v.supplyPct)
  const fill = useSharedValue(0)
  useEffect(() => {
    fill.value = withTiming(v.meter, { duration: 900 })
  }, [v.meter, fill])
  const bar = useAnimatedStyle(() => ({ width: `${Math.max(fill.value * 100, 2)}%` }))
  return (
    <Animated.View className="gap-3" entering={FadeInDown.duration(400)}>
      <Text className="text-xs font-bold uppercase tracking-widest" style={{ color: look.bar }}>
        {look.title}
      </Text>
      <Text className="text-xl font-semibold leading-snug text-neutral-400">
        <Text className="text-white">{shown.toFixed(1)}% of supply</Text> breaks even within +{VERDICT_RANGE_PCT}% of
        here.
      </Text>
      <View className="h-2 overflow-hidden rounded-full bg-neutral-900">
        <Animated.View style={[{ height: 8, borderRadius: 4, backgroundColor: look.bar }, bar]} />
      </View>
    </Animated.View>
  )
}

export function OverhangFeatureToken({ mint }: { mint: string }) {
  const q = useOverhang(mint)
  const [tf, setTf] = useState<Timeframe>('1H')
  const ohlcv = useOhlcv(mint, tf)
  const info = useTokenInfos([mint]).data?.get(mint)
  const d = q.data
  const symbol = info?.symbol ?? short(mint)
  const [allHolders, setAllHolders] = useState(false)
  const card = useRef<ComponentRef<typeof View>>(null)

  const share = async () => {
    const uri = await captureRef(card as never, { format: 'png', quality: 1 })
    await Sharing.shareAsync(uri, { dialogTitle: `${symbol} walls`, mimeType: 'image/png' })
  }

  return (
    <ShellUiPage contentClassName="gap-4">
      <Stack.Screen options={{ title: symbol }} />

      {/* Everything inside `card` is what the share button turns into an image. */}
      <View className="gap-4 bg-black pt-2" collapsable={false} ref={card}>
        <View className="flex-row items-center gap-3">
          <Logo size={44} symbol={symbol} uri={info?.image_url} />
          <View className="flex-1">
            <Text className="text-2xl font-bold text-white">{symbol}</Text>
            <Text className="text-sm text-neutral-500" numberOfLines={1}>
              {info?.name ?? mint}
            </Text>
          </View>
          {d ? <LivePrice price={d.price} /> : null}
        </View>

        {q.isLoading ? (
          <>
            <SkeletonPanel height={300} />
            <SkeletonPanel height={420} />
          </>
        ) : null}
        {q.isError ? (
          <Text className="text-red-500">No holder data for this token. Overhang works on smaller Solana tokens.</Text>
        ) : null}

        {d ? (
          <View className="gap-6 rounded-3xl p-5" style={{ backgroundColor: PANEL_BG }}>
            {d.walls.enoughData ? (
              <>
                <VerdictCard walls={d.walls} />
                <View className="flex-row gap-4">
                  <Stat
                    className={d.walls.underwaterSupplyPct > 10 ? 'text-wall' : 'text-white'}
                    label="supply underwater"
                    value={fmtPct(d.walls.underwaterSupplyPct)}
                  />
                  <Stat label="walls above" value={String(d.walls.bands.filter((b) => b.isWall).length)} />
                  <Stat className="text-green-500" label="holders 4× up" value={String(d.profitTakers.wallets)} />
                </View>
              </>
            ) : (
              // Big, old tokens: top holders are exchanges and treasuries with no buy price, so there is nothing to draw.
              <View className="gap-2">
                <Text className="text-xs font-bold uppercase tracking-widest text-neutral-500">No wall data</Text>
                <Text className="text-base leading-relaxed text-white">
                  Only {d.walls.pricedHolders} of the top {d.walls.totalHolders} holders have a known buy price, so
                  there are no walls to draw. Overhang works best on smaller, newer tokens.
                </Text>
              </View>
            )}
          </View>
        ) : null}

        {d && d.walls.enoughData ? (
          <Section
            right={
              <View className="flex-row gap-1.5">
                {(Object.keys(TIMEFRAMES) as Timeframe[]).map((k) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: k === tf }}
                    className={`items-center rounded-full ${k === tf ? 'bg-brand' : 'bg-neutral-900'}`}
                    style={{ minWidth: 42, paddingVertical: 6, paddingHorizontal: 10 }}
                    hitSlop={6}
                    key={k}
                    onPress={() => setTf(k)}
                  >
                    <Text className={`text-xs font-bold ${k === tf ? 'text-black' : 'text-neutral-500'}`}>{k}</Text>
                  </Pressable>
                ))}
              </View>
            }
            title="Live price & walls"
            tone="brand"
          >
            <OverhangUiWallChart
              bands={d.walls.bands}
              candles={ohlcv.data ?? []}
              live={`${tf} · updates every ${TIMEFRAMES[tf].refresh / 1000}s`}
              mint={mint}
              moves={d.moves}
              holders={d.holders}
              price={d.price}
            />
          </Section>
        ) : null}

        {d && d.walls.enoughData ? (
          <Section title="Walls above" tone="wall">
            <Text className="text-sm leading-relaxed text-neutral-500">
              Where underwater top holders get their money back and are likely to sell. Based on {d.walls.pricedHolders}{' '}
              of the top {d.walls.totalHolders} holders.
            </Text>
            {d.walls.bands.length === 0 ? (
              <Text className="text-white">No top holder is underwater. Clear air above.</Text>
            ) : null}
            {d.walls.bands.map((b, i) => (
              <WallRow
                band={b}
                i={i}
                key={b.fromPct}
                max={Math.max(...d.walls.bands.map((x) => x.supplyPct))}
                price={d.price}
              />
            ))}
          </Section>
        ) : null}
      </View>

      {d && d.walls.enoughData ? (
        <Pressable
          accessibilityRole="button"
          className="flex-row items-center justify-center gap-2 self-start rounded-full bg-neutral-900 px-4 py-2"
          onPress={() => void share()}
        >
          <Ionicons color="#FFFFFF" name="share-outline" size={16} />
          <Text className="font-semibold text-white">Share walls</Text>
        </Pressable>
      ) : null}

      <OverhangFeatureSell mint={mint} symbol={symbol} />
      {d && d.walls.enoughData ? (
        <OverhangFeatureOrder mint={mint} price={d.price} symbol={symbol} targets={d.targets} />
      ) : null}

      {d ? (
        <>
          <OverhangFeatureWatch mint={mint} symbol={symbol} targets={d.walls.enoughData ? d.targets : []} />

          <Section title="Top holder moves" tone="sell">
            {d.moves.length === 0 ? (
              <Text className="text-neutral-500">No top holder traded in the latest 300 trades.</Text>
            ) : null}
            {d.moves
              .filter((m) => Number(m.volume_in_usd) >= 1) // dust fills read as "sold $0"
              .slice(0, 10)
              .map((m, i) => (
                <Link
                  asChild
                  href={{ pathname: '/holder/[address]', params: { address: m.holder.address, mint } }}
                  key={`${m.tx_hash}-${i}`}
                >
                  <Pressable className="flex-row items-center gap-3">
                    <View className={`h-2 w-2 rounded-full ${m.kind === 'sell' ? 'bg-red-500' : 'bg-green-500'}`} />
                    <Text className="flex-1 text-white">
                      #{m.holder.rank} {m.kind === 'sell' ? 'sold' : 'bought'}{' '}
                      <Text className={m.kind === 'sell' ? 'font-bold text-red-500' : 'font-bold text-green-500'}>
                        {fmtUsd(Number(m.volume_in_usd))}
                      </Text>
                    </Text>
                    <Text className="text-neutral-500">
                      {fmtPct(Number(m.holder.percentage))} · {ago(m.block_timestamp)}
                    </Text>
                  </Pressable>
                </Link>
              ))}
          </Section>

          <Section
            right={
              <Pressable onPress={() => setAllHolders(!allHolders)}>
                <Text className="text-xs font-semibold text-brand">{allHolders ? 'Show 10' : 'Show all'}</Text>
              </Pressable>
            }
            title={`Top ${d.holders.length} holders`}
          >
            {d.holders.slice(0, allHolders ? undefined : 10).map((h) => {
              const pnl = h.unrealized_pnl_percentage == null ? null : Number(h.unrealized_pnl_percentage)
              return (
                <Link
                  asChild
                  href={{ pathname: '/holder/[address]', params: { address: h.address, mint } }}
                  key={h.address}
                >
                  <Pressable className="flex-row items-center gap-3">
                    <Text className="w-7 text-neutral-500">#{h.rank}</Text>
                    <Text className="flex-1 text-white" numberOfLines={1}>
                      {h.label || short(h.address)}
                    </Text>
                    <Text className="w-14 text-right text-neutral-400">{fmtPct(Number(h.percentage))}</Text>
                    <Text
                      className={`w-16 text-right font-semibold ${
                        pnl == null ? 'text-neutral-600' : pnl >= 0 ? 'text-green-500' : 'text-red-500'
                      }`}
                    >
                      {pnl == null ? '—' : `${pnl >= 0 ? '+' : ''}${pnl.toFixed(0)}%`}
                    </Text>
                  </Pressable>
                </Link>
              )
            })}
          </Section>
        </>
      ) : null}

      <Pressable onPress={() => Linking.openURL('https://www.coingecko.com/en/api')}>
        <Text className="pb-6 text-center text-xs text-neutral-600">
          On-chain data provided by GeckoTerminal · Data by CoinGecko API
        </Text>
      </Pressable>
    </ShellUiPage>
  )
}
