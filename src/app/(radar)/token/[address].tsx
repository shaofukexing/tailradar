import { useLocalSearchParams } from 'expo-router'

import { RadarFeatureDetail } from '@/features/radar/radar-feature-detail'

export default function TokenDetail() {
  const { address } = useLocalSearchParams<{ address: string }>()
  return <RadarFeatureDetail poolAddress={address ?? ''} />
}
