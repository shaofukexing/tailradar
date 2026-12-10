import { useQuery } from '@tanstack/react-query'

import { fetchNewPools, fetchPool, fetchTrendingPools } from './gecko-api'

export type FeedKind = 'new' | 'trending'

export function usePools(kind: FeedKind) {
  return useQuery({
    queryKey: ['radar', 'pools', kind],
    queryFn: () => (kind === 'new' ? fetchNewPools() : fetchTrendingPools()),
    staleTime: 30_000,
    refetchInterval: 60_000,
  })
}

export function usePool(poolAddress: string) {
  return useQuery({
    queryKey: ['radar', 'pool', poolAddress],
    queryFn: () => fetchPool(poolAddress),
    enabled: poolAddress.length > 0,
    staleTime: 30_000,
  })
}
