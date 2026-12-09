import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Button } from 'heroui-native/button'
import { useState } from 'react'
import { Linking, Text, View } from 'react-native'

import { ShellUiGradientButton } from '@/features/shell/ui/shell-ui-gradient'
import { formatError } from '@/features/wallet/util/format-error'

import { executeSell, quoteSell } from './data-access/jupiter-sell'
import { useWalletTokens } from './data-access/use-overhang'
import { Section } from './ui/overhang-ui'

const PARTS = [25, 50, 100] as const
// Above this, the sale itself moves the pool price so much that you get far less than the token is worth.
// Slippage (3%) doesn't cover it: that only limits movement between the quote and the trade.
const HIGH_IMPACT_PCT = 10

// Sell part of your position for SOL via Jupiter, signed in your own wallet. Only shown if you hold the token.
export function OverhangFeatureSell({ mint, symbol }: { mint: string; symbol: string }) {
  const wallet = useMobileWallet()
  const owner = wallet.account?.address
  const tokens = useWalletTokens(owner)
  const queryClient = useQueryClient()
  const held = owner ? tokens.data?.find((t) => t.mint === mint) : undefined
  const [part, setPart] = useState<(typeof PARTS)[number]>(25)

  const raw = held ? ((BigInt(held.raw) * BigInt(part)) / 100n).toString() : '0'
  const quote = useQuery({
    queryKey: ['sell-quote', mint, raw],
    queryFn: () => quoteSell(mint, raw),
    enabled: raw !== '0',
    refetchInterval: 15_000,
  })
  const sell = useMutation({
    mutationFn: () =>
      executeSell({ owner: owner!, quote: quote.data!, getTransactionSigner: wallet.getTransactionSigner }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wallet-tokens'] }),
  })

  if (!held) return null
  const sol = quote.data ? Number(quote.data.outAmount) / 1e9 : 0
  const impact = quote.data ? Number(quote.data.priceImpactPct) * 100 : 0 // Jupiter sends a fraction: 0.05 = 5%
  const high = impact >= HIGH_IMPACT_PCT

  return (
    <Section title="Sell now" tone="brand">
      <Text className="text-neutral-500">
        You hold {held.amount.toLocaleString()} {symbol}.
      </Text>
      <View className="flex-row gap-2">
        {PARTS.map((p) => (
          <ShellUiGradientButton
            grow
            height={48}
            key={p}
            label={`${p}%`}
            onPress={() => setPart(p)}
            selected={p === part}
          />
        ))}
      </View>
      {quote.isError ? <Text className="text-red-500">{formatError(quote.error)}</Text> : null}
      {quote.data ? (
        <Text className="text-white">
          ≈ {sol.toFixed(4)} SOL · price impact{' '}
          <Text className={high ? 'font-bold text-red-500' : impact >= 2 ? 'text-wall' : 'text-white'}>
            {impact.toFixed(2)}%
          </Text>{' '}
          · max 3% slippage
        </Text>
      ) : null}
      {high ? (
        <Text className="leading-relaxed text-red-500">
          High price impact: this sale pushes the price down about {impact.toFixed(0)}%, so you get that much less than
          your tokens are worth. Try a smaller part.
        </Text>
      ) : null}
      {/* A sale that crashes the price stays red: the brand gradient should never make it look inviting. */}
      {high ? (
        <Button isDisabled={sell.isPending} onPress={() => sell.mutate()} variant="danger">
          <Button.Label>
            {sell.isPending ? 'Confirm in your wallet…' : `Sell ${part}% anyway (−${impact.toFixed(0)}%)`}
          </Button.Label>
        </Button>
      ) : (
        <ShellUiGradientButton
          disabled={!quote.data || sell.isPending}
          label={sell.isPending ? 'Confirm in your wallet…' : `Sell ${part}% for SOL`}
          onPress={() => sell.mutate()}
        />
      )}
      {sell.isError ? <Text className="text-red-500">{formatError(sell.error)}</Text> : null}
      {sell.data ? (
        <Text className="text-green-500" onPress={() => Linking.openURL(`https://solscan.io/tx/${sell.data}`)}>
          Sold. View transaction →
        </Text>
      ) : null}
      <Text className="text-xs text-neutral-500">
        Routed by Jupiter. You sign in your own wallet; Overhang never holds funds.
      </Text>
    </Section>
  )
}
