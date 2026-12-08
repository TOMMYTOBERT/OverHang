import { useId } from 'react'
import Svg, { Circle, Defs, LinearGradient, Polygon, Stop } from 'react-native-svg'

export const SOL_PURPLE = '#9945FF'
export const SOL_GREEN = '#14F195'

// A SOL coin for the game: black disc with the three slanted Solana bars in purple to green, and a thin gradient rim
// so it stays visible on the black playfield.
// `colors` swaps the purple-to-green for another gradient: the Seeker edition uses the brand gradient.
export function OverhangUiSolCoin({
  size,
  colors = [SOL_PURPLE, SOL_GREEN],
}: {
  size: number
  colors?: readonly string[]
}) {
  const stops = colors.map((c, i) => <Stop key={c} offset={i / (colors.length - 1)} stopColor={c} />)
  const id = `sol${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const w = size * 0.52 // bar width
  const h = size * 0.105 // bar height
  const gap = size * 0.165 // top of one bar to the next
  const s = w * 0.2 // how far the bar ends slant
  const x0 = size / 2 - w / 2
  const y0 = size / 2 - (2 * gap + h) / 2
  // Top and bottom bars lean one way, the middle one the other.
  const bar = (y: number, flip: boolean) =>
    (flip
      ? [x0, y, x0 + w - s, y, x0 + w, y + h, x0 + s, y + h]
      : [x0 + s, y, x0 + w, y, x0 + w - s, y + h, x0, y + h]
    ).join(',')
  return (
    <Svg height={size} width={size}>
      <Defs>
        {/* One gradient across all three bars, bottom-left purple to top-right green. */}
        <LinearGradient gradientUnits="userSpaceOnUse" id={`${id}b`} x1={x0} x2={x0 + w} y1={y0 + 2 * gap + h} y2={y0}>
          {stops}
        </LinearGradient>
        <LinearGradient id={`${id}r`} x1="0" x2="1" y1="1" y2="0">
          {stops}
        </LinearGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} fill="#000000" r={size / 2 - 1} stroke={`url(#${id}r)`} strokeWidth={2} />
      <Polygon fill={`url(#${id}b)`} points={bar(y0, false)} />
      <Polygon fill={`url(#${id}b)`} points={bar(y0 + gap, true)} />
      <Polygon fill={`url(#${id}b)`} points={bar(y0 + 2 * gap, false)} />
    </Svg>
  )
}
