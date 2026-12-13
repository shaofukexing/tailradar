// Raw JSON-RPC helpers against the public Solana mainnet endpoint.
//
// The radar needs two on-chain reads that no market API exposes: the mint
// account authorities (the classic rug vector) and the token accounts of a
// wallet. Plain fetch keeps this dependency-free, and every shape coming back
// from the RPC is validated here so callers only ever see clean types — a
// malformed or missing account degrades to `null` instead of crashing a screen.

const MAINNET_RPC_URL = 'https://api.mainnet-beta.solana.com'
const REQUEST_TIMEOUT_MS = 12_000

export const TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
export const TOKEN_2022_PROGRAM_ID = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'

interface JsonRpcResponse {
  error?: { code?: number; message?: string }
  result?: unknown
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return null
  }
  return value as Record<string, unknown>
}

async function rpc(method: string, params: unknown[]): Promise<unknown> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const res = await fetch(MAINNET_RPC_URL, {
      body: JSON.stringify({ id: 1, jsonrpc: '2.0', method, params }),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
      signal: controller.signal,
    })
    if (!res.ok) throw new Error(`Solana RPC request failed: ${res.status}`)
    const json = (await res.json()) as JsonRpcResponse
    if (json.error) throw new Error(json.error.message ?? 'Solana RPC returned an error.')
    if (json.result === undefined) throw new Error('Solana RPC returned no result.')
    return json.result
  } catch (error) {
    if (controller.signal.aborted) throw new Error('Solana RPC request timed out — check your connection.')
    if (error instanceof TypeError) throw new Error('Network request failed — check your connection.')
    throw error
  } finally {
    clearTimeout(timeout)
  }
}

export interface MintAuthorities {
  decimals: number
  freezeAuthority: string | null
  mintAuthority: string | null
  supply: string
}

// Returns null when the address is not an SPL mint account (or the account is
// gone), which the UI reports as "unknown" rather than as a clean bill.
export async function fetchMintAuthorities(mintAddress: string): Promise<MintAuthorities | null> {
  const result = await rpc('getAccountInfo', [mintAddress, { commitment: 'confirmed', encoding: 'jsonParsed' }])
  const value = asRecord(asRecord(result)?.value)
  const parsed = asRecord(asRecord(value?.data)?.parsed)
  const info = asRecord(parsed?.info)
  if (!info || !('mintAuthority' in info) || !('freezeAuthority' in info)) {
    return null
  }
  return {
    decimals: typeof info.decimals === 'number' ? info.decimals : 0,
    freezeAuthority: typeof info.freezeAuthority === 'string' ? info.freezeAuthority : null,
    mintAuthority: typeof info.mintAuthority === 'string' ? info.mintAuthority : null,
    supply: typeof info.supply === 'string' ? info.supply : '0',
  }
}

export interface TokenHolding {
  amount: string
  decimals: number
  mint: string
}

async function fetchHoldingsForProgram(ownerAddress: string, programId: string): Promise<TokenHolding[]> {
  const result = await rpc('getTokenAccountsByOwner', [
    ownerAddress,
    { programId },
    { commitment: 'confirmed', encoding: 'jsonParsed' },
  ])
  const value = asRecord(result)?.value
  if (!Array.isArray(value)) return []

  const holdings: TokenHolding[] = []
  for (const entry of value) {
    const account = asRecord(asRecord(entry)?.account)
    const info = asRecord(asRecord(asRecord(account?.data)?.parsed)?.info)
    const tokenAmount = asRecord(info?.tokenAmount)
    const mint = info?.mint
    const amount = tokenAmount?.uiAmountString ?? tokenAmount?.amount
    if (typeof mint !== 'string' || typeof amount !== 'string') continue
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) continue
    holdings.push({
      amount,
      decimals: typeof tokenAmount?.decimals === 'number' ? tokenAmount.decimals : 0,
      mint,
    })
  }
  return holdings
}

// Reads both token programs; a single unavailable program (the public RPC
// rate-limits aggressively) must not hide the holdings of the other one.
export async function fetchTokenHoldings(ownerAddress: string): Promise<TokenHolding[]> {
  const results = await Promise.allSettled([
    fetchHoldingsForProgram(ownerAddress, TOKEN_PROGRAM_ID),
    fetchHoldingsForProgram(ownerAddress, TOKEN_2022_PROGRAM_ID),
  ])
  if (results.every((result) => result.status === 'rejected')) {
    throw new Error('Could not read token accounts from Solana mainnet.')
  }
  const holdings = results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []))
  return holdings.sort((a, b) => Number(b.amount) - Number(a.amount))
}

export interface CreatorReputation {
  creator: string
  walletAgeDays: number | null
  recentTxCount: number
  cappedHistory: boolean
}

// Creator reputation MVP: the mint authority is the closest on-chain proxy
// for the deployer. We read its signature history (public RPC, capped at
// 1000) to estimate wallet age — a brand-new deployer wallet is a classic
// serial-rug setup. When authority is revoked or history is unreadable we
// return null and the factor degrades to "unknown", never a guessed pass.
export async function fetchCreatorReputation(
  mintAuthority: string | null,
): Promise<CreatorReputation | null> {
  if (!mintAuthority) return null
  try {
    const result = await rpc('getSignaturesForAddress', [mintAuthority, { limit: 1000 }])
    if (!Array.isArray(result) || result.length === 0) return null
    const times = result
      .map((entry) => asRecord(entry)?.blockTime)
      .filter((t): t is number => typeof t === 'number')
    if (times.length === 0) return null
    const oldest = Math.min(...times)
    return {
      creator: mintAuthority,
      walletAgeDays: Math.max(0, (Date.now() / 1000 - oldest) / 86400),
      recentTxCount: result.length,
      cappedHistory: result.length >= 1000,
    }
  } catch {
    return null
  }
}
