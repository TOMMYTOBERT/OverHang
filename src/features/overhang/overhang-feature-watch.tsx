import { useStore } from '@nanostores/react'
import { Button } from 'heroui-native/button'
import { useState } from 'react'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Pressable, Text, View } from 'react-native'

import { enableAlerts, refreshWidget } from './data-access/alerts-task'
import { $watches, removeWatch, setWatch } from './data-access/watch-store'
import { fmtPrice, Section } from './ui/overhang-ui'

// Watch a token: notifications when a top holder sells, and when your take-profit price is reached.
export function OverhangFeatureWatch({
  mint,
  symbol,
  targets,
}: {
  mint: string
  symbol: string
  targets: { price: number; wall: { fromPct: number } }[]
}) {
  const watch = useStore($watches).find((w) => w.mint === mint)
  const [denied, setDenied] = useState(false)

  const start = async (patch: { targetPrice?: number } = {}) => {
    if (!(await enableAlerts())) return setDenied(true)
    setDenied(false)
    setWatch(mint, { symbol, ...patch })
    void refreshWidget()
  }

  return (
    <Section title="Alerts" tone="brand">
      <Text className="leading-relaxed text-neutral-500">
        {watch
          ? `Watching ${symbol}. You get a notification when a top holder sells $100 or more${
              watch.targetPrice ? ` or the price reaches ${fmtPrice(watch.targetPrice)}` : ''
            }. Checked every 15 minutes.`
          : `Get a notification when a top holder of ${symbol} sells.`}
      </Text>
      {targets.length > 0 ? (
        <View className="gap-2">
          <Text className="text-xs font-semibold uppercase tracking-widest text-neutral-500">Take-profit alert</Text>
          {targets.map((t) => {
            const on = watch?.targetPrice === t.price
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                className={`flex-row items-center gap-3 rounded-2xl px-4 py-3 ${on ? 'bg-brand' : 'bg-neutral-900'}`}
                key={t.wall.fromPct}
                onPress={() => start({ targetPrice: t.price })}
              >
                <Ionicons
                  color={on ? '#000000' : '#737373'}
                  name={on ? 'notifications' : 'notifications-outline'}
                  size={16}
                />
                <Text className={`flex-1 font-bold ${on ? 'text-black' : 'text-white'}`}>{fmtPrice(t.price)}</Text>
                <Text className={on ? 'text-black' : 'text-neutral-500'}>before +{t.wall.fromPct}% wall</Text>
              </Pressable>
            )
          })}
        </View>
      ) : null}
      {watch ? (
        <Button
          onPress={() => {
            removeWatch(mint)
            void refreshWidget()
          }}
          variant="ghost"
        >
          <Button.Label>Stop watching</Button.Label>
        </Button>
      ) : (
        <Button onPress={() => start()} variant="outline">
          <Ionicons color="#FFFFFF" name="notifications-outline" size={16} />
          <Button.Label>Watch top holders</Button.Label>
        </Button>
      )}
      {denied ? <Text className="text-red-500">Allow notifications for Overhang in Android settings.</Text> : null}
    </Section>
  )
}
