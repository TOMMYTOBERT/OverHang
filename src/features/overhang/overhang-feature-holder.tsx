import { Stack } from 'expo-router'
import { Linking, Pressable, Text, View } from 'react-native'

import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

import { livePnl } from './data-access/overhang-core'
import { useOverhang, useTokenInfos } from './data-access/use-overhang'
import {
  ago,
  CoinGeckoCredit,
  fmtPct,
  fmtPrice,
  fmtUsd,
  PANEL_BG,
  Section,
  short,
  Stat,
  WalletName,
} from './ui/overhang-ui'

const num = (s: string | null | undefined) => (s == null ? null : Number(s))

// One top holder of one token: where they bought, how far from break-even, and what they did lately.
export function OverhangFeatureHolder({ mint, address }: { mint: string; address: string }) {
  const q = useOverhang(mint)
  const symbol = useTokenInfos([mint]).data?.get(mint)?.symbol ?? short(mint)
  const h = q.data?.holders.find((x) => x.address === address)
  const price = q.data?.price ?? 0
  const trades = (q.data?.trades ?? []).filter((t) => t.tx_from_address === address)

  if (!q.data) {
    return (
      <ShellUiPage>
        <Text className="pt-4 text-neutral-500">{q.isError ? 'Could not load holders.' : 'Loading…'}</Text>
      </ShellUiPage>
    )
  }
  if (!h) {
    return (
      <ShellUiPage>
        <Text className="pt-4 text-neutral-500">This wallet is no longer in the top 40 holders of {symbol}.</Text>
      </ShellUiPage>
    )
  }

  const buy = num(h.average_buy_price_usd)
  const pnl = livePnl(h, price)
  const toBreakEven = buy && buy > price ? (buy / price - 1) * 100 : null
  // Derived from position and % so the two numbers always agree (CoinGecko's own USD field often doesn't).
  const value = Number(h.value)
  const pnlUsd = pnl != null && pnl > -100 ? value - value / (1 + pnl / 100) : null

  return (
    <ShellUiPage contentClassName="gap-4">
      <Stack.Screen options={{ title: `${symbol} holder #${h.rank}` }} />
      <View className="gap-1 pt-2">
        <Text className="text-xs font-label uppercase tracking-widest text-neutral-500">
          #{h.rank} holder of {symbol}
        </Text>
        <WalletName address={h.address} className="text-2xl font-bold text-white" label={h.label} />
        <Pressable onPress={() => Linking.openURL(`https://solscan.io/account/${h.address}`)}>
          <Text className="text-sm text-brand">{short(h.address)} on Solscan →</Text>
        </Pressable>
      </View>

      <View className="gap-6 rounded-3xl p-5" style={{ backgroundColor: PANEL_BG }}>
        <View className="flex-row gap-4">
          <Stat label="of supply" value={fmtPct(Number(h.percentage))} />
          <Stat label="position now" value={fmtUsd(Number(h.value))} />
        </View>
        <View className="flex-row gap-4">
          <Stat label="avg buy price" value={buy ? fmtPrice(buy) : '—'} />
          <Stat
            className={pnl == null ? 'text-neutral-500' : pnl >= 0 ? 'text-green-500' : 'text-red-500'}
            label={pnlUsd == null ? 'unrealized' : `unrealized ${pnlUsd < 0 ? '−' : '+'}${fmtUsd(Math.abs(pnlUsd))}`}
            value={pnl == null ? '—' : `${pnl >= 0 ? '+' : ''}${pnl.toFixed(0)}%`}
          />
        </View>
        <View className="flex-row gap-4">
          <Stat label="buys" value={String(h.total_buy_count ?? '—')} />
          <Stat label="sells" value={String(h.total_sell_count ?? '—')} />
        </View>
        <Text className="text-base leading-relaxed" style={{ color: '#D4D4D4' }}>
          {buy == null
            ? 'CoinGecko has no buy price for this wallet (it may have received the tokens, not bought them).'
            : toBreakEven != null
              ? `Underwater. Breaks even if ${symbol} rises ${toBreakEven.toFixed(0)}% to ${fmtPrice(buy)}. Expect selling around there.`
              : `In profit, ${(price / buy).toFixed(1)}× their buy price. Can sell into any rally.`}
        </Text>
      </View>

      <Section title="Recent trades in this token" tone="sell">
        {trades.length === 0 ? (
          <Text className="text-neutral-500">No trades in the latest 300 trades of {symbol}.</Text>
        ) : null}
        {trades.map((t, i) => (
          <Pressable
            className="flex-row items-center gap-3"
            key={`${t.tx_hash}-${i}`} // one tx can hold several trades
            onPress={() => Linking.openURL(`https://solscan.io/tx/${t.tx_hash}`)}
          >
            <View className={`h-2 w-2 rounded-full ${t.kind === 'sell' ? 'bg-red-500' : 'bg-green-500'}`} />
            <Text className="flex-1 text-white">
              {t.kind === 'sell' ? 'Sold' : 'Bought'}{' '}
              <Text className={t.kind === 'sell' ? 'font-bold text-red-500' : 'font-bold text-green-500'}>
                {fmtUsd(Number(t.volume_in_usd))}
              </Text>
            </Text>
            <Text className="text-neutral-500">{ago(t.block_timestamp)} ago →</Text>
          </Pressable>
        ))}
      </Section>
      <CoinGeckoCredit />
    </ShellUiPage>
  )
}
