import { GeistMono_500Medium } from '@expo-google-fonts/geist-mono'
import { Unbounded_600SemiBold } from '@expo-google-fonts/unbounded'

// The Solana sites use a wide display face for wordmarks and a mono for small uppercase labels (commercial fonts).
// Unbounded and Geist Mono are free (OFL) stand-ins in the same spirit.
export const FONT = {
  display: 'Unbounded_600SemiBold',
  mono: 'GeistMono_500Medium',
} as const

// For useFonts() at the app root.
export const FONT_FILES = { Unbounded_600SemiBold, GeistMono_500Medium }

// Hairlines and the brand gradient, as on solanamobile.com: 8% white borders, purple to pink to Overhang's orange.
export const HAIRLINE = 'rgba(255,255,255,0.08)'
export const BRAND_GRADIENT = ['#7C4DFF', '#E8608C', '#FF914D'] as const
