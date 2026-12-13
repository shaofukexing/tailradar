import { poolAgeMs, type GtPool, type GtTopHolder } from './gecko-api'
import type { CreatorReputation, MintAuthorities } from './solana-rpc'

// TailRadar risk score v3 — six market factors from the free GeckoTerminal pool
// data, plus two on-chain checks: mint/freeze authority (Solana mainnet RPC)
// and holder concentration (GeckoTerminal top holders, hidden when the tier
// does not expose it).
//
// Score is 0-100 where higher means "safer to touch", normalised over the
// checks that actually returned data — an unavailable check is never scored as
// a pass. Most brand-new pools SHOULD score yellow/red; that is the product
// working as intended.

export type RiskBand = 'green' | 'yellow' | 'red'

export interface RiskFactor {
  key: string
  label: string
  score: number
  max: number
  note: string
}

export interface RiskResult {
  total: number
  band: RiskBand
  label: string
  availableMax: number
  factors: RiskFactor[]
  unknowns: RiskFactor[]
}

export interface RiskExtras {
  authorities?: MintAuthorities | null
  holders?: GtTopHolder[] | null
  creator?: CreatorReputation | null
}

const HOUR = 3600_000
const DAY = 24 * HOUR

function scoreAuthorities(authorities: MintAuthorities): RiskFactor {
  const mintRevoked = authorities.mintAuthority === null
  const freezeRevoked = authorities.freezeAuthority === null
  const score = mintRevoked && freezeRevoked ? 20 : mintRevoked ? 10 : freezeRevoked ? 5 : 2
  const note =
    mintRevoked && freezeRevoked
      ? 'Mint and freeze authority are both revoked — supply is fixed and nobody can freeze your account'
      : mintRevoked
        ? 'Supply is fixed, but a freeze authority can still lock holders out'
        : freezeRevoked
          ? 'The mint authority can still print new supply at will'
          : 'The deployer can still mint new supply and freeze holders — the classic rug setup'
  return { key: 'authorities', label: 'Mint / freeze authority', score, max: 20, note }
}

function scoreHolders(holders: GtTopHolder[]): RiskFactor {
  const top = holders.slice(0, 10)
  const share = top.reduce((sum, holder) => sum + holder.percentage, 0)
  const score = share <= 20 ? 15 : share <= 35 ? 11 : share <= 50 ? 7 : share <= 70 ? 3 : 1
  const note =
    share <= 35
      ? `The top ${top.length} wallets hold ${share.toFixed(0)}% of supply — no single group controls it`
      : `The top ${top.length} wallets hold ${share.toFixed(0)}% of supply — a few sellers can crash the price`
  return { key: 'holders', label: 'Holder concentration', score, max: 15, note }
}

export function scorePool(pool: GtPool, extras: RiskExtras = {}, now = Date.now()): RiskResult {
  const factors: RiskFactor[] = []
  const unknowns: RiskFactor[] = []

  // Liquidity depth (max 25)
  const liq = pool.reserveInUsd
  const liqScore = liq >= 500_000 ? 25 : liq >= 100_000 ? 20 : liq >= 25_000 ? 14 : liq >= 5_000 ? 8 : liq >= 1_000 ? 4 : 1
  factors.push({
    key: 'liquidity',
    label: 'Liquidity',
    score: liqScore,
    max: 25,
    note: liq >= 25_000 ? 'Pool is deep enough to exit' : 'Thin pool — hard to exit, easy to move',
  })

  // Pool age (max 20)
  const age = poolAgeMs(pool, now)
  const ageScore = age >= 30 * DAY ? 20 : age >= 7 * DAY ? 16 : age >= DAY ? 11 : age >= 6 * HOUR ? 7 : age >= HOUR ? 4 : 1
  factors.push({
    key: 'age',
    label: 'Pool age',
    score: ageScore,
    max: 20,
    note: age >= DAY ? 'Survived its first day' : 'Brand new pool — highest rug window',
  })

  // Order flow balance, last hour (max 15)
  const txTotal = pool.buysH1 + pool.sellsH1
  const buyRatio = txTotal > 0 ? pool.buysH1 / txTotal : 0.5
  const flowScore =
    txTotal < 5 ? 5 : buyRatio >= 0.4 && buyRatio <= 0.65 ? 15 : buyRatio < 0.3 ? 3 : buyRatio > 0.85 ? 6 : 10
  factors.push({
    key: 'flow',
    label: 'Buy/sell balance (1h)',
    score: flowScore,
    max: 15,
    note:
      txTotal < 5
        ? 'Almost no trades in the last hour'
        : buyRatio < 0.3
          ? 'Sells dominate — dump pressure'
          : buyRatio > 0.85
            ? 'One-sided buying — hype or wash trading'
            : 'Two-sided flow looks organic',
  })

  // Volume vs liquidity (max 15)
  const turnover = liq > 0 ? pool.volumeUsdH24 / liq : 0
  const turnoverScore = turnover >= 0.1 && turnover <= 3 ? 15 : turnover > 10 ? 5 : turnover < 0.01 ? 6 : 10
  factors.push({
    key: 'turnover',
    label: 'Volume health (24h)',
    score: turnoverScore,
    max: 15,
    note:
      turnover > 10
        ? 'Volume dwarfs liquidity — churn/wash risk'
        : turnover < 0.01
          ? 'Near-zero volume — dead or illiquid'
          : 'Volume is proportionate to liquidity',
  })

  // Short-term volatility (max 15)
  const move = Math.abs(pool.priceChangeH1)
  const volScore = move <= 10 ? 15 : move <= 30 ? 10 : move <= 60 ? 6 : 2
  factors.push({
    key: 'volatility',
    label: 'Volatility (1h)',
    score: volScore,
    max: 15,
    note: move > 60 ? 'Violent 1h price swing' : move > 30 ? 'Sharp 1h move' : 'Price action is comparatively calm',
  })

  // Size / market presence (max 10)
  const fdv = pool.fdvUsd
  const sizeScore = fdv >= 1_000_000 ? 10 : fdv >= 100_000 ? 7 : fdv >= 10_000 ? 4 : 2
  factors.push({
    key: 'size',
    label: 'Market size (FDV)',
    score: sizeScore,
    max: 10,
    note: fdv >= 100_000 ? 'Has reached a meaningful size' : 'Micro-cap — trivial to manipulate',
  })

  // On-chain: mint / freeze authority (max 20)
  if (extras.authorities) {
    factors.push(scoreAuthorities(extras.authorities))
  } else {
    unknowns.push({
      key: 'authorities',
      label: 'Mint / freeze authority',
      score: 0,
      max: 20,
      note: 'Unknown — the mint account could not be read from Solana mainnet, so this check is not scored',
    })
  }

  // Holder concentration (max 15) — hidden entirely when the API tier does not
  // return holder data, because an unknown here is not a risk signal.
  if (extras.holders && extras.holders.length > 0) {
    factors.push(scoreHolders(extras.holders))
  }

  // Creator reputation (max 15) — deployer wallet age from on-chain history.
  // A serial rugger cycles fresh wallets; an aged deployer is harder to fake.
  let creatorCap = 100
  if (extras.creator && extras.creator.walletAgeDays !== null) {
    const days = extras.creator.walletAgeDays
    const score = days >= 180 ? 15 : days >= 90 ? 12 : days >= 30 ? 9 : days >= 7 ? 5 : 2
    creatorCap = days < 1 ? 39 : days < 7 ? 64 : 100
    factors.push({
      key: 'creator',
      label: 'Creator reputation',
      score,
      max: 15,
      note:
        days < 7
          ? `Deployer wallet is only ${days.toFixed(1)}d old — fresh wallets are the serial-rug pattern, score capped`
          : `Deployer wallet has ${days.toFixed(0)}d of on-chain history${extras.creator.cappedHistory ? ' (1000+ tx)' : ''}`,
    })
  } else {
    unknowns.push({
      key: 'creator',
      label: 'Creator reputation',
      score: 0,
      max: 15,
      note: 'Unknown — deployer history could not be read (authority revoked or RPC unavailable), not scored',
    })
  }

  // Holder retention (max 15) — dynamic behaviour proxy from 24h flow:
  // holders who stay show two-sided flow; a one-way exit shows sell dominance
  // persisting beyond the first hour. Low activity degrades to unknown.
  const tx24 = pool.buysH24 + pool.sellsH24
  if (tx24 >= 20) {
    const sellRatio24 = pool.sellsH24 / tx24
    const score = sellRatio24 <= 0.45 ? 15 : sellRatio24 <= 0.55 ? 11 : sellRatio24 <= 0.65 ? 7 : sellRatio24 <= 0.75 ? 4 : 1
    factors.push({
      key: 'retention',
      label: 'Holder retention (24h)',
      score,
      max: 15,
      note:
        sellRatio24 > 0.65
          ? `Sells are ${(sellRatio24 * 100).toFixed(0)}% of 24h flow — holders are leaving, not staying`
          : `24h flow stays two-sided (${(sellRatio24 * 100).toFixed(0)}% sells) — holders are holding`,
    })
  } else {
    unknowns.push({
      key: 'retention',
      label: 'Holder retention (24h)',
      score: 0,
      max: 15,
      note: 'Unknown — too few trades in 24h to judge whether holders stay, not scored',
    })
  }

  const earned = factors.reduce((sum, f) => sum + f.score, 0)
  const availableMax = factors.reduce((sum, f) => sum + f.max, 0)
  const rawTotal = availableMax > 0 ? Math.round((earned / availableMax) * 100) : 0
  // Authority cap: market strength must not wash out a live rug lever. Both
  // authorities active caps the report in High risk; either one active caps
  // it below Lower risk. Unknown authorities do not cap (not scored as pass).
  const cap = !extras.authorities
    ? 100
    : extras.authorities.mintAuthority !== null && extras.authorities.freezeAuthority !== null
      ? 39
      : extras.authorities.mintAuthority !== null || extras.authorities.freezeAuthority !== null
        ? 64
        : 100
  const total = Math.min(rawTotal, cap, creatorCap)
  const band: RiskBand = total >= 65 ? 'green' : total >= 40 ? 'yellow' : 'red'
  const label = band === 'green' ? 'Lower risk' : band === 'yellow' ? 'Caution' : 'High risk'
  return { total, band, label, availableMax, factors, unknowns }
}

export const BAND_COLORS: Record<RiskBand, string> = {
  green: '#16A34A',
  yellow: '#D97706',
  red: '#DC2626',
}
