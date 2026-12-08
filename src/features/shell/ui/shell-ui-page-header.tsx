import Ionicons from '@expo/vector-icons/Ionicons'
import { type ComponentProps, type ReactNode, useId } from 'react'
import { Text, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

import { BRAND_GRADIENT, FONT } from './fonts'

export function ShellUiPageHeader({
  description = null,
  icon = null,
  title,
}: {
  description?: ReactNode | string
  icon?: ReactNode
  title: string
}) {
  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-3">
        {icon}
        <Text className="flex-1 text-3xl font-semibold text-neutral-900 dark:text-white">{title}</Text>
      </View>
      {typeof description === 'string' ? (
        <Text className="text-base leading-6 text-neutral-600 dark:text-neutral-300">{description}</Text>
      ) : (
        description
      )}
    </View>
  )
}

// The app mark: the tab's icon in black on a small tile of the brand gradient.
export function ShellUiBrandMark({
  icon,
  size = 26,
}: {
  icon: ComponentProps<typeof Ionicons>['name']
  size?: number
}) {
  const id = `brand${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <View style={{ height: size, width: size }}>
      <Svg height={size} width={size}>
        <Defs>
          <LinearGradient id={id} x1="0" x2="1" y1="0" y2="1">
            {BRAND_GRADIENT.map((c, i) => (
              <Stop key={c} offset={i / (BRAND_GRADIENT.length - 1)} stopColor={c} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect fill={`url(#${id})`} height={size} rx={size * 0.28} width={size} />
      </Svg>
      <View className="absolute inset-0 items-center justify-center">
        <Ionicons color="#000000" name={icon} size={size * 0.6} />
      </View>
    </View>
  )
}

// Header title as a wordmark, like the wide uppercase "SOLANA" and "SOLANA MOBILE" marks: brand tile + spaced caps.
export function ShellUiHeaderTitle({ icon, title }: { icon: ComponentProps<typeof Ionicons>['name']; title: string }) {
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
      <ShellUiBrandMark icon={icon} />
      <Text
        numberOfLines={1}
        style={{
          color: '#FFFFFF',
          fontFamily: FONT.display,
          fontSize: 16,
          letterSpacing: 1.6,
          textTransform: 'uppercase',
        }}
      >
        {title}
      </Text>
    </View>
  )
}
