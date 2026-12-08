import { useLocalSearchParams } from 'expo-router'

import { isAddress } from '@/features/overhang/data-access/overhang-core'
import { OverhangFeatureToken } from '@/features/overhang/overhang-feature-token'
import { OverhangUiBadLink } from '@/features/overhang/ui/overhang-ui'

export default function TokenScreen() {
  const { mint } = useLocalSearchParams<{ mint: string }>()
  // overhang://token/... links can come from anywhere; only a real address goes on to the API and the sell buttons.
  if (!isAddress(mint)) return <OverhangUiBadLink />
  return <OverhangFeatureToken mint={mint} />
}
