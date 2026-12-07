import { cn } from 'heroui-native/utils'
import { type ComponentRef, type PropsWithChildren, type RefObject, useEffect, useRef, useState } from 'react'
import { Keyboard, ScrollView, TextInput, View } from 'react-native'

type ShellUiPageProps = PropsWithChildren<{
  centered?: boolean
  contentClassName?: string
  contentContainerClassName?: string
}>

// Edge-to-edge Android no longer resizes the screen for the keyboard, so the page makes room itself
// and scrolls the focused input above the keyboard.
type ScrollRef = ComponentRef<typeof ScrollView>

function useKeyboardRoom(scroll: RefObject<ScrollRef | null>) {
  const [kb, setKb] = useState({ height: 0, top: 0 })
  const offset = useRef(0)
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) =>
      setKb({ height: e.endCoordinates.height, top: e.endCoordinates.screenY }),
    )
    const hide = Keyboard.addListener('keyboardDidHide', () => setKb({ height: 0, top: 0 }))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])
  // Once the extra room is laid out, scroll by exactly how far the focused input sits under the keyboard.
  useEffect(() => {
    if (!kb.height) return
    const t = setTimeout(() => {
      TextInput.State.currentlyFocusedInput()?.measureInWindow((_x, y, _w, h) => {
        const overlap = y + h + 24 - kb.top
        if (overlap > 0) scroll.current?.scrollTo({ y: offset.current + overlap, animated: true })
      })
    }, 60)
    return () => clearTimeout(t)
  }, [kb, scroll])
  return { room: kb.height, onScroll: (y: number) => (offset.current = y) }
}

export function ShellUiPage({ centered, contentClassName, contentContainerClassName, children }: ShellUiPageProps) {
  const scroll = useRef<ScrollRef>(null)
  const { room, onScroll } = useKeyboardRoom(scroll)
  return (
    <ScrollView
      className="flex-1 bg-white dark:bg-black"
      contentContainerStyle={{ flexGrow: 1 }}
      contentContainerClassName={cn(
        'gap-6 px-4 py-2',
        {
          'flex-grow justify-center ': centered,
        },
        contentContainerClassName,
      )}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      onScroll={(e) => onScroll(e.nativeEvent.contentOffset.y)}
      scrollEventThrottle={32}
      ref={scroll}
    >
      <View className={cn('gap-6', contentClassName)}>{children}</View>
      {/* A spacer, not paddingBottom: the py-2 class would override the padding. */}
      <View style={{ height: room }} />
    </ScrollView>
  )
}
