import type { WidgetTaskHandlerProps } from 'react-native-android-widget'

import { runAlertCheck } from '../data-access/alerts-task'
import { reloadWatches } from '../data-access/watch-store'
import { OverhangWidget } from './overhang-widget'

// Runs headless when Android asks the widget to draw. On the periodic update (every 30 min) it also runs the alert check.
export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  switch (props.widgetAction) {
    case 'WIDGET_UPDATE':
      try {
        await runAlertCheck()
      } catch {
        // offline: draw what we have
      }
      props.renderWidget(<OverhangWidget watches={reloadWatches()} />)
      break
    case 'WIDGET_ADDED':
    case 'WIDGET_RESIZED':
      props.renderWidget(<OverhangWidget watches={reloadWatches()} />)
      break
    default:
      break
  }
}
