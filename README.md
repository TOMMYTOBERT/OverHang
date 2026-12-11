# Overhang

**Know who you hold with.** An Android app for Solana Seeker that shows where the top holders of your tokens bought,
where they will sell, and tells you the moment one of them does. Then you sell in one tap, from your own wallet.

Built for the Long Tail hackathon (Superteam Earn × CoinGecko), Seeker track.

**[▶ Watch the 2-minute demo](https://www.youtube.com/shorts/FIsY4V0GEGk)** ·
**[⬇ Download the APK (v1.4.0)](https://github.com/TOMMYTOBERT/OverHang/releases/latest/download/overhang-1.4.0.apk)** ·
[All releases](https://github.com/TOMMYTOBERT/OverHang/releases)

Install: download the APK on an Android phone (Seeker or any Android 7+), open it and allow installing from this
source. Connect a wallet through Mobile Wallet Adapter, or look up any token and wallet without connecting.

<p>
  <img src="docs/screenshots/home.png" width="180" alt="Your bag, trending tokens and Verify Seeker" />
  <img src="docs/screenshots/token.png" width="180" alt="Verdict and the candle chart with walls" />
  <img src="docs/screenshots/chart.png" width="180" alt="Crosshair: who breaks even at that price" />
  <img src="docs/screenshots/holder.png" width="180" alt="One top holder" />
  <img src="docs/screenshots/game.png" width="180" alt="Dodge the Dump" />
</p>

## The problem

When you hold a small Solana token, your result depends on a handful of big wallets. If 10 wallets bought 25% above
today's price, many of them will sell the moment the price gets back to where they bought. If others are sitting on a
5× gain, they can sell into any rally. Holders can't see any of this today. Desktop tools show a list of wallets.
None of them turn it into a sell plan on your phone.

## What Overhang does

| Screen                   | What you see                                                                                                                                                                                                                             |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **What you hold**        | Every token in your wallet that CoinGecko tracks, by value                                                                                                                                                                               |
| **Verdict**              | Top of every token: Heavy overhead / Some overhead / Clear air, with how much supply breaks even within +50%                                                                                                                             |
| **Walls above**          | Where underwater top holders break even, grouped in +25% price bands. A band is a _wall_ only if ≥ 2 wallets and ≥ 3% of supply sit there                                                                                                |
| **Candle chart**         | A real trading chart (TradingView Lightweight Charts): candles or line, 1m to 1W, pinch to zoom and drag to scroll. Up to 1,000 candles load once, then only the newest few refresh, every 20 s to 5 min depending on the interval       |
| **Walls on the chart**   | Bars on the left show where top holders bought, by % of supply: orange is underwater (likely to sell at break-even), green is in profit. Each wall is a dashed price line, and every top-holder buy ▲ or sell ▼ sits on its candle       |
| **Crosshair readout**    | Hold on the chart: for any price it shows how many top holders break even on the way there, their % of supply and roughly how much they could sell, plus the candle's open, high, low, close and volume. A haptic tick at each wall      |
| **Profit-takers below**  | How many top holders are 4× or more up, and how much supply they hold                                                                                                                                                                    |
| **Top holder moves**     | Buys and sells by the top 40 holders, live from the trade feed, each linked to Solscan                                                                                                                                                   |
| **Alerts**               | A notification when a top holder sells ≥ $100, when price breaks through a wall (≥ 2 holders, ≥ 3% of supply back at break-even), or your take-profit price is reached                                                                   |
| **Sell now**             | 25 / 50 / 100% to SOL via Jupiter, signed in your own wallet with Mobile Wallet Adapter. A sale with 10% or more price impact gets a red warning first                                                                                   |
| **Sell before the wall** | A real on-chain limit order just below a wall (Jupiter Trigger escrow): pick the wall and 25/50/100%, sign once in your wallet, and it fills even with the app closed. Open orders listed with one-tap cancel. Min $5, expires in 7 days |
| **Trending with signal** | Each trending token shows its nearest wall (or clear air) and a 24h sparkline before you even open it                                                                                                                                    |
| **Holder detail**        | Tap any top holder: avg buy price, PnL, % of supply, how far from break-even, and their recent trades in the token                                                                                                                       |
| **Share walls**          | Turn a token's walls and chart into an image and share it to X or Telegram                                                                                                                                                               |
| **Follow any wallet**    | Paste an address or type a .skr name (e.g. beeman.skr) to see that wallet's bag and walls, no connection needed                                                                                                                          |
| **Seeker .skr names**    | Holders and followed wallets show their primary .skr name instead of an address. Only the primary name the wallet chose, never a name someone sent it                                                                                    |
| **Verify Seeker**        | Sign in with Solana in your wallet (free, no transaction). The server checks the signature and looks for the Seeker Genesis Token. Seeker owners get a SEEKER badge and the Seeker-edition coin in the game                              |
| **Dodge the Dump**       | The Game tab: top holders slam sell candles down and you drag your SOL coin out of the way, with Solana memes and a high score                                                                                                           |
| **Home-screen widget**   | Your watched tokens and the latest top-holder move, refreshed in the background                                                                                                                                                          |

Every number shows its coverage, for example "33 of the top 40 holders, 33% of supply". Walls are facts about where
people bought, not predictions. Tokens with too little data say so instead of guessing.

## Why it only makes sense on a phone

The value is in the moment a top holder sells, and that moment rarely comes while you're at a desk. Overhang checks
in the background, puts the news in a notification and on your home screen, and lets you act on it in one tap with
the wallet already on your phone.

## How it uses Solana Mobile

- **Mobile Wallet Adapter** (`@wallet-ui/react-native-kit`): connect, then sign Jupiter sells and limit orders in your
  own wallet (on Seeker, the built-in Seed Vault Wallet). Overhang never sees a key and never holds funds.
- **Sign in with Solana + Seeker Genesis Token**: Verify Seeker asks the wallet to sign a sign-in message written by
  the server (one-time code, 5-minute expiry, kept in a Cloudflare Durable Object). The server checks the signature,
  then looks up the wallet's Seeker Genesis Token with `@solana-mobile/skr-genesis-token`. The perks are cosmetic, so
  nothing in the app is locked to Seeker owners.
- **.skr names** (`@solana-mobile/skr-domain`): top holders and followed wallets show their primary .skr name, and
  you can follow a wallet by typing its name.
- **Built for the phone**: background alerts, a home-screen widget, haptics. Started from the official Solana Mobile
  template (`npx solana-mobile@latest create`, `expo-kit-wallet`).

## How it uses CoinGecko

All market data comes from the CoinGecko API (onchain / GeckoTerminal endpoints):

- `/onchain/networks/solana/tokens/{mint}/top_holders?holders=40&include_pnl_details=true` gives each top holder's
  average buy price and unrealized PnL. This is the core of the walls, the cost-basis bars and the profit-takers.
- `/onchain/networks/solana/tokens/{mint}/trades` gives the latest trades across all pools, with the sender's wallet.
  Matched against the top holders, it shows the live holder moves and drives the alerts.
- `/onchain/networks/solana/tokens/{mint}/ohlcv/{minute|hour|day}` gives the candle chart: up to 1,000 candles per
  interval once, then the newest 3 on a timer. Weekly candles are built from days. `hour` with `limit=24` draws the
  sparklines in the trending list.
- `/onchain/simple/networks/solana/token_price/{mint}` gives the current price.
- `/onchain/networks/solana/tokens/multi/{mints}` gives name, symbol, logo and price for the tokens in your wallet.
- `/onchain/networks/solana/trending_pools` drives the "Trending on Solana" list, which works without a wallet.

The API key never ships in the app. The app calls a small Cloudflare Worker ([`proxy/worker.js`](proxy/worker.js))
that holds the key, only forwards the Solana paths above, caches responses briefly so many users share one upstream
call, and limits how often each visitor can spend the key. Every screen with market data credits CoinGecko, and the
chart links to the token's full chart on GeckoTerminal.

## Architecture

```
src/features/overhang/
  data-access/overhang-core.ts     pure logic: walls, cost basis, profit-takers, holder moves, candles (tested)
  data-access/alerts-core.ts       pure logic: which alerts to send since the last check (tested)
  data-access/use-overhang.ts      CoinGecko (via proxy) + wallet token queries
  data-access/jupiter-sell.ts      Jupiter quote + swap, signed with Mobile Wallet Adapter
  data-access/trigger-core.ts      pure math for limit sells: SOL amount for a USD target (tested)
  data-access/jupiter-trigger.ts   Jupiter Trigger: place, list and cancel limit sells
  data-access/seeker.ts            Verify Seeker: Sign in with Solana, result per wallet
  ui/overhang-ui-trading-chart.tsx TradingView Lightweight Charts in a WebView: walls, cost basis, trades, crosshair
  ui/chart/chart-html.ts           the chart page (the library is bundled into the app)
  data-access/alerts-task.ts       background check (expo-background-task) + notifications
  data-access/watch-store.ts       watched tokens in MMKV
  overhang-feature-game.tsx        Dodge the Dump
  widget/                          Android home-screen widget (react-native-android-widget)
proxy/
  worker.js                        Cloudflare Worker: CoinGecko key, allowlisted paths, cache, rate limit
  seeker.js                        Verify Seeker: one-time sign-in messages, signature check, Genesis Token lookup
  dev-server.mjs                   the same proxy on your PC for local development
```

React Native with Expo, `@solana/kit`, `@wallet-ui/react-native-kit` (Mobile Wallet Adapter), Uniwind and HeroUI
Native.

## Run it

```bash
npm install
node --test src/features/overhang/data-access/*.test.ts   # core logic tests

# Settings: see .env.example
cp .env.example .env.development.local                    # set EXPO_PUBLIC_API_URL

# CoinGecko proxy, locally (reads COINGECKO_API_KEY from an env file)
(cd proxy && npm install)
node proxy/dev-server.mjs ../.env                          # http://localhost:8787

# App: build the dev client once with EAS, then serve JS from your PC
npx eas-cli build -p android --profile development
npx expo start --dev-client --lan
```

Deploy the proxy (needed for Verify Seeker, which uses a Durable Object):

```bash
cd proxy && npm install && npx wrangler deploy
npx wrangler secret put CG_KEY           # CoinGecko API key
npx wrangler secret put SOLANA_RPC_URL   # mainnet RPC with its own key (e.g. Helius)
```

Then build with `EXPO_PUBLIC_API_URL` set to the Worker URL (the `preview` and `production` profiles in `eas.json` do
this).

## Honest limits

- Holder data covers the **top 40 holders** (the CoinGecko maximum on Solana). Every screen says how much supply that is.
- Built for **long-tail tokens**. Large tokens often have no buy-price data for their top holders, and the app says so.
- Chart history is what CoinGecko returns in one call: **1,000 candles**, so about 16 hours of 1m candles, 10 days of
  15m candles or 2.7 years of daily ones.
- Android limits background checks to about **every 15 minutes**. While the app is open it checks every 2 minutes.
- Sells go through Jupiter with max 3% slippage. Overhang never holds funds or keys.
- Limit sells are priced in SOL at today's rate, so the dollar trigger moves if SOL does. They need at least $5 and
  expire after 7 days; cancel any time to get the tokens back.
- Verify Seeker needs a Seeker: the Genesis Token lives in the wallet set up on the phone. Other wallets get a clear
  "no Seeker Genesis Token" answer.

Data by [CoinGecko API](https://www.coingecko.com/en/api). On-chain data provided by GeckoTerminal. Charts by
[TradingView Lightweight Charts™](https://www.tradingview.com/lightweight-charts/).
