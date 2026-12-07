import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Button } from 'heroui-native/button'
import { useState } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'

import { formatError } from '@/features/wallet/util/format-error'

import { cancelOrder, openOrders, placeSellOrder } from './data-access/jupiter-trigger'
import { MIN_ORDER_USD, ORDER_DAYS, orderUsd, takingLamports } from './data-access/trigger-core'
import { useSolUsd, useWalletTokens } from './data-access/use-overhang'
import { fmtPrice, fmtUsd, Section } from './ui/overhang-ui'

const PARTS = [25, 50, 100] as const

// A real on-chain sell order just below a wall: signed once in the user's wallet, filled by Jupiter even with the app closed.
export function OverhangFeatureOrder({
  mint,
  symbol,
  price,
  targets,
}: {
  mint: string
  symbol: string
  price: number
  targets: { price: number; wall: { fromPct: number; supplyPct: number } }[]
}) {
  const wallet = useMobileWallet()
  const owner = wallet.account?.address
  const held = useWalletTokens(owner).data?.find((t) => t.mint === mint)
  const solUsd = useSolUsd().data
  const queryClient = useQueryClient()
  const [pick, setPick] = useState(0)
  const [part, setPart] = useState<(typeof PARTS)[number]>(50)

  const orders = useQuery({
    queryKey: ['trigger-orders', owner, mint],
    queryFn: () => openOrders(owner!, mint),
    enabled: !!owner && !!held,
    refetchInterval: 30_000,
  })
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['trigger-orders'] })
    void queryClient.invalidateQueries({ queryKey: ['wallet-tokens'] })
  }

  const target = targets[Math.min(pick, targets.length - 1)]
  const rawMaking = held ? (BigInt(held.raw) * BigInt(part)) / 100n : 0n
  const usdAtTarget = held && target ? orderUsd(rawMaking, held.decimals, target.price) : 0
  const lamports = held && target && solUsd ? takingLamports(rawMaking, held.decimals, target.price, solUsd) : 0n
  const tooSmall = usdAtTarget < MIN_ORDER_USD

  const place = useMutation({
    mutationFn: () =>
      placeSellOrder({ owner: owner!, mint, rawMaking, lamports, getTransactionSigner: wallet.getTransactionSigner }),
    onSuccess: refresh,
  })
  const cancel = useMutation({
    mutationFn: (order: string) => cancelOrder(owner!, order, wallet.getTransactionSigner),
    onSuccess: refresh,
  })

  if (!held || targets.length === 0) return null

  return (
    <Section title="Sell before the wall" tone="brand">
      <Text className="leading-relaxed text-neutral-400">
        Place a real sell order just below a wall. You sign once; Jupiter fills it on-chain when the price gets there,
        even with Overhang closed.
      </Text>

      <View className="gap-2">
        {targets.map((t, i) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: i === pick }}
            className={`flex-row items-center justify-between rounded-2xl px-4 py-3 ${i === pick ? 'bg-brand' : 'bg-neutral-900'}`}
            key={t.wall.fromPct}
            onPress={() => setPick(i)}
          >
            <Text className={`font-bold ${i === pick ? 'text-black' : 'text-white'}`}>
              {fmtPrice(t.price)} <Text className="font-normal">(+{((t.price / price - 1) * 100).toFixed(0)}%)</Text>
            </Text>
            <Text className={i === pick ? 'text-black' : 'text-neutral-500'}>
              before +{t.wall.fromPct}% wall · {t.wall.supplyPct.toFixed(1)}%
            </Text>
          </Pressable>
        ))}
      </View>

      <View className="flex-row gap-2">
        {PARTS.map((p) => (
          <Button className="flex-1" key={p} onPress={() => setPart(p)} variant={p === part ? 'primary' : 'outline'}>
            <Button.Label>{p}%</Button.Label>
          </Button>
        ))}
      </View>

      <Text className="text-white">
        Sell {((Number(held.amount) * part) / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })} {symbol} ≈{' '}
        {fmtUsd(usdAtTarget)}
        {solUsd ? ` → ${(Number(lamports) / 1e9).toFixed(4)} SOL` : ''}
      </Text>
      {tooSmall ? (
        <Text className="text-wall">Jupiter needs at least ${MIN_ORDER_USD} per order. Pick a bigger part.</Text>
      ) : null}

      <Button isDisabled={tooSmall || !solUsd || place.isPending} onPress={() => place.mutate()}>
        <Button.Label>
          {place.isPending ? 'Confirm in your wallet…' : `Place sell order at ${fmtPrice(target.price)}`}
        </Button.Label>
      </Button>
      {place.isError ? <Text className="text-red-500">{formatError(place.error)}</Text> : null}
      {place.data ? (
        <Text
          className="text-green-500"
          onPress={() => Linking.openURL(`https://solscan.io/tx/${place.data.signature}`)}
        >
          Order placed. View transaction →
        </Text>
      ) : null}

      {orders.data && orders.data.length > 0 ? (
        <View className="gap-2 pt-2">
          <Text className="text-xs font-semibold uppercase tracking-widest text-neutral-500">Your open orders</Text>
          {orders.data.map((o) => {
            const at = solUsd ? (Number(o.takingAmount) * solUsd) / Number(o.makingAmount) : null
            return (
              <View className="flex-row items-center gap-3" key={o.orderKey}>
                <Text className="flex-1 text-white">
                  {Number(o.remainingMakingAmount).toLocaleString(undefined, { maximumFractionDigits: 0 })} {symbol}
                  {at ? ` at ≈${fmtPrice(at)}` : ''}
                </Text>
                <Pressable disabled={cancel.isPending} hitSlop={8} onPress={() => cancel.mutate(o.orderKey)}>
                  <Text className="font-semibold text-red-400">{cancel.isPending ? 'Confirm…' : 'Cancel'}</Text>
                </Pressable>
              </View>
            )
          })}
        </View>
      ) : null}
      {cancel.isError ? <Text className="text-red-500">{formatError(cancel.error)}</Text> : null}

      <Text className="text-xs leading-relaxed text-neutral-500">
        Priced in SOL at today&apos;s rate, so the dollar trigger moves if SOL does. Expires in {ORDER_DAYS} days.
        Cancel any time to get your tokens back. Jupiter Trigger escrow, Overhang never holds funds.
      </Text>
    </Section>
  )
}
