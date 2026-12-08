import { Stack } from 'expo-router/stack'

import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiHeaderTitle } from '@/features/shell/ui/shell-ui-page-header'

export default function GameLayout() {
  const { navigationHeaderOptions } = useTheme()

  return (
    <Stack screenOptions={navigationHeaderOptions}>
      <Stack.Screen
        name="index"
        options={{
          headerTitle: () => <ShellUiHeaderTitle icon="game-controller" title="Dodge the Dump" />,
          title: 'Dodge the Dump',
        }}
      />
    </Stack>
  )
}
