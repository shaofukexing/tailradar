import { useState } from 'react'
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useRouter } from 'expo-router'

import { usePools, useWatchedPools, type FeedKind } from './data-access/use-pools'
import { useWatchlist } from './data-access/watchlist-store'
import { RadarUiPoolCard } from './ui/radar-ui-pool-card'

export function RadarFeatureFeed() {
  const [kind, setKind] = useState<FeedKind>('new')
  const [onlyWatched, setOnlyWatched] = useState(false)
  const router = useRouter()
  const watchlist = useWatchlist()
  const { data, isLoading, isError, error, refetch, isRefetching } = usePools(kind)
  const watchedResults = useWatchedPools(onlyWatched ? watchlist.addresses : [])
  const watchedPools = watchedResults.flatMap((result) => (result.data ? [result.data] : []))
  const feedPools = data ?? []
  const pools = onlyWatched ? watchedPools : feedPools
  const isListLoading = onlyWatched ? watchedResults.some((result) => result.isLoading) : isLoading
  const isListRefetching = onlyWatched ? watchedResults.some((result) => result.isRefetching) : isRefetching
  const showFeedError = !onlyWatched && isError

  return (
    <View style={styles.container}>
      <Text style={styles.intro}>
        Fresh Solana pools, scanned as they appear. Every card carries a TailRadar risk score — most new pools are
        dangerous, the radar shows you which ones might not be.
      </Text>
      <View style={styles.toggleRow}>
        {(['new', 'trending'] as FeedKind[]).map((k) => (
          <TouchableOpacity
            key={k}
            onPress={() => {
              setKind(k)
              setOnlyWatched(false)
            }}
            style={[styles.toggle, !onlyWatched && kind === k && styles.toggleActive]}
          >
            <Text style={[styles.toggleText, !onlyWatched && kind === k && styles.toggleTextActive]}>
              {k === 'new' ? 'New pools' : 'Trending'}
            </Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity
          onPress={() => setOnlyWatched((current) => !current)}
          style={[styles.toggle, onlyWatched && styles.toggleActive]}
        >
          <Text style={[styles.toggleText, onlyWatched && styles.toggleTextActive]}>
            ★ Watchlist ({watchlist.addresses.length})
          </Text>
        </TouchableOpacity>
      </View>

      {isListLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color="#38BDF8" size="large" />
          <Text style={styles.centerText}>
            {onlyWatched ? 'Loading your watchlist…' : 'Scanning the long tail…'}
          </Text>
        </View>
      ) : showFeedError ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>Could not load pools.</Text>
          <Text style={styles.centerText}>{error instanceof Error ? error.message : 'Unknown error'}</Text>
          <TouchableOpacity onPress={() => refetch()} style={styles.retry}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          contentContainerStyle={styles.list}
          data={pools}
          keyExtractor={(pool) => pool.address}
          refreshControl={
            <RefreshControl
              onRefresh={() => {
                if (onlyWatched) {
                  watchedResults.forEach((result) => void result.refetch())
                  return
                }
                void refetch()
              }}
              refreshing={isListRefetching}
            />
          }
          renderItem={({ item }) => (
            <RadarUiPoolCard
              isWatched={watchlist.isWatched(item.address)}
              onPress={() =>
                router.push({ pathname: '/(radar)/token/[address]', params: { address: item.address } })
              }
              onToggleWatch={() => watchlist.toggle(item.address)}
              pool={item}
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.centerText}>
                {onlyWatched
                  ? watchlist.addresses.length === 0
                    ? 'Nothing starred yet — tap the star on any pool to keep it here, even after it leaves the feed.'
                    : 'Your starred pools could not be loaded right now — pull down to refresh.'
                  : 'No pools returned right now — pull down to refresh.'}
              </Text>
            </View>
          }
          ListFooterComponent={
            <Text style={styles.footer}>Pool data by GeckoTerminal · CoinGecko — not financial advice.</Text>
          }
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#030712', flex: 1 },
  intro: { color: '#9CA3AF', fontSize: 13, lineHeight: 18, paddingHorizontal: 16, paddingTop: 12 },
  toggleRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 12 },
  toggle: {
    borderColor: '#1F2937',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  toggleActive: { backgroundColor: '#0EA5E9', borderColor: '#0EA5E9' },
  toggleText: { color: '#9CA3AF', fontSize: 13, fontWeight: '600' },
  toggleTextActive: { color: '#FFFFFF' },
  list: { paddingBottom: 24 },
  center: { alignItems: 'center', flex: 1, justifyContent: 'center', paddingHorizontal: 32 },
  empty: { alignItems: 'center', paddingHorizontal: 32, paddingTop: 48 },
  centerText: { color: '#9CA3AF', fontSize: 13, marginTop: 10, textAlign: 'center' },
  errorText: { color: '#F87171', fontSize: 16, fontWeight: '700' },
  retry: { backgroundColor: '#0EA5E9', borderRadius: 10, marginTop: 16, paddingHorizontal: 20, paddingVertical: 10 },
  retryText: { color: '#FFFFFF', fontWeight: '700' },
  footer: { color: '#4B5563', fontSize: 11, paddingHorizontal: 16, paddingTop: 16, textAlign: 'center' },
})
