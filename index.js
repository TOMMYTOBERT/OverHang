// index.js
import './polyfill'
import { registerWidgetTaskHandler } from 'react-native-android-widget'

import { widgetTaskHandler } from './src/features/overhang/widget/widget-task-handler'

registerWidgetTaskHandler(widgetTaskHandler)
// expo-router must be imported last (react-native-android-widget docs)
import 'expo-router/entry'
