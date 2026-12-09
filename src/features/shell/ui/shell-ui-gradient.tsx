import Ionicons from '@expo/vector-icons/Ionicons'
import { type ReactNode, useId, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg'

import { BRAND_GRADIENT, FONT } from './fonts'

// The brand gradient, left to right: purple, pink, Overhang's orange (as on solanamobile.com).
// React Native can't paint text or views with a gradient, so these draw with SVG, which the app already ships.
function Gradient({ id }: { id: string }) {
  return (
    <Defs>
      <LinearGradient id={id} x1="0" x2="1" y1="0" y2="0">
        {BRAND_GRADIENT.map((c, i) => (
          <Stop key={c} offset={i / (BRAND_GRADIENT.length - 1)} stopColor={c} />
        ))}
      </LinearGradient>
    </Defs>
  )
}

// SVG ids can't hold the colons React puts in useId().
const useSvgId = () => `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`

// One line of big text filled with the brand gradient. Only for headlines: it doesn't wrap.
export function ShellUiGradientText({
  text,
  size,
  align = 'left',
  weight = '700',
  header = false,
}: {
  text: string
  size: number
  align?: 'left' | 'center'
  weight?: '600' | '700' | '800'
  header?: boolean // a screen title: screen readers announce it as a heading
}) {
  const id = useSvgId()
  const [width, setWidth] = useState(0)
  const height = Math.round(size * 1.25)
  return (
    <View
      accessibilityLabel={text}
      accessibilityRole={header ? 'header' : 'text'}
      accessible
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ alignSelf: 'stretch', height }}
    >
      {width > 0 ? (
        <Svg height={height} width={width}>
          <Gradient id={id} />
          <SvgText
            fill={`url(#${id})`}
            fontSize={size}
            fontWeight={weight}
            textAnchor={align === 'center' ? 'middle' : 'start'}
            x={align === 'center' ? width / 2 : 0}
            y={size * 0.95}
          >
            {text}
          </SvgText>
        </Svg>
      ) : null}
    </View>
  )
}

// A pill of the brand gradient that fills its parent: the background for active tabs and buttons.
export function ShellUiGradientPill({ width, height }: { width: number; height: number }) {
  const id = useSvgId()
  return (
    <Svg height={height} style={StyleSheet.absoluteFill} width={width}>
      <Gradient id={id} />
      <Rect fill={`url(#${id})`} height={height} rx={height / 2} width={width} />
    </Svg>
  )
}

// Draws a brand-gradient ring around a pill-shaped field while it's focused (pair it with an input whose own focus
// border is transparent).
export function ShellUiFocusRing({ focused, children }: { focused: boolean; children: ReactNode }) {
  const id = useSvgId()
  const [size, setSize] = useState({ w: 0, h: 0 })
  const sw = 1.5
  return (
    <View onLayout={(e) => setSize({ h: e.nativeEvent.layout.height, w: e.nativeEvent.layout.width })}>
      {children}
      {focused && size.w > 0 ? (
        <Svg height={size.h} pointerEvents="none" style={StyleSheet.absoluteFill} width={size.w}>
          <Gradient id={id} />
          <Rect
            fill="none"
            height={size.h - sw}
            rx={(size.h - sw) / 2}
            stroke={`url(#${id})`}
            strokeWidth={sw}
            width={size.w - sw}
            x={sw / 2}
            y={sw / 2}
          />
        </Svg>
      ) : null}
    </View>
  )
}

// A small brand-gradient tag with black mono caps, e.g. the SEEKER badge.
export function ShellUiGradientBadge({ label }: { label: string }) {
  const [w, setW] = useState(0)
  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ height: 20, justifyContent: 'center', paddingHorizontal: 8 }}
    >
      {w > 0 ? <ShellUiGradientPill height={20} width={w} /> : null}
      <Text
        style={{ color: '#000000', fontFamily: FONT.mono, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase' }}
      >
        {label}
      </Text>
    </View>
  )
}

// A pill button filled with the brand gradient, label in black mono caps like Solana Mobile's tags. Without a width it
// fills its row; `arrow` adds the black arrow circle that solana.com puts on its main button.
export function ShellUiGradientButton({
  label,
  onPress,
  width,
  height = 52,
  arrow = false,
  disabled = false,
  selected,
  grow = false,
}: {
  label: string
  onPress: () => void
  width?: number
  height?: number
  arrow?: boolean
  disabled?: boolean // dimmed and ignores taps
  selected?: boolean // for a set of options: the chosen one is filled, the others (false) are outlined
  grow?: boolean // share a row with its siblings instead of taking the full width
}) {
  const [measured, setMeasured] = useState(0)
  const w = width ?? measured
  const dot = height - 16
  const filled = selected !== false
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onLayout={width ? undefined : (e) => setMeasured(e.nativeEvent.layout.width)}
      onPress={onPress}
      style={({ pressed }) => ({
        height,
        opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
        ...(width ? { width } : grow ? { flex: 1 } : { width: '100%' }),
      })}
    >
      {filled && w > 0 ? <ShellUiGradientPill height={height} width={w} /> : null}
      {filled ? null : (
        <View
          style={{
            ...StyleSheet.absoluteFill,
            borderColor: 'rgba(255,255,255,0.15)',
            borderRadius: height / 2,
            borderWidth: 1,
          }}
        />
      )}
      <View style={{ alignItems: 'center', flex: 1, justifyContent: 'center' }}>
        <Text
          style={{
            color: filled ? '#000000' : '#FFFFFF',
            fontFamily: FONT.mono,
            fontSize: 15,
            letterSpacing: 1.5,
            textTransform: 'uppercase',
          }}
        >
          {label}
        </Text>
      </View>
      {arrow ? (
        <View
          style={{
            alignItems: 'center',
            backgroundColor: '#000000',
            borderRadius: dot / 2,
            height: dot,
            justifyContent: 'center',
            position: 'absolute',
            right: 8,
            top: 8,
            width: dot,
          }}
        >
          <Ionicons color="#FFFFFF" name="arrow-forward" size={18} />
        </View>
      ) : null}
    </Pressable>
  )
}
