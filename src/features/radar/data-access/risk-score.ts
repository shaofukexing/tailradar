import { poolAgeMs, type GtPool } from './gecko-api'

// TailRadar risk score v1 — computed purely from pool-level market data that
// the free GeckoTerminal API exposes (liquidity, age, order flow, volume
// health, volatility, size). Holder concentration and mint/freeze authority
// checks are layered on top in v2 (Solana RPC + token info endpoints).
//
// Score is 0-100 where higher means "safer to touch". Most brand-new pools
// SHOULD score yellow/red — that is the product working as intended.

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
  factors: RiskFactor[]
}

const HOUR = 3600_000
const DAY = 24 * HOUR

export function scorePool(pool: GtPool, now = Date.now()): RiskResult {
  const factors: RiskFactor[] = []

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

  const total = factors.reduce((sum, f) => sum + f.score, 0)
  const band: RiskBand = total >= 65 ? 'green' : total >= 40 ? 'yellow' : 'red'
  const label = band === 'green' ? 'Lower risk' : band === 'yellow' ? 'Caution' : 'High risk'
  return { total, band, label, factors }
}

export const BAND_COLORS: Record<RiskBand, string> = {
  green: '#16A34A',
  yellow: '#D97706',
  red: '#DC2626',
}
