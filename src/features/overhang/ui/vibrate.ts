import { PermissionsAndroid, Vibration } from 'react-native'

// Vibrating without the VIBRATE permission crashes on Android; builds before 1.3.0 don't have it.
let canVibrate = false
void PermissionsAndroid.check('android.permission.VIBRATE' as Parameters<typeof PermissionsAndroid.check>[0])
  .then((ok) => (canVibrate = ok))
  .catch(() => {})

export const vibrate = (ms: number) => canVibrate && Vibration.vibrate(ms)
