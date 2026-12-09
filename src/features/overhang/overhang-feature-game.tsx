import { useStore } from '@nanostores/react'
import { useAudioPlayer } from 'expo-audio'
import { useFocusEffect } from 'expo-router'
import { useCallback, useRef, useState } from 'react'
import { Text, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { createMMKV } from 'react-native-mmkv'
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

import { BRAND_GRADIENT } from '@/features/shell/ui/fonts'
import { ShellUiGradientBadge, ShellUiGradientButton, ShellUiGradientText } from '@/features/shell/ui/shell-ui-gradient'

import { plural } from './data-access/overhang-core'
import { $seeker, anySeekerOwner } from './data-access/seeker'
import { OverhangUiSolCoin, SOL_GREEN, SOL_PURPLE } from './ui/overhang-ui-sol-coin'
import { vibrate } from './ui/vibrate'

// Dodge the Dump: top holders slam sell candles down, you drag your coin out of the way.
const POOL = 8
const COIN = 34
const WARN_S = 0.55 // a red column shows where the next candle lands
const RED = '#EF4444'
const BRAND = '#F97316'
const REASONS = [
  'needs rent money',
  'saw a scary tweet',
  'is buying a Lambo',
  'panic sold',
  'got margin called',
  'rage quit',
  "'s mom wants it back",
  'was the dev wallet',
  'is taking profit',
  'had a bad dream',
  'misclicked',
  'is going to Dubai',
  // Solana memes
  'aped a pump.fun coin',
  'is buying a Seeker',
  'bridged to ETH (why?)',
  'says SOL is a database',
  'got sandwiched',
  'waits for Firedancer',
  'needs SOL for fees',
  'said gm and sold',
  'rotated to a dog coin',
  'lost the seed phrase',
  "'s validator went down",
  'is farming airdrops',
]

interface Drop {
  on: boolean
  x: number
  y: number
  w: number
  h: number
  v: number
  warn: number
}
function empty(): Drop {
  'worklet'
  return { on: false, x: 0, y: 0, w: 0, h: 0, v: 0, warn: 0 }
}

const storage = createMMKV({ id: 'overhang-game' })
const getBest = () => storage.getNumber('best') ?? 0

const verdict = (n: number) =>
  n < 5 ? 'Exit liquidity' : n < 15 ? 'Paper hands' : n < 30 ? 'Bag holder' : n < 50 ? 'Survivor' : 'Diamond hands'

function DropView({
  i,
  drops,
  size,
  label,
}: {
  i: number
  drops: SharedValue<Drop[]>
  size: SharedValue<{ w: number; h: number }>
  label: string
}) {
  const body = useAnimatedStyle(() => {
    const d = drops.value[i]
    const warning = d.warn > 0
    return {
      opacity: d.on ? 1 : 0,
      left: d.x,
      width: d.w,
      top: warning ? 0 : d.y,
      height: warning ? size.value.h : d.h,
      backgroundColor: warning ? 'rgba(239,68,68,0.12)' : RED,
      borderRadius: warning ? 0 : 4,
    }
  })
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', alignItems: 'center' }, body]}>
      {/* wick on top of the sell candle, and who is dumping */}
      <View style={{ position: 'absolute', top: -14, width: 2, height: 14, backgroundColor: RED }} />
      <Text
        numberOfLines={1}
        style={{
          position: 'absolute',
          top: -34,
          width: 240,
          textAlign: 'center',
          color: '#FCA5A5',
          fontSize: 12,
          fontWeight: '600',
        }}
      >
        {label}
      </Text>
    </Animated.View>
  )
}

// One spark of the coin bursting (or of a firework).
function Shard({
  angle,
  boom,
  at,
  color = BRAND,
  reach = 90,
}: {
  angle: number
  boom: SharedValue<number>
  at: SharedValue<{ x: number; y: number }>
  color?: string
  reach?: number
}) {
  const style = useAnimatedStyle(() => ({
    opacity: boom.value > 0 ? 1 - boom.value : 0,
    left: at.value.x + Math.cos(angle) * boom.value * reach - 5,
    top: at.value.y + Math.sin(angle) * boom.value * reach + boom.value * boom.value * 60 - 5, // a bit of gravity
  }))
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', width: 10, height: 10, borderRadius: 5, backgroundColor: color }, style]}
    />
  )
}
const SHARDS = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2)
const SPARKS = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2)
const SPARK_COLORS = ['#F97316', '#FACC15', '#22C55E', '#FFFFFF']

export function OverhangFeatureGame() {
  // Verified Seeker owners play with the Seeker-edition coin.
  const seekerEdition = anySeekerOwner(useStore($seeker))
  const size = useSharedValue({ w: 0, h: 0 })
  const coinX = useSharedValue(0)
  const drops = useSharedValue<Drop[]>(Array.from({ length: POOL }, empty))
  const clock = useSharedValue({ t: 0, nextSpawn: 0.6, dodged: 0 })
  const playing = useSharedValue(false)
  // effects
  const shake = useSharedValue(0)
  const flash = useSharedValue(0)
  const boom = useSharedValue(0)
  const boomAt = useSharedValue({ x: 0, y: 0 })
  const pulse = useSharedValue(1)
  const phew = useSharedValue(0)
  const phewX = useSharedValue(0)
  const fws = [useSharedValue(0), useSharedValue(0), useSharedValue(0)]
  const fwAts = [useSharedValue({ x: 0, y: 0 }), useSharedValue({ x: 0, y: 0 }), useSharedValue({ x: 0, y: 0 })]
  const [milestone, setMilestone] = useState(0)
  const [labels, setLabels] = useState<string[]>(Array(POOL).fill(''))
  const [dodged, setDodged] = useState(0)
  const [phase, setPhase] = useState<'ready' | 'playing' | 'paused' | 'over'>('ready')
  const [result, setResult] = useState({ score: 0, seconds: 0, killer: '', best: getBest(), record: false })

  // Generated tones (assets/sounds); they mix with whatever music is already playing.
  const sounds = {
    close: useAudioPlayer(require('../../../assets/sounds/close.wav')),
    dodge: useAudioPlayer(require('../../../assets/sounds/dodge.wav')),
    firework: useAudioPlayer(require('../../../assets/sounds/firework.wav')),
    hit: useAudioPlayer(require('../../../assets/sounds/hit.wav')),
  }
  const play = (name: keyof typeof sounds) => {
    const p = sounds[name]
    void p.seekTo(0)
    p.play()
  }

  // Tabs stay mounted, so pause when the player leaves the Game tab instead of dying off-screen.
  useFocusEffect(
    useCallback(
      () => () => {
        if (!playing.get()) return
        playing.set(false)
        setPhase('paused')
      },
      [playing],
    ),
  )
  const resume = () => {
    setPhase('playing')
    playing.set(true)
  }

  const names = useRef<string[]>(Array(POOL).fill(''))
  const label = (i: number, rank: number, reason: number) => {
    names.current[i] = `Whale #${rank}${REASONS[reason].startsWith("'") ? '' : ' '}${REASONS[reason]}`
    setLabels([...names.current])
  }

  const gameOver = (score: number, seconds: number, slot: number) => {
    vibrate(250)
    play('hit')
    const best = getBest()
    if (score > best) storage.set('best', score)
    setResult({ score, seconds, killer: names.current[slot], best: Math.max(best, score), record: score > best })
    setTimeout(() => setPhase('over'), 700) // let the coin shatter first
  }

  useFrameCallback((f) => {
    if (!playing.value) return
    const dt = Math.min((f.timeSincePreviousFrame ?? 16) / 1000, 0.05)
    const { w: W, h: H } = size.value
    const c = clock.value
    const t = c.t + dt
    const level = 1 + t / 18 // faster and busier every 18 seconds
    let nextSpawn = c.nextSpawn - dt
    let dodgedNow = c.dodged
    const coinY = H - COIN * 2
    const list = drops.value.slice()
    for (let i = 0; i < POOL; i++) {
      const d = list[i]
      if (!d.on) {
        if (nextSpawn <= 0) {
          const w = 30 + Math.random() * 40
          // Some candles aim straight at you; whales are like that.
          const aim = Math.random() < 0.4 ? coinX.value - w / 2 : Math.random() * (W - w)
          list[i] = {
            on: true,
            x: Math.max(0, Math.min(W - w, aim)),
            y: -160,
            w,
            h: 70 + Math.random() * 90,
            v: H * (0.6 + Math.random() * 0.3) * Math.sqrt(level),
            warn: WARN_S,
          }
          nextSpawn = Math.max(0.3, (1.0 + Math.random() * 0.5) / level)
          scheduleOnRN(label, i, 1 + Math.floor(Math.random() * 40), Math.floor(Math.random() * REASONS.length))
        }
        continue
      }
      if (d.warn > 0) {
        list[i] = { ...d, warn: d.warn - dt }
        continue
      }
      const y = d.y + d.v * dt
      if (y > H) {
        list[i] = empty()
        dodgedNow += 1
        pulse.set(withSequence(withTiming(1.5, { duration: 70 }), withTiming(1, { duration: 180 })))
        // Fireworks every 10 dodges: three bursts, one after another, in the top half.
        if (dodgedNow % 10 === 0) {
          for (let k = 0; k < fws.length; k++) {
            fwAts[k].set({ x: W * (0.2 + Math.random() * 0.6), y: H * (0.12 + Math.random() * 0.3) })
            fws[k].set(0)
            fws[k].set(withDelay(k * 280, withTiming(1, { duration: 1500 })))
          }
          scheduleOnRN(setMilestone, dodgedNow)
          scheduleOnRN(play, 'firework')
        } else {
          scheduleOnRN(play, 'dodge')
        }
        scheduleOnRN(setDodged, dodgedNow)
        continue
      }
      list[i] = { ...d, y }
      // Close call: the candle's bottom just passed the coin and missed it by a hair.
      const gap = Math.max(d.x - coinX.value, coinX.value - d.x - d.w) - COIN / 2
      if (d.y + d.h < coinY && y + d.h >= coinY && gap > 0 && gap < 18) {
        phewX.set(coinX.value)
        phew.set(withSequence(withTiming(1, { duration: 120 }), withDelay(450, withTiming(0, { duration: 300 }))))
        scheduleOnRN(play, 'close')
      }
      // Hit: the coin's circle touches the candle body.
      const cx = Math.max(d.x, Math.min(coinX.value, d.x + d.w))
      const cy = Math.max(y, Math.min(coinY, y + d.h))
      if ((cx - coinX.value) ** 2 + (cy - coinY) ** 2 < (COIN / 2) ** 2) {
        playing.set(false)
        boomAt.set({ x: coinX.value, y: coinY })
        boom.set(0)
        boom.set(withTiming(1, { duration: 700 }))
        flash.set(withSequence(withTiming(0.45, { duration: 60 }), withTiming(0, { duration: 500 })))
        shake.set(
          withSequence(
            withTiming(14, { duration: 40 }),
            withTiming(-12, { duration: 40 }),
            withTiming(8, { duration: 40 }),
            withTiming(-5, { duration: 40 }),
            withTiming(0, { duration: 40 }),
          ),
        )
        scheduleOnRN(gameOver, dodgedNow, Math.floor(t), i)
        break // two candles landing in the same frame must not end the game twice
      }
    }
    drops.set(list)
    clock.set({ t, nextSpawn, dodged: dodgedNow })
  })

  const start = () => {
    drops.set(Array.from({ length: POOL }, empty))
    clock.set({ t: 0, nextSpawn: 0.6, dodged: 0 })
    coinX.set(size.value.w / 2)
    setDodged(0)
    setPhase('playing')
    boom.set(0)
    fws.forEach((f) => f.set(0))
    playing.set(true)
  }

  const drag = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => {
      coinX.set(Math.max(COIN / 2, Math.min(size.value.w - COIN / 2, e.x)))
    })
    .onUpdate((e) => {
      coinX.set(Math.max(COIN / 2, Math.min(size.value.w - COIN / 2, e.x)))
    })

  const coin = useAnimatedStyle(() => ({
    left: coinX.value - COIN / 2,
    top: size.value.h - COIN * 2 - COIN / 2,
    opacity: boom.value > 0 ? 0 : 1, // gone once it shatters
  }))
  const shaking = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }))
  const flashing = useAnimatedStyle(() => ({ opacity: flash.value }))
  const popping = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }))
  const cheering = useAnimatedStyle(() => ({
    opacity: fws[0].value > 0 ? 1 - fws[0].value : 0,
    left: size.value.w / 2 - 60,
    top: size.value.h * 0.3,
    transform: [{ scale: 0.6 + fws[0].value * 1.4 }],
  }))
  const phewing = useAnimatedStyle(() => ({
    opacity: phew.value,
    left: phewX.value - 60,
    top: size.value.h - COIN * 2 - 70 - phew.value * 20,
  }))

  return (
    <View className="flex-1 bg-black">
      <View className="flex-row items-center px-5 py-3">
        <View className="flex-1 items-start">
          <Animated.Text className="text-2xl font-bold text-white" style={popping}>
            {dodged}
          </Animated.Text>
        </View>
        <Text className="text-neutral-500">dumps dodged · best {result.best}</Text>
      </View>
      <GestureDetector gesture={drag}>
        <Animated.View
          className="flex-1 overflow-hidden"
          style={shaking}
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout
            size.set({ w: width, h: height })
            if (phase === 'ready') coinX.set(width / 2)
          }}
        >
          {/* the price line your coin rides on */}
          <View
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: COIN * 2 - 1,
              height: 2,
              backgroundColor: '#262626',
            }}
          />
          {labels.map((l, i) => (
            <DropView drops={drops} i={i} key={i} label={l} size={size} />
          ))}
          <Animated.View
            style={[
              {
                position: 'absolute',
                width: COIN,
                height: COIN,
              },
              coin,
            ]}
          >
            <OverhangUiSolCoin colors={seekerEdition ? BRAND_GRADIENT : undefined} size={COIN} />
          </Animated.View>
          {/* The coin shatters into Solana purple and green. */}
          {SHARDS.map((a, i) => (
            <Shard
              angle={a}
              at={boomAt}
              boom={boom}
              color={seekerEdition ? BRAND_GRADIENT[i % BRAND_GRADIENT.length] : i % 2 ? SOL_GREEN : SOL_PURPLE}
              key={a}
            />
          ))}
          {fws.map((f, n) =>
            SPARKS.map((a, k) => (
              <Shard
                angle={a}
                at={fwAts[n]}
                boom={f}
                color={SPARK_COLORS[(k + n) % 4]}
                key={`${n}-${a}`}
                reach={k % 2 ? 120 : 75}
              />
            )),
          )}
          <Animated.Text
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                width: 120,
                textAlign: 'center',
                color: '#FACC15',
                fontWeight: '900',
                fontSize: 32,
              },
              cheering,
            ]}
          >
            {milestone}!
          </Animated.Text>
          <Animated.Text
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                width: 120,
                textAlign: 'center',
                color: '#22C55E',
                fontWeight: '800',
                fontSize: 16,
              },
              phewing,
            ]}
          >
            Close call!
          </Animated.Text>
          <Animated.View
            pointerEvents="none"
            style={[{ position: 'absolute', inset: 0, backgroundColor: RED }, flashing]}
          />

          {phase !== 'playing' ? (
            <View
              className="absolute inset-0 items-center justify-center gap-4 px-8"
              style={{ backgroundColor: 'rgba(0,0,0,0.8)' }}
            >
              {phase === 'ready' ? (
                <>
                  <ShellUiGradientText align="center" size={30} text="Dodge the Dump" />
                  {seekerEdition ? <ShellUiGradientBadge label="Seeker edition coin" /> : null}
                  <Text className="text-center leading-relaxed" style={{ color: '#D4D4D4' }}>
                    Top holders are selling. Drag your coin left and right to dodge their sell candles. A red stripe
                    shows where the next one lands.
                  </Text>
                </>
              ) : phase === 'paused' ? (
                <Text className="text-3xl font-bold text-white">Paused</Text>
              ) : (
                <>
                  {result.record ? (
                    <ShellUiGradientText align="center" size={36} text="New record!" />
                  ) : (
                    <Text className="text-4xl font-bold" style={{ color: RED }}>
                      REKT
                    </Text>
                  )}
                  <Text className="text-center text-lg text-white">
                    {plural(result.score, 'dump')} dodged in {result.seconds}s
                  </Text>
                  <ShellUiGradientText align="center" size={24} text={verdict(result.score)} />
                  <Text className="text-center" style={{ color: '#A3A3A3' }}>
                    Taken out by: {result.killer || 'a whale'}
                  </Text>
                </>
              )}
              <ShellUiGradientButton
                label={phase === 'ready' ? 'Play' : phase === 'paused' ? 'Resume' : 'Again'}
                onPress={phase === 'paused' ? resume : start}
                width={200}
              />
            </View>
          ) : null}
        </Animated.View>
      </GestureDetector>
    </View>
  )
}
