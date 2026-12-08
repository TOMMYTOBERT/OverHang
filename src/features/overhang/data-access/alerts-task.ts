import * as BackgroundTask from 'expo-background-task'
import * as Notifications from 'expo-notifications'
import { AndroidImportance } from 'expo-notifications'
import * as TaskManager from 'expo-task-manager'
import { createElement } from 'react'
import { Platform } from 'react-native'
import { requestWidgetUpdate } from 'react-native-android-widget'

import { checkWatch, type Watch } from './alerts-core'
import { fetchTokenData } from './use-overhang'
import { reloadWatches, saveWatches } from './watch-store'
import { OverhangWidget, WIDGET_NAME } from '../widget/overhang-widget'

export const ALERT_TASK = 'overhang-alert-check'

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})

// Checks every watched token once and posts a notification per alert. Used by the background task and while the app is open.
// Both can fire at once; they share one run so the same sale isn't notified twice.
let running: Promise<void> | null = null
export function runAlertCheck() {
  running ??= checkAll().finally(() => (running = null))
  return running
}

async function checkAll() {
  const watches = reloadWatches()
  const next: Watch[] = []
  for (const w of watches) {
    try {
      const { price, holders, trades } = await fetchTokenData(w.mint)
      const r = checkWatch(w, price, holders, trades)
      for (const a of r.alerts) {
        await Notifications.scheduleNotificationAsync({
          content: { title: a.title, body: a.body, data: { mint: a.mint } },
          trigger: null,
        })
      }
      next.push(r.next)
    } catch {
      next.push(w) // network hiccup: keep state, try again next round
    }
  }
  // Merge so a watch added or removed while we were fetching isn't lost.
  const current = reloadWatches()
  saveWatches(current.map((c) => next.find((n) => n.mint === c.mint) ?? c))
  await refreshWidget()
}

// Redraw the home-screen widget, if the user placed one.
export async function refreshWidget() {
  if (Platform.OS !== 'android') return
  await requestWidgetUpdate({
    widgetName: WIDGET_NAME,
    renderWidget: () => createElement(OverhangWidget, { watches: reloadWatches() }),
    widgetNotFound: () => {},
  }).catch(() => {})
}

TaskManager.defineTask(ALERT_TASK, async () => {
  try {
    await runAlertCheck()
    return BackgroundTask.BackgroundTaskResult.Success
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed
  }
})

// Asks for notification permission and registers the 15-minute background check (Android's minimum).
export async function enableAlerts() {
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Holder alerts',
    importance: AndroidImportance.HIGH,
  })
  const { granted } = await Notifications.requestPermissionsAsync()
  if (!granted) return false
  if (!(await TaskManager.isTaskRegisteredAsync(ALERT_TASK))) {
    await BackgroundTask.registerTaskAsync(ALERT_TASK, { minimumInterval: 15 })
  }
  return true
}
