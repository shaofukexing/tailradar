import Ionicons from '@expo/vector-icons/Ionicons'
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native'

import { formatAge, formatPrice, formatUsd, poolAgeMs, type GtPool } from '../data-access/gecko-api'
import { BAND_COLORS, scorePool } from '../data-access/risk-score'

export function RadarUiPoolCard({
  isWatched,
  onPress,
  onToggleWatch,
  pool,
}: {
  isWatched: boolean
  onPress: () => void
  onToggleWatch: () => void
  pool: GtPool
}) {
  const risk = scorePool(pool)
  const change = pool.priceChangeH24
  const changeColor = change >= 0 ? '#16A34A' : '#DC2626'

  return (
    <TouchableOpacity activeOpacity={0.7} onPress={onPress} style={styles.card}>
      <View style={styles.headerRow}>
        {pool.baseToken.imageUrl ? (
          <Image source={{ uri: pool.baseToken.imageUrl }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback]}>
            <Text style={styles.avatarLetter}>{pool.baseToken.symbol.slice(0, 1)}</Text>
          </View>
        )}
        <View style={styles.titleBlock}>
          <Text numberOfLines={1} style={styles.symbol}>
            {pool.baseToken.symbol} <Text style={styles.pair}>/ {pool.quoteSymbol}</Text>
          </Text>
          <Text numberOfLines={1} style={styles.name}>
            {pool.baseToken.name} · {pool.dexId.replace('solana_', '')} · {formatAge(poolAgeMs(pool))} old
          </Text>
        </View>
        <TouchableOpacity
          accessibilityLabel={isWatched ? 'Remove from watchlist' : 'Add to watchlist'}
          hitSlop={8}
          onPress={onToggleWatch}
          style={styles.star}
        >
          <Ionicons color={isWatched ? '#FBBF24' : '#6B7280'} name={isWatched ? 'star' : 'star-outline'} size={20} />
        </TouchableOpacity>
        <View style={[styles.badge, { borderColor: BAND_COLORS[risk.band] }]}>
          <View style={[styles.dot, { backgroundColor: BAND_COLORS[risk.band] }]} />
          <Text style={[styles.badgeText, { color: BAND_COLORS[risk.band] }]}>
            {risk.total} · {risk.label}
          </Text>
        </View>
      </View>
      <View style={styles.metricsRow}>
        <View style={styles.metric}>
          <Text style={styles.metricLabel}>Price</Text>
          <Text style={styles.metricValue}>{formatPrice(pool.baseTokenPriceUsd)}</Text>
        </View>
        <View style={styles.metric}>
          <Text style={styles.metricLabel}>24h</Text>
          <Text style={[styles.metricValue, { color: changeColor }]}>
            {change >= 0 ? '+' : ''}
            {change.toFixed(1)}%
          </Text>
        </View>
        <View style={styles.metric}>
          <Text style={styles.metricLabel}>Liquidity</Text>
          <Text style={styles.metricValue}>{formatUsd(pool.reserveInUsd)}</Text>
        </View>
        <View style={styles.metric}>
          <Text style={styles.metricLabel}>Vol 24h</Text>
          <Text style={styles.metricValue}>{formatUsd(pool.volumeUsdH24)}</Text>
        </View>
      </View>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#111827',
    borderColor: '#1F2937',
    borderRadius: 16,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 14,
  },
  headerRow: { alignItems: 'center', flexDirection: 'row' },
  avatar: { borderRadius: 20, height: 40, width: 40 },
  avatarFallback: { alignItems: 'center', backgroundColor: '#374151', justifyContent: 'center' },
  avatarLetter: { color: '#E5E7EB', fontSize: 16, fontWeight: '700' },
  titleBlock: { flex: 1, marginLeft: 10 },
  symbol: { color: '#F9FAFB', fontSize: 16, fontWeight: '700' },
  pair: { color: '#9CA3AF', fontWeight: '400' },
  name: { color: '#9CA3AF', fontSize: 12, marginTop: 2 },
  star: { marginRight: 8, padding: 2 },
  badge: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  dot: { borderRadius: 4, height: 8, marginRight: 6, width: 8 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  metricsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  metric: { flex: 1 },
  metricLabel: { color: '#6B7280', fontSize: 11, textTransform: 'uppercase' },
  metricValue: { color: '#E5E7EB', fontSize: 14, fontWeight: '600', marginTop: 2 },
})
