import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Card } from 'heroui-native/card'
import { View } from 'react-native'

import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export function WalletFeatureEntry() {
  const wallet = useMobileWallet()
  const { account, connect } = wallet

  return (
    <ShellUiPage>
      {account ? (
        <WalletFeatureConnected account={account} wallet={wallet} />
      ) : (
        <View className="gap-4">
          <WalletUiConnectButton connect={connect} size="lg">
            Connect Wallet
          </WalletUiConnectButton>
          <Card className="gap-2 p-5">
            <Card.Title className="text-xl font-bold">Your long tail</Card.Title>
            <Card.Description className="leading-relaxed">
              Connect a Solana wallet to list the tokens you already hold on mainnet and open a risk report for any of
              them. TailRadar never asks for a signature to read your holdings.
            </Card.Description>
          </Card>
        </View>
      )}
    </ShellUiPage>
  )
}
