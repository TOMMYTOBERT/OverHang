import { FlexWidget, TextWidget } from 'react-native-android-widget'

import type { Watch } from '../data-access/alerts-core'

export const WIDGET_NAME = 'Holders'
const MAX_ROWS = 4

const ago = (iso?: string) => {
  if (!iso) return ''
  const m = Math.round((Date.now() - Date.parse(iso)) / 60_000)
  return m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`
}

// Home-screen widget: your watched tokens and the latest top-holder alert for each. No hooks allowed here.
export function OverhangWidget({ watches }: { watches: Watch[] }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#111111',
        borderRadius: 20,
        padding: 14,
        flexDirection: 'column',
        flexGap: 6,
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', justifyContent: 'space-between' }}>
        <TextWidget style={{ fontSize: 13, color: '#F97316', fontWeight: 'bold' }} text="OVERHANG · top holders" />
        <TextWidget style={{ fontSize: 10, color: '#737373' }} text="Data: CoinGecko" />
      </FlexWidget>
      {watches.length === 0 ? (
        <TextWidget
          style={{ fontSize: 13, color: '#A3A3A3' }}
          text="Watch a token in the app to see holder moves here."
        />
      ) : null}
      {watches.slice(0, MAX_ROWS).map((w) => (
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: `overhang://token/${w.mint}` }}
          key={w.mint}
          style={{ flexDirection: 'row', width: 'match_parent', flexGap: 8 }}
        >
          <TextWidget style={{ fontSize: 14, color: '#FFFFFF', fontWeight: 'bold' }} text={w.symbol} />
          <TextWidget
            maxLines={1}
            style={{ fontSize: 13, color: w.lastAlert ? '#FCA5A5' : '#A3A3A3' }}
            text={w.lastAlert ? `${w.lastAlert} · ${ago(w.lastAlertAt)}` : 'quiet'}
            truncate="END"
          />
        </FlexWidget>
      ))}
    </FlexWidget>
  )
}
