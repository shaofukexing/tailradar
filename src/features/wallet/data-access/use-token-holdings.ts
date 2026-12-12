import type { Address } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'

import { fetchTokenHoldings } from '@/features/radar/data-access/solana-rpc'

// Holdings always come from Solana mainnet: the radar scores mainnet pools, so
// a devnet token account would have nothing to open.
export function useTokenHoldings(owner: Address) {
  return useQuery({
    queryFn: () => fetchTokenHoldings(owner),
    queryKey: ['token-holdings', owner],
    retry: 1,
    staleTime: 60_000,
  })
}
