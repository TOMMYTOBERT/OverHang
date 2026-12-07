import { useLocalSearchParams } from 'expo-router'

import { OverhangFeatureHolder } from '@/features/overhang/overhang-feature-holder'

export default function HolderScreen() {
  const { address, mint } = useLocalSearchParams<{ address: string; mint: string }>()
  return <OverhangFeatureHolder address={address} mint={mint} />
}
