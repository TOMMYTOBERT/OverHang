import { useEffect, useState } from 'react'
import { PermissionsAndroid, Text, Vibration, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { Easing, useAnimatedProps, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg'

import { crossedWall, tradePrice, type Band, type Holder, type HolderMove } from '../data-access/overhang-core'
import type { Candle } from '../data-access/use-overhang'
import { ago, fmtPrice, fmtUsd } from './overhang-ui'

const H = 240
const WALL = '#F97316'
const LINE = '#FFFFFF' // white price line stands out against the orange walls
const BRAND = '#F97316'
// Vibrating without the VIBRATE permission crashes on Android; builds before 1.3.0 don't have it.
let canVibrate = false
void PermissionsAndroid.check('android.permission.VIBRATE' as Parameters<typeof PermissionsAndroid.check>[0])
  .then((ok) => (canVibrate = ok))
  .catch(() => {})

const AnimatedPath = Animated.createAnimatedComponent(Path)
const AnimatedCircle = Animated.createAnimatedComponent(Circle)

// Live price with the break-even walls of underwater top holders drawn as bands above it,
// and top-holder trades plotted at the price they actually traded. Log scale, so a +200% wall still fits.
export function OverhangUiWallChart({
  candles,
  price,
  bands,
  moves,
  holders,
  mint,
  live,
}: {
  candles: Candle[]
  price: number
  bands: Band[]
  moves: HolderMove[]
  holders: Holder[]
  mint: string
  live: string // caption, e.g. "1H · updates every 20s"
}) {
  const [w, setW] = useState(0)
  const [touch, setTouch] = useState<{ x: number; y: number } | null>(null)
  const t0 = candles[0]?.t ?? 0
  const t1 = candles[candles.length - 1]?.t ?? 0
  const marks = moves
    .map((m) => ({ m, t: Date.parse(m.block_timestamp) / 1000, p: tradePrice(m, mint) }))
    .filter((x) => x.p > 0 && x.t >= t0 && candles.length > 1)

  const edge = (b: Band) => price * (1 + (b.toPct === Infinity ? b.fromPct + 25 : b.toPct) / 100)
  // Scale to closes (what the line draws). A launch wick or one odd fill near $0 would squash a log chart.
  const top = Math.max(price, ...candles.map((c) => c.c), ...bands.filter((b) => b.isWall).map(edge)) * 1.04
  const bottom = Math.min(price, ...candles.map((c) => c.c)) * 0.9
  const shown = marks.filter((k) => k.p >= bottom && k.p <= top)
  const y = (p: number) => H - ((Math.log(p) - Math.log(bottom)) / (Math.log(top) - Math.log(bottom))) * H
  const priceAt = (py: number) => Math.exp(Math.log(bottom) + ((H - py) / H) * (Math.log(top) - Math.log(bottom)))
  const X = w - 10 // leave room for the live dot's pulse
  const x = (t: number) => (t1 > t0 ? Math.min((t - t0) / (t1 - t0), 1) * X : X)
  const maxSupply = Math.max(1, ...bands.map((b) => b.supplyPct))

  const pts = candles.map((c) => [x(c.t), y(c.c)] as const)
  const d = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ')
  const len = pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0)

  // Draw the line in when the timeframe (first candle) changes, not on every 20s refresh.
  const draw = useSharedValue(0)
  useEffect(() => {
    draw.value = 0
    draw.value = withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) })
  }, [t0, w, draw])
  const lineProps = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - draw.value) }))

  // Live dot: glides to each new price and keeps pulsing.
  const dotY = useSharedValue(0)
  const pulse = useSharedValue(0)
  const targetY = w > 0 ? y(price) : 0
  useEffect(() => {
    dotY.value = dotY.value === 0 ? targetY : withTiming(targetY, { duration: 700 })
  }, [targetY, dotY])
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1)
  }, [pulse])
  const dotProps = useAnimatedProps(() => ({ cy: dotY.value }))
  const ringProps = useAnimatedProps(() => ({
    cy: dotY.value,
    r: 4 + pulse.value * 12,
    opacity: 0.6 * (1 - pulse.value),
  }))

  // Hold and drag: the finger's height is a price level, its x a moment in time.
  const level = touch ? priceAt(Math.min(Math.max(touch.y, 0), H)) : null
  const wallsBelow = (p: number) => bands.filter((b) => b.isWall && price * (1 + b.fromPct / 100) <= p).length
  // One haptic tick when the drag starts and each time the finger crosses a wall.
  const wallCount = level ? wallsBelow(level) : null
  useEffect(() => {
    if (wallCount !== null && canVibrate) Vibration.vibrate(12)
  }, [wallCount])
  const pan = Gesture.Pan()
    .activateAfterLongPress(120)
    .runOnJS(true)
    .onStart((e) => setTouch({ x: e.x, y: e.y }))
    .onUpdate((e) => setTouch({ x: e.x, y: e.y }))
    .onFinalize(() => setTouch(null))

  const candleAt =
    touch && pts.length > 1 ? candles[Math.round((Math.min(touch.x, X) / X) * (candles.length - 1))] : null
  const near = touch ? shown.find(({ t, p }) => Math.hypot(x(t) - touch.x, y(p) - touch.y) < 16) : undefined
  const crossed = level && level > price ? crossedWall(holders, price, level) : null
  const nextWall = bands.find((b) => b.isWall && b.fromPct >= 0)

  return (
    <View className="gap-2">
      {/* Readout: fixed height so the chart doesn't jump while dragging. */}
      <View style={{ height: 68 }}>
        {near ? (
          <Text className="text-sm text-white">
            #{near.m.holder.rank}{' '}
            <Text className={near.m.kind === 'sell' ? 'font-bold text-red-500' : 'font-bold text-green-500'}>
              {near.m.kind === 'sell' ? 'sold' : 'bought'} {fmtUsd(Number(near.m.volume_in_usd))}
            </Text>{' '}
            at {fmtPrice(near.p)} · {ago(near.m.block_timestamp)} ago
            <Text className="text-neutral-500"> · holds {Number(near.m.holder.percentage).toFixed(1)}% of supply</Text>
          </Text>
        ) : level ? (
          <View className="gap-0.5">
            <Text className="text-base font-bold text-white">
              {fmtPrice(level)}{' '}
              <Text className={level >= price ? 'text-brand' : 'text-neutral-400'}>
                {level >= price ? '+' : ''}
                {((level / price - 1) * 100).toFixed(0)}%
              </Text>
              {candleAt ? (
                <Text className="text-xs font-normal text-neutral-500">
                  {'  '}chart {fmtPrice(candleAt.c)} at{' '}
                  {new Date(candleAt.t * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              ) : null}
            </Text>
            <Text className="text-sm text-neutral-400">
              {crossed
                ? crossed.wallets === 0
                  ? 'No top holder breaks even on the way up here.'
                  : `${crossed.wallets} holders break even · ${crossed.supplyPct.toFixed(1)}% · ≈${fmtUsd((crossed.usd * level) / price)} could sell`
                : 'Below the current price.'}
            </Text>
          </View>
        ) : (
          <Text className="text-sm text-neutral-500">
            {nextWall ? (
              <Text className="text-white">
                {nextWall.fromPct === 0 ? 'Wall at the current price' : `Next wall +${nextWall.fromPct}%`} ·{' '}
                {nextWall.wallets} holders · {nextWall.supplyPct.toFixed(1)}% supply.{' '}
              </Text>
            ) : null}
            Hold and drag on the chart to see who breaks even at any price.
          </Text>
        )}
      </View>

      <GestureDetector gesture={pan}>
        <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: H }}>
          {w > 0 ? (
            <Svg height={H} width={w}>
              {[0.25, 0.5, 0.75].map((f) => (
                <Line key={`h${f}`} stroke="#FFFFFF" strokeOpacity={0.06} x1={0} x2={w} y1={H * f} y2={H * f} />
              ))}
              {[1, 2, 3, 4, 5].map((i) => (
                <Line
                  key={`v${i}`}
                  stroke="#FFFFFF"
                  strokeOpacity={0.04}
                  x1={(w * i) / 6}
                  x2={(w * i) / 6}
                  y1={0}
                  y2={H}
                />
              ))}

              {/* Only real walls; thin bands are noise on the chart and stay in the list below. */}
              {bands
                .filter((b) => b.isWall)
                .map((b) => {
                  const y1 = y(edge(b))
                  const y2 = y(price * (1 + b.fromPct / 100))
                  return (
                    <Rect
                      fill={WALL}
                      height={Math.max(y2 - y1 - 2, 2)}
                      key={b.fromPct}
                      opacity={0.12 + 0.22 * (b.supplyPct / maxSupply)}
                      rx={4}
                      width={w}
                      x={0}
                      y={y1 + 1}
                    />
                  )
                })}
              {bands
                .filter((b) => b.isWall && y(price * (1 + b.fromPct / 100)) - y(edge(b)) >= 22) // only if it fits
                .map((b) => (
                  <SvgText
                    fill="#FFFFFF"
                    fontSize={11}
                    fontWeight="600"
                    key={`t${b.fromPct}`}
                    textAnchor="end"
                    x={w - 6}
                    y={y(edge(b)) + 16} // top of the band, clear of the price line
                  >
                    {`+${b.fromPct}% · ${b.supplyPct.toFixed(1)}% supply`}
                  </SvgText>
                ))}

              <Line
                stroke="#FFFFFF"
                strokeDasharray="3 5"
                strokeOpacity={0.3}
                x1={0}
                x2={w}
                y1={y(price)}
                y2={y(price)}
              />

              {pts.length > 1 ? (
                <>
                  {/* Wide faint copy under the line = glow. */}
                  <AnimatedPath
                    animatedProps={lineProps}
                    d={d}
                    fill="none"
                    stroke={LINE}
                    strokeDasharray={[len, len]}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity={0.18}
                    strokeWidth={9}
                  />
                  <AnimatedPath
                    animatedProps={lineProps}
                    d={d}
                    fill="none"
                    stroke={LINE}
                    strokeDasharray={[len, len]}
                    strokeLinejoin="round"
                    strokeWidth={2.2}
                  />
                </>
              ) : null}

              {shown.map(({ m, t, p }, i) => (
                <Circle
                  cx={x(t)}
                  cy={y(p)}
                  fill={m.kind === 'sell' ? '#EF4444' : '#22C55E'}
                  key={`${m.tx_hash}-${i}`}
                  r={Math.min(3 + Math.sqrt(Number(m.volume_in_usd)) / 12, 8)}
                  stroke="#000000"
                  strokeWidth={1.5}
                />
              ))}

              <AnimatedCircle animatedProps={ringProps} cx={X} fill={LINE} />
              <AnimatedCircle animatedProps={dotProps} cx={X} fill={LINE} r={4.5} />

              {touch && level ? (
                <>
                  <Line stroke={BRAND} strokeDasharray="4 4" x1={0} x2={w} y1={y(level)} y2={y(level)} />
                  {/* Shade the climb from now to the finger: everything in it is supply that breaks even on the way. */}
                  {level > price ? (
                    <Rect fill={BRAND} height={y(price) - y(level)} opacity={0.08} width={w} x={0} y={y(level)} />
                  ) : null}
                  <Line
                    stroke="#FFFFFF"
                    strokeOpacity={0.4}
                    x1={Math.min(touch.x, X)}
                    x2={Math.min(touch.x, X)}
                    y1={0}
                    y2={H}
                  />
                  {candleAt ? (
                    <Circle
                      cx={x(candleAt.t)}
                      cy={y(candleAt.c)}
                      fill="#FFFFFF"
                      r={4}
                      stroke="#000000"
                      strokeWidth={1.5}
                    />
                  ) : null}
                  {near ? (
                    <Circle cx={x(near.t)} cy={y(near.p)} fill="none" r={11} stroke="#FFFFFF" strokeWidth={1.5} />
                  ) : null}
                </>
              ) : null}
            </Svg>
          ) : null}
        </View>
      </GestureDetector>
      <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
        {candles.length > 0 && candles.length < 8 ? (
          <Text className="w-full text-xs text-neutral-400">
            Only {candles.length} points: this token is younger than the window. Try a shorter one.
          </Text>
        ) : null}
        <Text className="text-[10px] font-semibold text-brand">● LIVE</Text>
        <Text className="text-[10px] text-neutral-500">
          {live} · now {fmtPrice(price)}
        </Text>
        <Text className="text-[10px] text-neutral-500">
          <Text className="text-red-500">●</Text> top-holder sell <Text className="text-green-500">●</Text> buy
        </Text>
      </View>
    </View>
  )
}
