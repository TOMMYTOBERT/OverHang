import '../global.css'

import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router/js-tabs'
import { AppProviders } from '@/features/core/data-access/app-providers'
// Importing defines the background task; it must happen at startup, outside React.
import '@/features/overhang/data-access/alerts-task'
import { useAlerts } from '@/features/overhang/data-access/use-alerts'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { FONT_FILES } from '@/features/shell/ui/fonts'
import { ShellUiTabBar } from '@/features/shell/ui/shell-ui-tab-bar'
import { useFonts } from 'expo-font'
import { Uniwind } from 'uniwind'

// Overhang is designed dark-only (black terminal look).
Uniwind.setTheme('dark')

export default function Layout() {
  // The wordmark and label fonts ship with the app; wait for them so nothing flashes in the system font.
  const [fontsLoaded, fontError] = useFonts(FONT_FILES)
  if (!fontsLoaded && !fontError) return null // on error, carry on in the system font
  return (
    <AppProviders>
      <AppTabs />
    </AppProviders>
  )
}

function AppTabs() {
  const { backgroundColor } = useTheme()
  useAlerts()

  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor } }}
      tabBar={(props) => <ShellUiTabBar {...props} />}
    >
      <Tabs.Screen
        name="(wallet)"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'layers' : 'layers-outline'} size={size} />
          ),
          title: 'Overhang',
        }}
      />
      <Tabs.Screen
        name="game"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              color={color as string}
              name={focused ? 'game-controller' : 'game-controller-outline'}
              size={size}
            />
          ),
          title: 'Game',
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'settings' : 'settings-outline'} size={size} />
          ),
          title: 'Settings',
        }}
      />
    </Tabs>
  )
}
