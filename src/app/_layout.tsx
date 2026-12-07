import '../global.css'

import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router/js-tabs'
import { AppProviders } from '@/features/core/data-access/app-providers'
// Importing defines the background task; it must happen at startup, outside React.
import '@/features/overhang/data-access/alerts-task'
import { useAlerts } from '@/features/overhang/data-access/use-alerts'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { Uniwind } from 'uniwind'

// Overhang is designed dark-only (black terminal look).
Uniwind.setTheme('dark')

export default function Layout() {
  return (
    <AppProviders>
      <AppTabs />
    </AppProviders>
  )
}

function AppTabs() {
  const { backgroundColor, isDark, mutedColor, tintColor } = useTheme()
  useAlerts()

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor },
        tabBarActiveTintColor: tintColor,
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: mutedColor,
        tabBarStyle: {
          backgroundColor,
          borderTopColor: isDark ? '#1A1A1A' : '#E5E7EB',
        },
      }}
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
        name="tools"
        options={{
          href: null,
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'construct' : 'construct-outline'} size={size} />
          ),
          title: 'Tools',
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
