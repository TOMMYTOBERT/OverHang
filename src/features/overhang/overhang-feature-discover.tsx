import { Link } from 'expo-router'
import { Input } from 'heroui-native/input'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import Svg, { Polyline } from 'react-native-svg'

import { ShellUiFocusRing } from '@/features/shell/ui/shell-ui-gradient'

import { useSparkline, useTokenInfos, useTrendingTokens, useWallSignal } from './data-access/use-overhang'
import { Section, Logo } from './ui/overhang-ui'

const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const ROWS = 8

function Sparkline({ mint, up }: { mint: string; up: boolean }) {
  const closes = useSparkline(mint).data ?? []
  if (closes.length < 2) return <View style={{ width: 56, height: 24 }} />
  const lo = Math.min(...closes)
  const hi = Math.max(...closes)
  const pts = closes
    .map((c, i) => `${(i / (closes.length - 1)) * 56},${22 - ((c - lo) / (hi - lo || 1)) * 20}`)
    .join(' ')
  return (
    <Svg height={24} width={56}>
      <Polyline fill="none" points={pts} stroke={up ? '#22C55E' : '#EF4444'} strokeLinejoin="round" strokeWidth={1.5} />
    </Svg>
  )
}

// The row's Overhang signal: nearest wall above, or clear air. Nothing while loading or when data is too thin.
function WallChip({ mint, price }: { mint: string; price: number }) {
  const wall = useWallSignal(mint, price).data
  if (wall === undefined || wall === 'thin') return null
  return wall ? (
    <Text className="text-xs font-semibold text-wall">
      {wall.fromPct === 0 ? 'wall at price' : `wall +${wall.fromPct}%`} · {wall.supplyPct.toFixed(1)}% supply
    </Text>
  ) : (
    <Text className="text-xs text-neutral-500">clear air above</Text>
  )
}

// Works without a wallet: trending Solana tokens, plus open any token by address.
export function OverhangFeatureDiscover() {
  const trending = useTrendingTokens()
  const rows = trending.data?.slice(0, ROWS) ?? []
  const infos = useTokenInfos(rows.map((t) => t.mint)).data
  const [lookup, setLookup] = useState('')
  const [focused, setFocused] = useState(false)
  const mint = lookup.trim()

  return (
    <Section title="Trending on Solana">
      {trending.isLoading ? <Text className="text-neutral-500">Loading…</Text> : null}
      {trending.isError ? <Text className="text-red-500">Could not load trending tokens.</Text> : null}
      {rows.map((t, i) => {
        const logo = infos?.get(t.mint)?.image_url
        return (
          <Animated.View entering={FadeInDown.delay(i * 50).duration(350)} key={t.mint}>
            <Link asChild href={{ pathname: '/token/[mint]', params: { mint: t.mint } }}>
              <Pressable className="flex-row items-center gap-3 py-1">
                <Logo symbol={t.symbol} uri={logo} />
                <View className="flex-1 gap-0.5">
                  <Text className="text-base font-semibold text-white" numberOfLines={1}>
                    {t.symbol}
                  </Text>
                  <WallChip mint={t.mint} price={t.price} />
                </View>
                <Sparkline mint={t.mint} up={t.change24h >= 0} />
                <Text
                  className={`w-16 text-right font-semibold ${t.change24h >= 0 ? 'text-green-500' : 'text-red-500'}`}
                >
                  {t.change24h >= 0 ? '+' : ''}
                  {t.change24h.toFixed(0)}%
                </Text>
              </Pressable>
            </Link>
          </Animated.View>
        )
      })}
      <View className="gap-2 pt-2">
        <ShellUiFocusRing focused={focused}>
          <Input
            className="android:focus:border-transparent"
            onBlur={() => setFocused(false)}
            onFocus={() => setFocused(true)}
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={setLookup}
            placeholder="Or paste any token address"
            value={lookup}
          />
        </ShellUiFocusRing>
        {MINT_RE.test(mint) ? (
          <Link className="font-semibold text-brand" href={{ pathname: '/token/[mint]', params: { mint } }}>
            Open {mint.slice(0, 6)}… →
          </Link>
        ) : null}
      </View>
    </Section>
  )
}
