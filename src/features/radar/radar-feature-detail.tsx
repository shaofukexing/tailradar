import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'

import { formatAge, formatPrice, formatUsd, poolAgeMs } from './data-access/gecko-api'
import { BAND_COLORS, scorePool } from './data-access/risk-score'
import { usePool } from './data-access/use-pools'

export function RadarFeatureDetail({ poolAddress }: { poolAddress: string }) {
  const { data: pool, isLoading, isError } = usePool(poolAddress)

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
      </View>
    )
  }

  const risk = scorePool(pool)
  const gtUrl = `https://www.geckoterminal.com/solana/pools/${pool.address}`

  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.container}>
      <Text style={styles.symbol}>
        {pool.baseToken.symbol} <Text style={styles.pair}>/ {pool.quoteSymbol}</Text>
      </Text>
      <Text style={styles.name}>{pool.baseToken.name}</Text>

      <View style={[styles.scoreCard, { borderColor: BAND_COLORS[risk.band] }]}>
        <Text style={[styles.scoreNumber, { color: BAND_COLORS[risk.band] }]}>{risk.total}</Text>
        <Text style={[styles.scoreLabel, { color: BAND_COLORS[risk.band] }]}>{risk.label}</Text>
        <Text style={styles.scoreHint}>TailRadar risk score · 100 = safest</Text>
      </View>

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
      </View>

      <TouchableOpacity onPress={() => Linking.openURL(gtUrl)} style={styles.linkButton}>
        <Text style={styles.linkText}>Open on GeckoTerminal ↗</Text>
      </TouchableOpacity>
      <Text style={styles.footer}>
        Data by GeckoTerminal · CoinGecko. Score is a heuristic from pool market data — not financial advice.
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
  center: { alignItems: 'center', backgroundColor: '#030712', flex: 1, justifyContent: 'center' },
  centerText: { color: '#9CA3AF', marginTop: 10 },
  errorText: { color: '#F87171', fontSize: 16, fontWeight: '700' },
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
  scoreHint: { color: '#6B7280', fontSize: 12, marginTop: 4 },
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
