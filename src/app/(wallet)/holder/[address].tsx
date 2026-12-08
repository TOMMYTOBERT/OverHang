import { useLocalSearchParams } from 'expo-router'

import { isAddress } from '@/features/overhang/data-access/overhang-core'
import { OverhangFeatureHolder } from '@/features/overhang/overhang-feature-holder'
import { OverhangUiBadLink } from '@/features/overhang/ui/overhang-ui'

export default function HolderScreen() {
  const { address, mint } = useLocalSearchParams<{ address: string; mint: string }>()
  // Same guard as the token screen: links from outside the app can carry anything.
  if (!isAddress(address) || !isAddress(mint)) return <OverhangUiBadLink />
  return <OverhangFeatureHolder address={address} mint={mint} />
}
