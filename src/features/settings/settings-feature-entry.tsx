import Constants from 'expo-constants'
import { Text, View } from 'react-native'

import { Section } from '@/features/overhang/ui/overhang-ui'
import { ShellUiGradientText } from '@/features/shell/ui/shell-ui-gradient'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import packageJson from '../../../package.json'

const STEPS = [
  ['Who you hold with', 'Overhang reads the top 40 holders of a token and the average price each one paid.'],
  [
    'Walls',
    'Holders who are down usually sell when they get their money back. Prices where many break even are walls, shown in orange.',
  ],
  [
    'Live chart',
    'Hold and drag on the chart to see how many top holders break even at any price. Arrows are their recent buys and sells.',
  ],
  [
    'Alerts',
    'Watch a token to get a notification when a top holder sells $100 or more, or when the price breaks through a wall.',
  ],
  [
    'Sell before the wall',
    'Place a limit sell just under a wall with Jupiter. You sign it in your own wallet; Overhang never holds your funds.',
  ],
  [
    'Seeker perks',
    'On a Seeker? Tap Verify Seeker next to your wallet and sign once: you get the SEEKER badge and the Seeker-edition coin in the game.',
  ],
] as const

export function SettingsFeatureEntry() {
  const appName = Constants.expoConfig?.name ?? 'Overhang'
  const appVersion = packageJson.version

  return (
    <ShellUiPage contentClassName="flex-1 justify-between gap-0">
      <View className="gap-4">
        <Section title="How Overhang works">
          {STEPS.map(([title, body], i) => (
            <View className="flex-row gap-3" key={title}>
              <View style={{ width: 20 }}>
                <ShellUiGradientText size={16} text={String(i + 1)} />
              </View>
              <View className="flex-1 gap-1">
                <Text className="font-semibold text-white">{title}</Text>
                <Text className="text-sm leading-relaxed text-neutral-400">{body}</Text>
              </View>
            </View>
          ))}
          <Text className="text-xs text-neutral-500">Data: CoinGecko API (GeckoTerminal). Orders: Jupiter.</Text>
        </Section>
      </View>
      <Text className="w-full py-3 text-center text-muted">{`${appName} v${appVersion}`}</Text>
    </ShellUiPage>
  )
}
