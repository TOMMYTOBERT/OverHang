import { useStore } from '@nanostores/react'
import { Link } from 'expo-router'
import { Pressable, Text, View } from 'react-native'

import { $watches } from './data-access/watch-store'
import { ago, Section } from './ui/overhang-ui'

// Tokens you get alerts for, whether or not you hold them, with the latest alert.
export function OverhangFeatureWatching() {
  const watches = useStore($watches)
  if (watches.length === 0) return null

  return (
    <Section title="Watching" tone="brand">
      {watches.map((w) => (
        <Link asChild href={{ pathname: '/token/[mint]', params: { mint: w.mint } }} key={w.mint}>
          <Pressable className="flex-row items-center gap-3 py-1">
            <View className="h-2 w-2 rounded-full bg-brand" />
            <Text className="text-base font-semibold text-white">{w.symbol}</Text>
            <Text className="flex-1 text-right text-neutral-500" numberOfLines={1}>
              {w.lastAlert
                ? `${w.lastAlert}${w.lastAlertAt ? ` · ${ago(w.lastAlertAt)}` : ''}`
                : w.targetPrice
                  ? `TP $${w.targetPrice.toPrecision(3)}`
                  : 'holder sells'}
            </Text>
          </Pressable>
        </Link>
      ))}
    </Section>
  )
}
