import { useQuery } from '@tanstack/react-query'

import { fetchTopHolders } from './gecko-api'
import { fetchCreatorReputation, fetchMintAuthorities } from './solana-rpc'

// Both checks are best-effort: a failure resolves to "unknown" in the risk
// report instead of retrying into the public RPC / free API rate limits.

export function useMintAuthorities(mintAddress: string) {
  return useQuery({
    queryKey: ['radar', 'mint-authorities', mintAddress],
    queryFn: () => fetchMintAuthorities(mintAddress),
    enabled: mintAddress.length > 0,
    retry: 0,
    staleTime: 5 * 60_000,
  })
}

export function useTopHolders(tokenAddress: string) {
  return useQuery({
    queryKey: ['radar', 'top-holders', tokenAddress],
    queryFn: () => fetchTopHolders(tokenAddress),
    enabled: tokenAddress.length > 0,
    retry: 0,
    staleTime: 5 * 60_000,
  })
}

export function useCreatorReputation(mintAuthority: string | null | undefined) {
  return useQuery({
    queryKey: ['radar', 'creator-reputation', mintAuthority ?? ''],
    queryFn: () => fetchCreatorReputation(mintAuthority ?? null),
    enabled: !!mintAuthority,
    retry: 0,
    staleTime: 5 * 60_000,
  })
}
