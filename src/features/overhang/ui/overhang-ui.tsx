import { type PropsWithChildren, type ReactNode, useEffect, useRef, useState } from 'react'
import type { Address } from '@solana/kit'
import { Stack } from 'expo-router'
import { Image, Linking, Pressable, Text, View } from 'react-native'

import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { priceText } from '@/features/overhang/data-access/overhang-core'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'

export const fmtPrice = (p: number) => `$${priceText(p)}`
export const fmtPct = (n: number) => `${n.toFixed(1)}%`
export const fmtUsd = (n: number) =>
  n >= 1e6
    ? `$${(n / 1e6).toFixed(1)}M`
    : n >= 1e3
      ? `$${(n / 1e3).toFixed(1)}k`
      : n >= 10
        ? `$${n.toFixed(0)}`
        : n >= 0.01
          ? `$${n.toFixed(2)}`
          : '<$0.01'
export const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`
export const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000))
  return m < 60 ? `${m}m` : m < 60 * 48 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`
}

// Marker colour per kind of data, so each panel reads at a glance: orange = walls, red = sells, orange = your actions.
const TONES = {
  wall: '#F97316',
  sell: '#EF4444',
  buy: '#22C55E',
  brand: '#F97316',
  neutral: '#525252',
} as const
export type Tone = keyof typeof TONES
export const PANEL_BG = '#0D0D0F'

// One data section = one panel: lifted dark surface, no outline, small coloured marker + grey caps label.
export function Section({
  title,
  right,
  tone = 'neutral',
  children,
}: PropsWithChildren<{ title: string; right?: ReactNode; tone?: Tone }>) {
  return (
    <View className="gap-4 rounded-3xl p-5" style={{ backgroundColor: PANEL_BG }}>
      <View className="flex-row items-center" style={{ gap: 10 }}>
        <View className="h-2 w-2 rounded-full" style={{ backgroundColor: TONES[tone] }} />
        <Text className="flex-1 text-xs font-label uppercase tracking-widest text-neutral-400">{title}</Text>
        {right}
      </View>
      {children}
    </View>
  )
}

// Big number with a grey caption under it.
export function Stat({ value, label, className }: { value: string; label: string; className?: string }) {
  return (
    <View className="flex-1 gap-0.5">
      <Text className={`text-2xl font-bold ${className ?? 'text-white'}`}>{value}</Text>
      <Text className="text-xs text-neutral-500">{label}</Text>
    </View>
  )
}

// Price that flashes green or red for a moment whenever it ticks.
export function LivePrice({ price }: { price: number }) {
  const prev = useRef(price)
  const [up, setUp] = useState(true)
  const flash = useSharedValue(0)
  useEffect(() => {
    if (price === prev.current) return
    setUp(price > prev.current)
    prev.current = price
    flash.value = 1
    flash.value = withTiming(0, { duration: 1400 })
  }, [price, flash])
  const style = useAnimatedStyle(() => ({
    color: interpolateColor(flash.value, [0, 1], ['#FFFFFF', up ? '#22C55E' : '#EF4444']),
  }))
  return (
    <Animated.Text style={[{ fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] }, style]}>
      {fmtPrice(price)}
    </Animated.Text>
  )
}

// Counts a number up from 0 when it first appears (and glides when it changes).
export function useCountUp(target: number, ms = 700) {
  const [v, setV] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    const start = Date.now()
    const a = from.current
    let raf = 0
    const tick = () => {
      const t = Math.min((Date.now() - start) / ms, 1)
      const next = a + (target - a) * (1 - (1 - t) ** 3)
      setV(next)
      if (t < 1) raf = requestAnimationFrame(tick)
      else from.current = target
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return v
}

// Token logo, or its first letter when there is no logo or the image fails to load.
export function Logo({ uri, symbol, size = 36 }: { uri?: string | null; symbol: string; size?: number }) {
  const [failed, setFailed] = useState(false)
  const box = { width: size, height: size, borderRadius: size / 2 }
  return uri && !failed ? (
    <Image onError={() => setFailed(true)} source={{ uri }} style={box} />
  ) : (
    <View className="items-center justify-center" style={[box, { backgroundColor: '#262626' }]}>
      <Text className="font-bold text-neutral-400" style={{ fontSize: size * 0.42 }}>
        {symbol.slice(0, 1)}
      </Text>
    </View>
  )
}

// Pulsing placeholder panel shown while data loads, sized like the panel it stands in for.
export function SkeletonPanel({ height }: { height: number }) {
  const o = useSharedValue(0.5)
  useEffect(() => {
    o.value = withRepeat(withTiming(1, { duration: 800 }), -1, true)
  }, [o])
  const pulse = useAnimatedStyle(() => ({ opacity: o.value }))
  return <Animated.View style={[{ height, borderRadius: 24, backgroundColor: PANEL_BG }, pulse]} />
}

// A wallet's Seeker .skr name when it has one, else its known label (e.g. "LP"), else the short address.
export function WalletName({
  address,
  label,
  className,
}: {
  address: string
  label?: string | null
  className?: string
}) {
  const skr = useGetPrimarySkrDomain(address as Address).data
  return (
    <Text className={className} numberOfLines={1}>
      {label || skr || short(address)}
    </Text>
  )
}

// Shown when a link into the app (overhang://token/… or …/holder/…) doesn't carry a real Solana address.
export function OverhangUiBadLink() {
  return (
    <ShellUiPage>
      <Stack.Screen options={{ title: 'Invalid link' }} />
      <Text className="pt-4 text-neutral-500">This link doesn&apos;t point to a valid Solana address.</Text>
    </ShellUiPage>
  )
}

// CoinGecko's API terms ask apps to credit them wherever their data shows: every price, candle, holder and trending
// token in Overhang comes from them. Shown at the foot of each screen that uses it.
export function CoinGeckoCredit() {
  return (
    <Pressable
      accessibilityLabel="Data by CoinGecko API. Opens coingecko.com"
      accessibilityRole="link"
      hitSlop={8}
      onPress={() => void Linking.openURL('https://www.coingecko.com/en/api')}
    >
      <Text className="pb-6 pt-2 text-center text-xs text-neutral-600">
        On-chain data provided by GeckoTerminal · Data by CoinGecko API ↗
      </Text>
    </Pressable>
  )
}
