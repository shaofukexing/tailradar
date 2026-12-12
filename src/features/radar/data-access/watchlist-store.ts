import { useStore } from '@nanostores/react'
import { atom } from 'nanostores'

import { storage } from '@/features/cluster/data-access/create-cluster-props'
import { createMmkvCache } from '@/features/cluster/data-access/mmkv-cache'

const WATCHLIST_STORAGE_KEY = 'tailradar:watchlist'

const cache = createMmkvCache<string[]>({ storage, storageKey: WATCHLIST_STORAGE_KEY })

function loadWatchlist(): string[] {
  const cached = cache.get()
  return Array.isArray(cached) ? cached.filter((item): item is string => typeof item === 'string') : []
}

const $watchlist = atom<string[]>(loadWatchlist())

export function toggleWatchlist(poolAddress: string) {
  const current = $watchlist.get()
  const next = current.includes(poolAddress)
    ? current.filter((address) => address !== poolAddress)
    : [poolAddress, ...current]
  cache.set(next)
  $watchlist.set(next)
}

export function useWatchlist() {
  const addresses = useStore($watchlist)

  return {
    addresses,
    isWatched: (poolAddress: string) => addresses.includes(poolAddress),
    toggle: toggleWatchlist,
  }
}
