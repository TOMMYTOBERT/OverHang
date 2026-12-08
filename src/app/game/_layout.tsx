import { Stack } from 'expo-router/stack'

import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiHeaderTitle } from '@/features/shell/ui/shell-ui-page-header'

export default function GameLayout() {
  const { foregroundColor, navigationHeaderOptions, tintColor } = useTheme()

  return (
    <Stack screenOptions={navigationHeaderOptions}>
      <Stack.Screen
        name="index"
        options={{
          headerTitle: () => (
            <ShellUiHeaderTitle
              foregroundColor={foregroundColor}
              icon="game-controller-outline"
              tintColor={tintColor}
              title="Dodge the Dump"
            />
          ),
          title: 'Dodge the Dump',
        }}
      />
    </Stack>
  )
}
