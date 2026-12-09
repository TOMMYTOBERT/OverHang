import Ionicons from '@expo/vector-icons/Ionicons'
import type { Address } from '@solana/kit'
import { Link } from 'expo-router'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'

import { formatError } from '@/features/wallet/util/format-error'

import { useTokenInfos, useWalletTokens } from './data-access/use-overhang'
import { ShellUiGradientText } from '@/features/shell/ui/shell-ui-gradient'

import { plural } from './data-access/overhang-core'
import { fmtUsd, Logo, Section, WalletName } from './ui/overhang-ui'

// A bag: every token in a wallet that CoinGecko can price, biggest position first.
export function OverhangFeatureTokens({
  owner,
  title = 'What you hold',
  onRemove,
}: {
  owner: Address
  title?: string
  onRemove?: () => void
}) {
  const tokens = useWalletTokens(owner)
  const infos = useTokenInfos(tokens.data?.map((t) => t.mint) ?? [])

  const rows = (tokens.data ?? [])
    .map((t) => ({ ...t, info: infos.data?.get(t.mint) }))
    .filter((t) => t.info)
    .map((t) => ({ ...t, usd: t.amount * Number(t.info!.price_usd ?? 0) }))
    .sort((a, b) => b.usd - a.usd)
  const total = rows.reduce((s, t) => s + t.usd, 0)
  // Dust (airdrops, leftovers) buries the real positions; keep it one tap away.
  const [showSmall, setShowSmall] = useState(false)
  const big = rows.filter((t) => t.usd >= 1)
  // An all-dust wallet would show an empty panel, so fall back to its 3 largest tokens.
  const shown = showSmall ? rows : big.length > 0 ? big : rows.slice(0, 3)
  const small = rows.length - shown.length

  return (
    <Section
      right={
        onRemove ? (
          <View className="flex-row items-center" style={{ gap: 12 }}>
            {/* Addresses are case-sensitive, so keep them out of the upper-cased title. */}
            <WalletName address={owner} className="text-xs text-neutral-500" />
            <Pressable accessibilityLabel="Stop following" hitSlop={10} onPress={onRemove}>
              <Ionicons color="#737373" name="close" size={16} />
            </Pressable>
          </View>
        ) : null
      }
      title={title}
    >
      {rows.length > 0 ? <Text className="text-3xl font-bold text-white">{fmtUsd(total)}</Text> : null}
      {tokens.isLoading || infos.isLoading ? <Text className="text-neutral-500">Loading tokens…</Text> : null}
      {tokens.isError ? <Text className="text-red-500">Wallet lookup failed: {formatError(tokens.error)}</Text> : null}
      {infos.isError ? <Text className="text-red-500">Token data failed: {formatError(infos.error)}</Text> : null}
      {tokens.isSuccess && !infos.isLoading && rows.length === 0 ? (
        <Text className="text-neutral-500">No priced tokens in this wallet.</Text>
      ) : null}
      {shown.map((t, i) => (
        <Animated.View entering={FadeInDown.delay(Math.min(i, 8) * 50).duration(350)} key={t.mint}>
          <Link asChild href={{ pathname: '/token/[mint]', params: { mint: t.mint } }}>
            <Pressable className="flex-row items-center gap-3 py-1">
              <Logo symbol={t.info!.symbol} uri={t.info!.image_url} />
              <View className="flex-1">
                <Text className="font-semibold text-white">{t.info!.symbol}</Text>
                <Text className="text-xs text-neutral-500" numberOfLines={1}>
                  {t.info!.name}
                </Text>
              </View>
              <Text className="font-semibold text-white">{fmtUsd(t.usd)}</Text>
            </Pressable>
          </Link>
        </Animated.View>
      ))}
      {small > 0 || showSmall ? (
        <Pressable
          accessibilityLabel={showSmall ? 'Hide small positions' : `Show ${small} more positions under $1`}
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => setShowSmall(!showSmall)}
        >
          <ShellUiGradientText
            size={14}
            text={showSmall ? 'Hide small' : `Show ${small} more (under $1)`}
            weight="600"
          />
        </Pressable>
      ) : null}
      {/* Wait for the prices too: "0 tracked by CoinGecko" while they load reads as if CoinGecko knew none. */}
      {tokens.isSuccess && !infos.isLoading ? (
        <Text className="text-xs text-neutral-600">
          {plural(tokens.data.length, 'token')} in wallet · {rows.length} tracked by CoinGecko
        </Text>
      ) : null}
    </Section>
  )
}
