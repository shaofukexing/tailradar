import Ionicons from '@expo/vector-icons/Ionicons'
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'

import { ellipsify } from '@/features/wallet/util/ellipsify'

import { formatAge, formatPrice, formatUsd, poolAgeMs } from './data-access/gecko-api'
import { BAND_COLORS, scorePool } from './data-access/risk-score'
import { usePool } from './data-access/use-pools'
import { useCreatorReputation, useMintAuthorities, useTopHolders } from './data-access/use-token-risk'
import { useWatchlist } from './data-access/watchlist-store'

export function RadarFeatureDetail({ poolAddress }: { poolAddress: string }) {
  const { data: pool, isLoading, isError, error, refetch } = usePool(poolAddress)
  const watchlist = useWatchlist()
  const mintAddress = pool?.baseToken.address ?? ''
  const authorities = useMintAuthorities(mintAddress)
  const holders = useTopHolders(mintAddress)
  const creator = useCreatorReputation(authorities.data?.mintAuthority)
  const isScanning = authorities.isLoading || holders.isLoading || creator.isLoading

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#38BDF8" size="large" />
        <Text style={styles.centerText}>Loading risk report…</Text>
      </View>
    )
  }
  if (isError || !pool) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Could not load this pool.</Text>
        <Text style={styles.centerText}>{error instanceof Error ? error.message : 'No pool data returned.'}</Text>
        <TouchableOpacity onPress={() => void refetch()} style={styles.retry}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    )
  }

  const risk = scorePool(pool, { authorities: authorities.data ?? null, holders: holders.data ?? null, creator: creator.data ?? null })
  const gtUrl = `https://www.geckoterminal.com/solana/pools/${pool.address}`
  const isWatched = watchlist.isWatched(pool.address)

  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.container}>
      <View style={styles.titleRow}>
        <View style={styles.titleBlock}>
          <Text style={styles.symbol}>
            {pool.baseToken.symbol} <Text style={styles.pair}>/ {pool.quoteSymbol}</Text>
          </Text>
          <Text style={styles.name}>{pool.baseToken.name}</Text>
        </View>
        <TouchableOpacity
          accessibilityLabel={isWatched ? 'Remove from watchlist' : 'Add to watchlist'}
          hitSlop={8}
          onPress={() => watchlist.toggle(pool.address)}
          style={styles.star}
        >
          <Ionicons color={isWatched ? '#FBBF24' : '#6B7280'} name={isWatched ? 'star' : 'star-outline'} size={26} />
        </TouchableOpacity>
      </View>

      <View style={[styles.scoreCard, { borderColor: BAND_COLORS[risk.band] }]}>
        <Text style={[styles.scoreNumber, { color: BAND_COLORS[risk.band] }]}>{risk.total}</Text>
        <Text style={[styles.scoreLabel, { color: BAND_COLORS[risk.band] }]}>{risk.label}</Text>
        <Text style={styles.scoreHint}>
          TailRadar risk score · 100 = safest
          {risk.availableMax !== 100 ? ` · scaled over the ${risk.availableMax} points that could be checked` : ''}
        </Text>
      </View>

      {isScanning ? <Text style={styles.scanHint}>Checking mint authority and top holders…</Text> : null}

      <Text style={styles.sectionTitle}>Why this score</Text>
      {risk.factors.map((f) => (
        <View key={f.key} style={styles.factor}>
          <View style={styles.factorHeader}>
            <Text style={styles.factorLabel}>{f.label}</Text>
            <Text style={styles.factorScore}>
              {f.score}/{f.max}
            </Text>
          </View>
          <View style={styles.barTrack}>
            <View
              style={[
                styles.barFill,
                {
                  backgroundColor: BAND_COLORS[risk.band],
                  width: `${Math.round((f.score / f.max) * 100)}%`,
                },
              ]}
            />
          </View>
          <Text style={styles.factorNote}>{f.note}</Text>
        </View>
      ))}
      {risk.unknowns.map((f) => (
        <View key={f.key} style={styles.factor}>
          <View style={styles.factorHeader}>
            <Text style={styles.factorLabel}>{f.label}</Text>
            <Text style={styles.factorScore}>unknown</Text>
          </View>
          <View style={styles.barTrack} />
          <Text style={styles.factorNote}>{f.note}</Text>
        </View>
      ))}

      <Text style={styles.sectionTitle}>Pool facts</Text>
      <View style={styles.facts}>
        <Fact label="Price" value={formatPrice(pool.baseTokenPriceUsd)} />
        <Fact label="Liquidity" value={formatUsd(pool.reserveInUsd)} />
        <Fact label="FDV" value={formatUsd(pool.fdvUsd)} />
        <Fact label="Volume 24h" value={formatUsd(pool.volumeUsdH24)} />
        <Fact
          label="24h change"
          value={`${pool.priceChangeH24 >= 0 ? '+' : ''}${pool.priceChangeH24.toFixed(1)}%`}
        />
        <Fact label="Pool age" value={formatAge(poolAgeMs(pool))} />
        <Fact label="Buys / sells (24h)" value={`${pool.buysH24} / ${pool.sellsH24}`} />
        <Fact label="DEX" value={pool.dexId.replace('solana_', '')} />
        {authorities.data ? (
          <>
            <Fact
              label="Mint authority"
              value={authorities.data.mintAuthority ? ellipsify(authorities.data.mintAuthority) : 'Revoked'}
            />
            <Fact
              label="Freeze authority"
              value={authorities.data.freezeAuthority ? ellipsify(authorities.data.freezeAuthority) : 'Revoked'}
            />
          </>
        ) : null}
      </View>

      <TouchableOpacity onPress={() => Linking.openURL(gtUrl)} style={styles.linkButton}>
        <Text style={styles.linkText}>Open on GeckoTerminal ↗</Text>
      </TouchableOpacity>
      <Text style={styles.footer}>
        Pool data by GeckoTerminal · CoinGecko. Authority check reads the mint account on Solana mainnet. Score is a
        heuristic — not financial advice.
      </Text>
    </ScrollView>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#030712', flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  center: {
    alignItems: 'center',
    backgroundColor: '#030712',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  centerText: { color: '#9CA3AF', marginTop: 10, textAlign: 'center' },
  errorText: { color: '#F87171', fontSize: 16, fontWeight: '700' },
  retry: { backgroundColor: '#0EA5E9', borderRadius: 10, marginTop: 16, paddingHorizontal: 20, paddingVertical: 10 },
  retryText: { color: '#FFFFFF', fontWeight: '700' },
  titleRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  titleBlock: { flex: 1, marginRight: 12 },
  star: { padding: 4 },
  symbol: { color: '#F9FAFB', fontSize: 26, fontWeight: '800' },
  pair: { color: '#9CA3AF', fontSize: 18, fontWeight: '400' },
  name: { color: '#9CA3AF', fontSize: 14, marginTop: 2 },
  scoreCard: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 16,
    paddingVertical: 18,
  },
  scoreNumber: { fontSize: 48, fontWeight: '800' },
  scoreLabel: { fontSize: 16, fontWeight: '700', marginTop: 2 },
  scoreHint: { color: '#6B7280', fontSize: 12, marginTop: 4, textAlign: 'center' },
  scanHint: { color: '#6B7280', fontSize: 12, marginTop: 10, textAlign: 'center' },
  sectionTitle: { color: '#F9FAFB', fontSize: 17, fontWeight: '700', marginTop: 22 },
  factor: { marginTop: 12 },
  factorHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  factorLabel: { color: '#E5E7EB', fontSize: 14, fontWeight: '600' },
  factorScore: { color: '#9CA3AF', fontSize: 13 },
  barTrack: { backgroundColor: '#1F2937', borderRadius: 4, height: 6, marginTop: 6 },
  barFill: { borderRadius: 4, height: 6 },
  factorNote: { color: '#9CA3AF', fontSize: 12, marginTop: 4 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  fact: { marginTop: 10, width: '50%' },
  factLabel: { color: '#6B7280', fontSize: 11, textTransform: 'uppercase' },
  factValue: { color: '#E5E7EB', fontSize: 15, fontWeight: '600', marginTop: 2 },
  linkButton: {
    alignItems: 'center',
    backgroundColor: '#0EA5E9',
    borderRadius: 12,
    marginTop: 24,
    paddingVertical: 13,
  },
  linkText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  footer: { color: '#4B5563', fontSize: 11, marginTop: 14, textAlign: 'center' },
})
