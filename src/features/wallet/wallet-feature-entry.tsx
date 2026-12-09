import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Text, View } from 'react-native'

import { OverhangFeatureDiscover } from '@/features/overhang/overhang-feature-discover'
import { OverhangFeatureWallets } from '@/features/overhang/overhang-feature-wallets'
import { OverhangFeatureWatching } from '@/features/overhang/overhang-feature-watching'
import { CoinGeckoCredit } from '@/features/overhang/ui/overhang-ui'
import { ShellUiGradientText } from '@/features/shell/ui/shell-ui-gradient'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export function WalletFeatureEntry() {
  const wallet = useMobileWallet()
  const { account, connect } = wallet

  return (
    <ShellUiPage contentClassName="gap-4">
      {account ? (
        <WalletFeatureConnected account={account} wallet={wallet} />
      ) : (
        <>
          <View className="gap-3 pt-6">
            <View>
              <Text className="text-4xl font-bold leading-tight text-white">Know who you</Text>
              <ShellUiGradientText size={36} text="hold with." />
            </View>
            <Text className="text-base leading-relaxed text-neutral-500">
              <Text className="text-white">See where top holders bought,</Text> where they break even and sell, and get
              pinged when one of them dumps. Then sell in one tap from your own wallet.
            </Text>
          </View>
          <WalletUiConnectButton connect={connect}>Connect wallet</WalletUiConnectButton>
          <OverhangFeatureWatching />
          <OverhangFeatureDiscover />
          <OverhangFeatureWallets />
        </>
      )}
      <CoinGeckoCredit />
    </ShellUiPage>
  )
}
