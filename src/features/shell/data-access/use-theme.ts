import * as SystemUI from 'expo-system-ui'
import { createElement, type ReactElement, useEffect } from 'react'
import { View } from 'react-native'
import { Uniwind, useUniwind } from 'uniwind'

import { FONT, HAIRLINE } from '../ui/fonts'

// Header background: plain black with a 1px hairline underneath, as on solana.com and solanamobile.com.
const headerBackground = () =>
  createElement(View, {
    style: { backgroundColor: BG_DARK, borderBottomColor: HAIRLINE, borderBottomWidth: 1, flex: 1 },
  })

export type Theme = 'dark' | 'light' | 'system'
export type ThemeOption = { label: string; name: Theme }

const ACTIVE_TINT = '#FFFFFF' // orange is reserved for walls
const BG_DARK = '#000000'
const BG_LIGHT = '#FFFFFF'
const FG_DARK = '#FAFAFA'
const FG_LIGHT = '#111827'
const MUTED_DARK = '#A3A3A3'
const MUTED_LIGHT = '#6B7280'

const themes: ThemeOption[] = [
  { label: 'Dark', name: 'dark' },
  { label: 'Light', name: 'light' },
  { label: 'System', name: 'system' },
]

export interface UseThemeResult {
  activeTheme: Theme
  backgroundColor: string
  foregroundColor: string
  iconColor: { default: string; selected: string }
  indicatorColor: string
  isDark: boolean
  isLight: boolean
  mutedColor: string
  navigationHeaderOptions: {
    headerBackground: () => ReactElement
    headerShadowVisible: false
    headerStyle: { backgroundColor: string }
    headerTitleAlign: 'left'
    headerTintColor: string
    headerTitleStyle: { color: string; fontFamily: string; fontSize: number }
  }
  theme: 'dark' | 'light'
  themes: ThemeOption[]
  tintColor: string
}

export function setTheme(theme: Theme) {
  Uniwind.setTheme(theme)
}

export function useTheme(): UseThemeResult {
  const { hasAdaptiveThemes, theme } = useUniwind()
  const isDark = theme === 'dark'
  const isLight = theme === 'light'
  const backgroundColor = isLight ? BG_LIGHT : BG_DARK
  const foregroundColor = isLight ? FG_LIGHT : FG_DARK
  const mutedColor = isLight ? MUTED_LIGHT : MUTED_DARK

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(backgroundColor).catch(() => undefined)
  }, [backgroundColor])

  return {
    activeTheme: hasAdaptiveThemes ? 'system' : theme,
    backgroundColor,
    foregroundColor,
    iconColor: { default: mutedColor, selected: ACTIVE_TINT },
    indicatorColor: isLight ? '#FFEDD5' : '#2A1505',
    isDark,
    isLight,
    mutedColor,
    navigationHeaderOptions: {
      headerBackground,
      headerShadowVisible: false,
      headerStyle: { backgroundColor },
      headerTitleAlign: 'left',
      headerTintColor: ACTIVE_TINT,
      // Inner screens (a token, a holder) title in the same wide face as the wordmark.
      headerTitleStyle: { color: foregroundColor, fontFamily: FONT.display, fontSize: 16 },
    },
    theme,
    themes,
    tintColor: ACTIVE_TINT,
  }
}
