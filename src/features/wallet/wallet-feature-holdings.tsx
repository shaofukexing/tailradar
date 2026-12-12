import Ionicons from '@expo/vector-icons/Ionicons'
import type { Account } from '@wallet-ui/react-native-kit'
import { useRouter } from 'expo-router'
import { Card } from 'heroui-native/card'
import { useState } from 'react'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'

import { fetchTokenPools } from '@/features/radar/data-access/gecko-api'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { useTokenHoldings } from '@/features/wallet/data-access/use-token-holdings'
import { WalletUiStatusAlert } from '@/features/wallet/ui/wallet-ui-status-alert'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { formatError } from '@/features/wallet/util/format-error'

function formatAmount(amount: string) {
  const value = Number(amount)
  return Number.isFinite(value) ? value.toLocaleString(undefined, { maximumFractionDigits: 6 }) : amount
}

export function WalletFeatureHoldings({ account }: { account: Account }) {
  const { tintColor } = useTheme()
  const router = useRouter()
  const holdings = useTokenHoldings(account.address)
  const [resolvingMint, setResolvingMint] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const rows = holdings.data ?? []

  async function openHolding(mint: string) {
    if (resolvingMint) {
      return
    }

    setResolvingMint(mint)
    setStatus(null)
    try {
      const pools = await fetchTokenPools(mint)
      const pool = pools[0]
      if (!pool) {
        setStatus(`No GeckoTerminal pool is listed for ${ellipsify(mint)} — showing the mint address only.`)
        return
      }
      router.push({ pathname: '/(radar)/token/[address]', params: { address: pool.address } })
    } catch (error) {
      setStatus(`Could not look up a pool for ${ellipsify(mint)}: ${formatError(error)}`)
    } finally {
      setResolvingMint(null)
    }
  }

  return (
    <Card className="w-full gap-3 p-4">
      <Card.Body className="gap-3">
        <View className="flex-row items-center gap-2">
          <Ionicons color={tintColor} name="layers-outline" size={22} />
          <Card.Title className="flex-1 text-xl font-bold">Your long tail</Card.Title>
          <Pressable
            accessibilityLabel="Refresh holdings"
            disabled={holdings.isFetching}
            onPress={() => void holdings.refetch()}
          >
            <Ionicons color={tintColor} name={holdings.isFetching ? 'sync-outline' : 'refresh-outline'} size={20} />
          </Pressable>
        </View>
        <Card.Description className="leading-relaxed">
          SPL tokens this wallet holds on Solana mainnet. Tap one to open its risk report.
        </Card.Description>
        {holdings.isError ? (
          <WalletUiStatusAlert description={formatError(holdings.error)} status="danger" title="Holdings error" />
        ) : null}
        {status ? <Text className="text-sm text-neutral-600 dark:text-neutral-300">{status}</Text> : null}
        {holdings.isLoading ? (
          <View className="flex-row items-center gap-2">
            <ActivityIndicator color={tintColor} size="small" />
            <Text className="text-sm text-neutral-600 dark:text-neutral-300">Reading token accounts…</Text>
          </View>
        ) : rows.length === 0 && !holdings.isError ? (
          <Text className="text-sm text-neutral-600 dark:text-neutral-300">
            No SPL token holdings found for this wallet on mainnet.
          </Text>
        ) : (
          rows.map((holding) => (
            <Pressable
              accessibilityRole="button"
              className="flex-row items-center justify-between gap-3 rounded-xl border border-neutral-200 px-3 py-2 dark:border-neutral-800"
              key={`${holding.mint}-${holding.amount}`}
              onPress={() => void openHolding(holding.mint)}
            >
              <View className="flex-1 gap-1">
                <Text className="font-mono text-sm font-semibold text-neutral-900 dark:text-white">
                  {ellipsify(holding.mint)}
                </Text>
                <Text className="text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
                  {holding.mint}
                </Text>
              </View>
              {resolvingMint === holding.mint ? (
                <ActivityIndicator color={tintColor} size="small" />
              ) : (
                <Text className="text-sm font-semibold text-neutral-900 dark:text-white">
                  {formatAmount(holding.amount)}
                </Text>
              )}
            </Pressable>
          ))
        )}
      </Card.Body>
    </Card>
  )
}
