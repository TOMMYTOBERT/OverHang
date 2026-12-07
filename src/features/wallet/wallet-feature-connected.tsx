import Ionicons from '@expo/vector-icons/Ionicons'
import type { Account, useMobileWallet } from '@wallet-ui/react-native-kit'
import { Pressable, Text, View } from 'react-native'

import { OverhangFeatureDiscover } from '@/features/overhang/overhang-feature-discover'
import { OverhangFeatureGameCard } from '@/features/overhang/overhang-feature-game'
import { OverhangFeatureTokens } from '@/features/overhang/overhang-feature-tokens'
import { OverhangFeatureWallets } from '@/features/overhang/overhang-feature-wallets'
import { OverhangFeatureWatching } from '@/features/overhang/overhang-feature-watching'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { ellipsify } from '@/features/wallet/util/ellipsify'

export function WalletFeatureConnected({
  account,
  wallet,
}: {
  account: Account
  wallet: ReturnType<typeof useMobileWallet>
}) {
  const balance = useGetBalance(account.address)
  const { data: skrDomain } = useGetPrimarySkrDomain(account.address)
  const sol = balance.data?.value !== undefined ? Number(balance.data.value) / 1e9 : null

  return (
    <View className="gap-4">
      <View className="flex-row items-center gap-3 pt-2">
        <View className="h-2 w-2 rounded-full bg-green-500" />
        <Text className="flex-1 text-sm text-neutral-400" numberOfLines={1}>
          {skrDomain ?? ellipsify(account.address)}
          {sol != null ? ` · ${sol.toFixed(3)} SOL` : ''}
        </Text>
        <Pressable accessibilityLabel="Disconnect wallet" hitSlop={10} onPress={() => void wallet.disconnect()}>
          <Ionicons color="#737373" name="power" size={18} />
        </Pressable>
      </View>
      <OverhangFeatureTokens owner={account.address} />
      <OverhangFeatureWatching />
      <OverhangFeatureDiscover />
      <OverhangFeatureGameCard />
      <OverhangFeatureWallets />
    </View>
  )
}
