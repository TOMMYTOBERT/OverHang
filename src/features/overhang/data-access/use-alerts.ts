import { useStore } from '@nanostores/react'
import * as Notifications from 'expo-notifications'
import { router } from 'expo-router'
import { useEffect } from 'react'

import { runAlertCheck } from './alerts-task'
import { $watches } from './watch-store'

const FOREGROUND_CHECK_MS = 2 * 60_000

// App-level: open the token when a notification is tapped, and check more often while the app is open.
export function useAlerts() {
  const response = Notifications.useLastNotificationResponse()
  const hasWatches = useStore($watches).length > 0

  useEffect(() => {
    const mint = response?.notification.request.content.data?.mint
    if (typeof mint === 'string') router.push({ pathname: '/token/[mint]', params: { mint } })
  }, [response])

  useEffect(() => {
    if (!hasWatches) return
    const id = setInterval(() => void runAlertCheck(), FOREGROUND_CHECK_MS)
    return () => clearInterval(id)
  }, [hasWatches])
}
