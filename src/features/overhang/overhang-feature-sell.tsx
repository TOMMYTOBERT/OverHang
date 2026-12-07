import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Button } from 'heroui-native/button'
import { useState } from 'react'
import { Linking, Text, View } from 'react-native'

import { formatError } from '@/features/wallet/util/format-error'

import { executeSell, quoteSell } from './data-access/jupiter-sell'
import { useWalletTokens } from './data-access/use-overhang'
import { Section } from './ui/overhang-ui'

const PARTS = [25, 50, 100] as const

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

  return (
    <Section title="Sell now" tone="brand">
      <Text className="text-neutral-500">
        You hold {held.amount.toLocaleString()} {symbol}.
      </Text>
      <View className="flex-row gap-2">
        {PARTS.map((p) => (
          <Button className="flex-1" key={p} onPress={() => setPart(p)} variant={p === part ? 'primary' : 'outline'}>
            <Button.Label>{p}%</Button.Label>
          </Button>
        ))}
      </View>
      {quote.isError ? <Text className="text-red-500">{formatError(quote.error)}</Text> : null}
      {quote.data ? (
        <Text className="text-white">
          ≈ {sol.toFixed(4)} SOL · price impact {(Number(quote.data.priceImpactPct) * 100).toFixed(2)}% · max 3%
          slippage
        </Text>
      ) : null}
      <Button isDisabled={!quote.data || sell.isPending} onPress={() => sell.mutate()}>
        <Button.Label>{sell.isPending ? 'Confirm in your wallet…' : `Sell ${part}% for SOL`}</Button.Label>
      </Button>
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
