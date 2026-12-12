// GeckoTerminal (CoinGecko Onchain API) public client.
//
// The app only ever talks to a base URL, never with an embedded API key:
// - production: https://api.geckoterminal.com/api/v2 (free public tier)
// - development: EXPO_PUBLIC_GT_API_BASE can point at a local proxy that
//   forwards to GeckoTerminal (used when the device network cannot reach
//   the API directly). When the CoinGecko Analyst key arrives it will live
//   only in that proxy, never in the app bundle or this repo.

const API_BASE = process.env.EXPO_PUBLIC_GT_API_BASE ?? 'https://api.geckoterminal.com/api/v2'

export interface GtToken {
  address: string
  name: string
  symbol: string
  imageUrl?: string
  coingeckoCoinId?: string
}

export interface GtPool {
  address: string
  name: string
  createdAt: string
  baseTokenPriceUsd: number
  fdvUsd: number
  marketCapUsd?: number
  reserveInUsd: number
  volumeUsdH1: number
  volumeUsdH24: number
  priceChangeH1: number
  priceChangeH24: number
  buysH1: number
  sellsH1: number
  buysH24: number
  sellsH24: number
  dexId: string
  baseToken: GtToken
  quoteSymbol: string
}

type Raw = Record<string, any>

// GeckoTerminal sometimes returns HTML-escaped names (e.g. "Fiona &amp; Punch");
// decode entities so they render as plain text.
function decodeEntities(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

function num(value: unknown): number {
  const n = typeof value === 'string' ? parseFloat(value) : (value as number)
  return Number.isFinite(n) ? n : 0
}

function parseToken(raw: Raw): GtToken {
  const a = raw.attributes ?? {}
  return {
    address: a.address ?? '',
    name: decodeEntities(a.name) || 'Unknown',
    symbol: decodeEntities(a.symbol) || '?',
    imageUrl: a.image_url ?? undefined,
    coingeckoCoinId: a.coingecko_coin_id ?? undefined,
  }
}

function parsePool(raw: Raw, tokensById: Map<string, GtToken>): GtPool {
  const a = raw.attributes ?? {}
  const rel = raw.relationships ?? {}
  const baseRef = rel.base_token?.data ?? {}
  const baseToken = tokensById.get(baseRef.id) ?? {
    address: (baseRef.id ?? '').replace('solana_', ''),
    name: 'Unknown',
    symbol: '?',
  }
  const quoteRef = rel.quote_token?.data ?? {}
  const quoteToken = tokensById.get(quoteRef.id)
  const txH1 = a.transactions?.h1 ?? {}
  const txH24 = a.transactions?.h24 ?? {}
  return {
    address: a.address ?? '',
    name: decodeEntities(a.name),
    createdAt: a.pool_created_at ?? '',
    baseTokenPriceUsd: num(a.base_token_price_usd),
    fdvUsd: num(a.fdv_usd),
    marketCapUsd: a.market_cap_usd != null ? num(a.market_cap_usd) : undefined,
    reserveInUsd: num(a.reserve_in_usd),
    volumeUsdH1: num(a.volume_usd?.h1),
    volumeUsdH24: num(a.volume_usd?.h24),
    priceChangeH1: num(a.price_change_percentage?.h1),
    priceChangeH24: num(a.price_change_percentage?.h24),
    buysH1: num(txH1.buys),
    sellsH1: num(txH1.sells),
    buysH24: num(txH24.buys),
    sellsH24: num(txH24.sells),
    dexId: rel.dex?.data?.id ?? '',
    baseToken,
    quoteSymbol: quoteToken?.symbol || 'SOL',
  }
}

function parsePoolList(json: Raw): GtPool[] {
  const tokensById = new Map<string, GtToken>()
  for (const inc of json.included ?? []) {
    if (inc.type === 'token') tokensById.set(inc.id, parseToken(inc))
  }
  return (json.data ?? []).map((p: Raw) => parsePool(p, tokensById))
}

const REQUEST_TIMEOUT_MS = 15_000

function describeStatus(status: number): string {
  if (status === 429) return 'GeckoTerminal rate limit reached (free tier) — pull to refresh in a minute.'
  if (status === 404) return 'This pool is no longer listed on GeckoTerminal.'
  if (status === 401 || status === 403) return `GeckoTerminal rejected the request (${status}).`
  return `GeckoTerminal request failed: ${status}`
}

async function getJson(path: string): Promise<Raw> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { Accept: 'application/json;version=20230302' },
      signal: controller.signal,
    })
    if (!res.ok) throw new Error(describeStatus(res.status))
    return (await res.json()) as Raw
  } catch (error) {
    if (controller.signal.aborted) throw new Error('Request timed out — check your connection.')
    if (error instanceof TypeError) throw new Error('Network request failed — check your connection.')
    throw error
  } finally {
    clearTimeout(timeout)
  }
}

const INCLUDE = 'include=base_token,quote_token,dex'

export async function fetchNewPools(page = 1): Promise<GtPool[]> {
  return parsePoolList(await getJson(`/networks/solana/new_pools?${INCLUDE}&page=${page}`))
}

export async function fetchTrendingPools(page = 1): Promise<GtPool[]> {
  return parsePoolList(await getJson(`/networks/solana/trending_pools?${INCLUDE}&page=${page}`))
}

export async function fetchPool(poolAddress: string): Promise<GtPool> {
  const json = await getJson(`/networks/solana/pools/${poolAddress}?${INCLUDE}`)
  const tokensById = new Map<string, GtToken>()
  for (const inc of json.included ?? []) {
    if (inc.type === 'token') tokensById.set(inc.id, parseToken(inc))
  }
  return parsePool(json.data ?? {}, tokensById)
}

export async function fetchTokenPools(tokenAddress: string): Promise<GtPool[]> {
  return parsePoolList(await getJson(`/networks/solana/tokens/${tokenAddress}/pools?${INCLUDE}`))
}

export interface GtTopHolder {
  address: string
  percentage: number
}

// Holder data is not part of the free public tier, so any failure (402/403 on
// an unentitled plan, rate limit, network) resolves to null and the caller
// hides the factor instead of guessing.
export async function fetchTopHolders(tokenAddress: string): Promise<GtTopHolder[] | null> {
  let json: Raw
  try {
    json = await getJson(`/networks/solana/tokens/${tokenAddress}/top_holders`)
  } catch {
    return null
  }
  const holders: GtTopHolder[] = []
  for (const raw of json.data ?? []) {
    const a = (raw as Raw).attributes ?? {}
    const percentage = num(a.percentage)
    if (!Number.isFinite(percentage) || percentage <= 0) continue
    holders.push({ address: a.address ?? '', percentage })
  }
  return holders.length > 0 ? holders.slice(0, 10) : null
}

export function poolAgeMs(pool: GtPool, now = Date.now()): number {
  const created = Date.parse(pool.createdAt)
  return Number.isFinite(created) ? Math.max(0, now - created) : 0
}

export function formatAge(ms: number): string {
  const minutes = Math.floor(ms / 60000)
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 48) return `${hours}h`
  const days = Math.floor(hours / 24)
  return `${days}d`
}

export function formatUsd(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '$0'
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`
  return `$${value.toFixed(2)}`
}

export function formatPrice(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '$0'
  if (value >= 1) return `$${value.toFixed(4)}`
  if (value >= 0.0001) return `$${value.toFixed(6)}`
  return `$${value.toExponential(2)}`
}
