import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import type { Account, useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { $seeker, isSeekerOwner, verifySeeker } from '@/features/overhang/data-access/seeker'
import { OverhangFeatureDiscover } from '@/features/overhang/overhang-feature-discover'
import { OverhangFeatureTokens } from '@/features/overhang/overhang-feature-tokens'
import { OverhangFeatureWallets } from '@/features/overhang/overhang-feature-wallets'
import { OverhangFeatureWatching } from '@/features/overhang/overhang-feature-watching'
import { ShellUiGradientBadge } from '@/features/shell/ui/shell-ui-gradient'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { formatError } from '@/features/wallet/util/format-error'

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
  const seeker = isSeekerOwner(useStore($seeker), account.address)
  const [checking, setChecking] = useState(false)
  // Keyed by address: switching wallets must not leave the last wallet's result on screen.
  const [noteFor, setNote] = useState<{ address: string; text: string; error: boolean } | null>(null)
  const note = noteFor?.address === account.address ? noteFor : null

  const verify = async () => {
    setChecking(true)
    setNote(null)
    try {
      const r = await verifySeeker(wallet.signIn, account.address)
      if (!r.seeker)
        setNote({
          address: account.address,
          error: false,
          text: 'No Seeker Genesis Token in this wallet. It lives in the wallet set up on your Seeker.',
        })
    } catch (e) {
      setNote({ address: account.address, error: true, text: formatError(e) })
    } finally {
      setChecking(false)
    }
  }

  return (
    <View className="gap-4">
      <View className="gap-1 pt-2">
        <View className="flex-row items-center gap-3">
          <View className="h-2 w-2 rounded-full bg-green-500" />
          <Text className="flex-1 text-sm text-neutral-400" numberOfLines={1}>
            {skrDomain ?? ellipsify(account.address)}
            {sol != null ? ` · ${sol.toFixed(3)} SOL` : ''}
          </Text>
          {seeker ? (
            <ShellUiGradientBadge label="Seeker" />
          ) : (
            <Pressable accessibilityRole="button" disabled={checking} hitSlop={8} onPress={() => void verify()}>
              <Text className="font-label text-xs uppercase text-neutral-400">
                {checking ? 'Check your wallet…' : 'Verify Seeker'}
              </Text>
            </Pressable>
          )}
          <Pressable accessibilityLabel="Disconnect wallet" hitSlop={10} onPress={() => void wallet.disconnect()}>
            <Ionicons color="#737373" name="power" size={18} />
          </Pressable>
        </View>
        {note ? (
          <Text className={`text-xs leading-relaxed ${note.error ? 'text-red-400' : 'text-neutral-500'}`}>
            {note.text}
          </Text>
        ) : null}
      </View>
      <OverhangFeatureTokens owner={account.address} />
      <OverhangFeatureWatching />
      <OverhangFeatureDiscover />
      <OverhangFeatureWallets />
    </View>
  )
}
