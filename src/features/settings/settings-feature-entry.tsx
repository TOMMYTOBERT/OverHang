import Constants from 'expo-constants'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Link } from 'expo-router'
import { Card } from 'heroui-native/card'
import { Pressable, Text, View } from 'react-native'

import { useTheme } from '@/features/shell/data-access/use-theme'
import { Section } from '@/features/overhang/ui/overhang-ui'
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
    'Hold and drag on the chart to see how many top holders break even at any price. Dots are their recent buys and sells.',
  ],
  [
    'Alerts',
    'Watch a token to get a notification when a top holder sells $100 or more, or when the price breaks through a wall.',
  ],
  [
    'Sell before the wall',
    'Place a limit sell just under a wall with Jupiter. You sign it in your own wallet; Overhang never holds your funds.',
  ],
] as const

export function SettingsFeatureEntry() {
  const { tintColor } = useTheme()
  const appName = Constants.expoConfig?.name ?? 'Overhang'
  const appVersion = packageJson.version

  return (
    <ShellUiPage contentClassName="flex-1 justify-between gap-0">
      <View className="gap-4">
        <Section title="How Overhang works">
          {STEPS.map(([title, body], i) => (
            <View className="flex-row gap-3" key={title}>
              <Text className="w-5 font-bold text-brand">{i + 1}</Text>
              <View className="flex-1 gap-1">
                <Text className="font-semibold text-white">{title}</Text>
                <Text className="text-sm leading-relaxed text-neutral-400">{body}</Text>
              </View>
            </View>
          ))}
          <Text className="text-xs text-neutral-500">Data: CoinGecko API (GeckoTerminal). Orders: Jupiter.</Text>
        </Section>
        <Link asChild href="/settings/cluster">
          <Pressable accessibilityRole="button">
            <Card className="gap-2 p-5">
              <View className="flex-row items-center gap-2">
                <Ionicons color={tintColor} name="server-outline" size={22} />
                <Card.Title className="flex-1 text-xl font-bold">Cluster</Card.Title>
                <Ionicons color={tintColor} name="chevron-forward" size={18} />
              </View>
              <Card.Description className="leading-relaxed">RPC and wallet authorization target.</Card.Description>
            </Card>
          </Pressable>
        </Link>
      </View>
      <Text className="w-full py-3 text-center text-muted">{`${appName} v${appVersion}`}</Text>
    </ShellUiPage>
  )
}
