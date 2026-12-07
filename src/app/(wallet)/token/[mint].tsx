import { useLocalSearchParams } from 'expo-router'

import { OverhangFeatureToken } from '@/features/overhang/overhang-feature-token'

export default function TokenScreen() {
  const { mint } = useLocalSearchParams<{ mint: string }>()
  return <OverhangFeatureToken mint={mint} />
}
