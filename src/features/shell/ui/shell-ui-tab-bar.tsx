import type { Tabs } from 'expo-router/js-tabs'
import { type ComponentProps, useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'

import { vibrate } from '@/features/overhang/ui/vibrate'

import { FONT, HAIRLINE } from './fonts'
import { ShellUiGradientPill } from './shell-ui-gradient'

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0]

const MUTED = '#8A8A8A'
const PAD = 4
const BORDER = 1
const ITEM_H = 42

// Bottom tabs as one pill, like the controls on solana.com and solanamobile.com: the active tab is a pill of the brand
// gradient with black icon and label, and it slides to whichever tab you pick.
export function ShellUiTabBar({ state, descriptors, emitter, navigateToTab, insets }: TabBarProps) {
  const [width, setWidth] = useState(0)
  const seg = width > 0 ? (width - 2 * (PAD + BORDER)) / state.routes.length : 0
  const x = useSharedValue(0)
  useEffect(() => {
    x.value = withTiming(state.index * seg, { duration: 260, easing: Easing.out(Easing.cubic) })
  }, [state.index, seg, x])
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))

  return (
    <View
      style={{
        backgroundColor: '#000000',
        borderTopColor: HAIRLINE,
        borderTopWidth: 1,
        paddingBottom: Math.max(insets.bottom, 10),
        paddingHorizontal: 16,
        paddingTop: 10,
      }}
    >
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{
          backgroundColor: '#0D0D0F',
          borderColor: HAIRLINE,
          borderRadius: 999,
          borderWidth: 1,
          flexDirection: 'row',
          padding: PAD,
        }}
      >
        {seg > 0 ? (
          <Animated.View style={[{ bottom: PAD, left: PAD, position: 'absolute', top: PAD }, { width: seg }, pill]}>
            <ShellUiGradientPill height={ITEM_H} width={seg} />
          </Animated.View>
        ) : null}
        {state.routes.map((route, i) => {
          const focused = state.index === i
          const { options } = descriptors[route.key]
          const label = typeof options.title === 'string' ? options.title : route.name
          const color = focused ? '#000000' : MUTED
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
            if (!focused && !event.defaultPrevented) {
              vibrate(8)
              navigateToTab(route.key)
            }
          }
          return (
            <Pressable
              accessibilityLabel={label}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              key={route.key}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              onPress={onPress}
              style={{
                alignItems: 'center',
                flex: 1,
                flexDirection: 'row',
                gap: 6,
                height: ITEM_H,
                justifyContent: 'center',
              }}
            >
              {options.tabBarIcon?.({ color, focused, size: 17 })}
              <Text
                style={{ color, fontFamily: FONT.mono, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase' }}
              >
                {label}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}
