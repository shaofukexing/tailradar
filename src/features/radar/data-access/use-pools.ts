import { useQueries, useQuery } from '@tanstack/react-query'

import { fetchNewPools, fetchPool, fetchTrendingPools } from './gecko-api'

export type FeedKind = 'new' | 'trending'

// The free GeckoTerminal tier allows ~30 calls/min, so the watchlist view only
// refreshes this many starred pools at a time.
export const WATCHLIST_FETCH_LIMIT = 10

export function usePools(kind: FeedKind) {
  return useQuery({
    queryKey: ['radar', 'pools', kind],
    queryFn: () => (kind === 'new' ? fetchNewPools() : fetchTrendingPools()),
    // The free GeckoTerminal tier allows ~30 calls/min; one retry keeps a
    // rate-limited screen from burning the rest of the budget.
    retry: 1,
    staleTime: 30_000,
    refetchInterval: 60_000,
  })
}

export function usePool(poolAddress: string) {
  return useQuery({
    queryKey: ['radar', 'pool', poolAddress],
    queryFn: () => fetchPool(poolAddress),
    enabled: poolAddress.length > 0,
    retry: 1,
    staleTime: 30_000,
  })
}

// Starred pools are fetched one by one so the watchlist keeps working after a
// restart, when the pool has long left the "new pools" feed.
export function useWatchedPools(addresses: string[]) {
  return useQueries({
    queries: addresses.slice(0, WATCHLIST_FETCH_LIMIT).map((address) => ({
      queryKey: ['radar', 'pool', address],
      queryFn: () => fetchPool(address),
      retry: 0,
      staleTime: 60_000,
    })),
  })
}
