# TailRadar — His last coin rugged. See his new one coming.

**Serial ruggers don't disappear; they relaunch from a fresh wallet.** Every
other scanner scores the token in front of you. TailRadar scores the
**creator** too: deployer wallet age read on-chain caps the score of every new
Solana pool (fresh wallet under 1 day → capped in High risk), holder retention
shows whether people are staying or exiting, and mint/freeze authority is read
straight from the mint account. One plain-language **risk score (0–100)**,
three dimensions — token attributes, creator liability, holder retention —
every lost point explained in one line, no jargon, no black box
([full methodology](docs/scoring.html)).

Built for the **Superteam Earn "Long Tail" hackathon (CoinGecko API × Solana)**,
Seeker Mobile Apps track. The project was created from scratch on
**2026-12-10** (hackathon build window: 2026-12-01 – 2026-12-15). **Landing page:** https://shaofukexing.github.io/tailradar/

## Screenshots

Real device (vivo V2057A, Android 10), live Solana mainnet pool data:

| Radar feed | Risk report |
| --- | --- |
| ![Radar feed](docs/screenshot-feed.png) | ![Risk report](docs/screenshot-risk-report.png) |

## Features

- **Radar feed** — newest Solana pools and trending pools, refreshed every
  minute, each card showing price, 24h change, liquidity, volume and the
  TailRadar risk badge (green / yellow / red).
- **Watchlist** — star any pool from the feed or from its risk report; the
  `★ Watchlist` filter at the top of the feed lists your starred pools and
  survives a restart (stored on-device with MMKV).
- **Risk report** — a three-dimensional dynamic risk radar: *token
  attributes* (six market factors + mint/freeze authority + holder
  concentration), *creator history* (deployer wallet age from on-chain
  signature history — a fresh deployer wallet caps the score, the
  serial-rug pattern), and *holder behaviour* (24h retention: whether
  flow stays two-sided or holders are exiting). Each factor shows its
  points and a one-line explanation; a check that could not run is shown
  as *unknown* and is never scored as a pass.
- **Wallet** — connect a Solana wallet with Mobile Wallet Adapter
  (via `@wallet-ui/react-native-kit`), Sign-In With Solana, balances and
  activity (from the official `expo-kit-wallet` scaffold). The app starts on
  **mainnet**; devnet and testnet are one tap away under *Settings → Cluster*.
- **Your long tail** — after connecting, the SPL tokens the wallet holds on
  mainnet (mint + amount); tap one to open the risk report for its pool, or
  just read the mint address when no pool is listed.
- **Tools** — the scaffold's wallet examples. The demo that would submit a
  real transaction is withheld while the app targets mainnet, so nothing can
  spend real SOL by accident.

## Scoring methodology (no black box)

`total = min(round(earned / availableMax × 100), authorityCap, creatorCap)` —
normalised over the checks that actually returned data; an unknown check is
never scored as a pass. Bands: 65–100 Lower risk, 40–64 Caution, 0–39 High risk.

| Dimension | Factor | Max | Full marks when |
|---|---|---|---|
| Token | Liquidity | 25 | reserve ≥ $500K |
| Token | Pool age | 20 | ≥ 30 days |
| Token | Buy/sell balance (1h) | 15 | buys 40–65% |
| Token | Volume health (24h) | 15 | turnover 0.1–3× |
| Token | Volatility (1h) | 15 | \|move\| ≤ 10% |
| Token | Market size (FDV) | 10 | ≥ $1M |
| Token | Mint / freeze authority (on-chain) | 20 | both revoked |
| Token | Holder concentration | 15 | top-10 ≤ 20% |
| **Creator liability** | Creator reputation (on-chain) | 15 | deployer wallet ≥ 180d |
| **Holder retention** | Retention (24h flow) | 15 | sells ≤ 45% |

Hard caps: both authorities active → ≤39; either active → ≤64; deployer
wallet <1d → ≤39, <7d → ≤64. Every threshold band, data source and refresh
rule: **[docs/scoring.html](docs/scoring.html)**
(live: https://shaofukexing.github.io/tailradar/scoring.html).
Source of truth: `src/features/radar/data-access/risk-score.ts`.

## How the CoinGecko API is used

TailRadar is driven end-to-end by the **CoinGecko Onchain API (GeckoTerminal)**.
Every screen of the radar comes from these calls
(`src/features/radar/data-access/gecko-api.ts`):

| Endpoint | Used for | Status |
|---|---|---|
| `GET /networks/solana/new_pools` | the "New pools" radar feed | live |
| `GET /networks/solana/trending_pools` | the "Trending" radar feed | live |
| `GET /networks/solana/pools/{address}` | the per-token risk report | live |
| `GET /networks/solana/tokens/{address}/pools` | pool lookup when a holding is tapped | live |
| `GET /networks/{network}/tokens/{address}/top_holders` | holder concentration | attempted — the factor is hidden when the tier does not return it |
| `GET /onchain/wallets/{address}/balances` | "your long tail" holdings view | not used — holdings are read from Solana RPC instead |

All live calls are Solana **mainnet** pools, with
`include=base_token,quote_token,dex`. The risk score is computed on-device:
six factors from pool market data (reserve, `pool_created_at`, transactions,
volume, price change, FDV), plus mint/freeze authority read from the token's
mint account on Solana mainnet. Holder concentration is attempted from
`top_holders`; when that endpoint is not available on the free tier the factor
is not shown at all, and the score is normalised over the checks that did
return data. Hard caps: both mint and freeze authority still active caps the
total in High risk (≤39); either one active caps it below Lower risk (≤64).
Creator reputation adds a second cap: a deployer wallet under 1 day old caps
at ≤39, under 7 days at ≤64. Holder retention needs ≥20 trades in 24h,
otherwise it is shown as unknown rather than guessed.

**API key safety:** the app ships with **no API key** — the default base URL is
the free public GeckoTerminal API (`https://api.geckoterminal.com/api/v2`),
which needs no key. `EXPO_PUBLIC_GT_API_BASE` only changes the base URL, and
because every `EXPO_PUBLIC_*` value is inlined into the JS bundle, a CoinGecko
key must **never** be put there. If an Analyst key is used, it belongs in a
server-side proxy only — never in the APK, never in this repository. Data
attribution ("Data by GeckoTerminal · CoinGecko") is shown in the app UI.

## How Solana is used

- **Mobile Wallet Adapter** (`@wallet-ui/react-native-kit`) for wallet connect
  and Sign-In With Solana.
- **`@solana/kit` RPC** for account balances and activity
  (`getBalance`, `getSignaturesForAddress`) on the selected cluster. The app
  starts on **mainnet** (`https://api.mainnet-beta.solana.com`); the cluster
  and its RPC URL can be changed under *Settings → Cluster*.
- **Mainnet RPC** (`https://api.mainnet-beta.solana.com`) is always used for
  the `.skr` domain lookup and the Seeker Genesis Token check, and — through
  plain JSON-RPC calls in `src/features/radar/data-access/solana-rpc.ts` — for
  the mint/freeze authority check (`getAccountInfo`, `jsonParsed`) and for the
  wallet's token holdings (`getTokenAccountsByOwner`, `jsonParsed`, both token
  programs).
- The radar itself is Solana **mainnet** market data, served by the CoinGecko
  Onchain API.

## Run it

Prerequisites: Node 20+, JDK 17, Android SDK (API 34+).

```bash
npm install
npx expo prebuild -p android
cd android && ./gradlew assembleRelease
# APK: android/app/build/outputs/apk/release/app-release.apk
```

Optional: `cp .env.example .env` and set `EXPO_PUBLIC_GT_API_BASE` to your own
API proxy. Leave it unset (or delete `.env`) for a release build — a value
pointing at `127.0.0.1` makes the APK talk to the phone itself and the radar
will show nothing.

Or [download the signed APK (v0.2.0) directly](https://github.com/shaofukexing/tailradar/releases/tag/v0.2.0) and install it on
any Android 10+ device.

## Tech

React Native (Expo SDK 58) · TypeScript · `@solana/kit` ·
`@wallet-ui/react-native-kit` (MWA) · TanStack Query · scaffolded with the
official Solana Mobile `expo-kit-wallet` template.

*Risk scores are heuristics over public market data — not financial advice.*

## License

Apache-2.0 — see [LICENSE](LICENSE).

