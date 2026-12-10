# TailRadar — Long-Tail Radar for Solana

**New Solana pools appear every minute; most of them are traps.** TailRadar is a
native Android app that scans the long tail of Solana tokens as they launch,
and puts a plain-language **risk score (0–100)** on every pool before you touch
it: liquidity depth, pool age, buy/sell balance, volume health, volatility and
market size — each factor explained in one line, no jargon.

Built for the **Superteam Earn "Long Tail" hackathon (CoinGecko API × Solana)**,
Seeker Mobile Apps track. The project was created from scratch on
**2026-12-10** (hackathon build window: 2026-12-01 – 2026-12-15).

## Screenshots

Real device (vivo V2057A, Android 10), live Solana mainnet pool data:

| Radar feed | Risk report |
| --- | --- |
| ![Radar feed](docs/screenshot-feed.png) | ![Risk report](docs/screenshot-risk-report.png) |
- Radar feed (new pools with risk badges)
- Token risk report (score breakdown)

## Features

- **Radar feed** — newest Solana pools and trending pools, refreshed every
  minute, each card showing price, 24h change, liquidity, volume and the
  TailRadar risk badge (green / yellow / red).
- **Risk report** — tap any pool for the full score breakdown: six factors,
  each with its points and a one-line explanation.
- **Wallet** — connect a Solana wallet with Mobile Wallet Adapter
  (via `@wallet-ui/react-native-kit`), Sign-In With Solana, balances and
  activity (from the official `expo-kit-wallet` scaffold).
- **Your long tail** *(in progress)* — after connecting, the tokens your wallet
  already holds, with the same risk scoring.

## How the CoinGecko API is used

TailRadar is driven end-to-end by the **CoinGecko Onchain API (GeckoTerminal)**:

| Endpoint | Used for |
|---|---|
| `GET /onchain/networks/solana/new_pools` | the "New pools" radar feed |
| `GET /onchain/networks/solana/trending_pools` | the "Trending" radar feed |
| `GET /onchain/networks/solana/pools/{address}` | the per-token risk report |
| `GET /onchain/networks/{network}/tokens/{address}/top_holders` | holder concentration (risk v2) |
| `GET /onchain/wallets/{address}/balances` | "your long tail" holdings view |

The risk score v1 is computed on-device from pool market data (reserve,
`pool_created_at`, transactions, volume, price change, FDV). v2 layers holder
concentration and mint/freeze authority on top.

**API key safety:** the app ships with **no API key**. It talks to a base URL
(`EXPO_PUBLIC_GT_API_BASE`, default: the free public GeckoTerminal API). When a
CoinGecko Analyst key is used, it lives only in a thin server-side proxy —
never in the APK, never in this repository. Data attribution ("Data by
GeckoTerminal · CoinGecko") is shown in the app UI.

## How Solana is used

- **Mobile Wallet Adapter** (`@wallet-ui/react-native-kit`) for wallet connect
  and Sign-In With Solana on mainnet.
- **`@solana/kit`** RPC client for account balances and activity.
- Pool and token data is Solana mainnet data served by the CoinGecko Onchain
  API; risk enrichment reads mint/freeze authority directly from Solana RPC.

## Run it

Prerequisites: Node 20+, JDK 17, Android SDK (API 34+).

```bash
npm install
cp .env.example .env        # optional: point the app at your own API proxy
npx expo prebuild -p android
cd android && ./gradlew assembleRelease
# APK: android/app/build/outputs/apk/release/app-release.apk
```

Or grab the signed APK from this repository's **Releases** and install it on
any Android 10+ device.

## Tech

React Native (Expo SDK 58) · TypeScript · `@solana/kit` ·
`@wallet-ui/react-native-kit` (MWA) · TanStack Query · scaffolded with the
official Solana Mobile `expo-kit-wallet` template.

*Risk scores are heuristics over public market data — not financial advice.*
