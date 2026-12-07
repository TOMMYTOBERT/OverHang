# Overhang

**Know who you hold with.** An Android app for Solana Seeker that shows where the top holders of your tokens bought,
where they will sell, and tells you the moment one of them does. Then you sell in one tap, from your own wallet.

Built for the Long Tail hackathon (Superteam Earn × CoinGecko), Seeker track.

<p>
  <img src="docs/screenshots/token.png" width="200" alt="Verdict and live wall chart" />
  <img src="docs/screenshots/drag.png" width="200" alt="Drag the chart to see who breaks even" />
  <img src="docs/screenshots/holder.png" width="200" alt="One top holder" />
  <img src="docs/screenshots/how-it-works.png" width="200" alt="How Overhang works" />
</p>

## The problem

When you hold a small Solana token, your result depends on a handful of big wallets. If 10 wallets bought 25% above
today's price, many of them will sell the moment the price gets back to where they bought. If others are sitting on a
5× gain, they can sell into any rally. Holders can't see any of this today. Desktop tools show a list of wallets.
None of them turn it into a sell plan on your phone.

## What Overhang does

| Screen                        | What you see                                                                                                                                                                                                                             |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Your bag**                  | Every token in your wallet that CoinGecko tracks, by value                                                                                                                                                                               |
| **Walls above**               | Where underwater top holders break even, grouped in +25% price bands. A band is a _wall_ only if ≥ 2 wallets and ≥ 3% of supply sit there                                                                                                |
| **Profit-takers below**       | How many top holders are 4× or more up, and how much supply they hold                                                                                                                                                                    |
| **Top holder moves**          | Buys and sells by the top 40 holders, live from the trade feed, each linked to Solscan                                                                                                                                                   |
| **Alerts**                    | A notification when a top holder sells ≥ $100, when price breaks through a wall (≥ 2 holders, ≥ 3% of supply back at break-even), or your take-profit price is reached                                                                   |
| **Sell now**                  | 25 / 50 / 100% to SOL via Jupiter, signed in your own wallet with Mobile Wallet Adapter                                                                                                                                                  |
| **Sell before the wall**      | A real on-chain limit order just below a wall (Jupiter Trigger escrow): pick the wall and 25/50/100%, sign once in your wallet, and it fills even with the app closed. Open orders listed with one-tap cancel. Min $5, expires in 7 days |
| **Verdict**                   | Top of every token: Heavy overhead / Some overhead / Clear air, with how much supply breaks even within +50%                                                                                                                             |
| **Trending with signal**      | Each trending token shows its nearest wall (or clear air) and a 24h sparkline before you even open it                                                                                                                                    |
| **Live wall chart**           | 1H / 1D / 1W price that updates every 20s, with walls as orange bands and every top-holder buy or sell plotted at the price it traded                                                                                                    |
| **Drag to see the sell wall** | Hold and drag on the chart: for any target price it shows how many top holders break even on the way, their % of supply and roughly how much they could sell. Tap near a trade dot to see who traded. A haptic tick at each wall         |
| **Holder detail**             | Tap any top holder: avg buy price, PnL, % of supply, how far from break-even, and their recent trades in the token                                                                                                                       |
| **Share walls**               | Turn a token's walls and chart into an image and share it to X or Telegram                                                                                                                                                               |
| **Follow any wallet**         | Paste any address (your cold wallet, a whale) and see its bag and walls, no connection needed                                                                                                                                            |
| **Seeker .skr names**         | Holders and followed wallets show their primary .skr name (e.g. beeman.skr) instead of an address. Only the primary name the wallet chose, never a name someone sent it                                                                  |
| **Home-screen widget**        | Your watched tokens and the latest top-holder move, refreshed in the background                                                                                                                                                          |

Every number shows its coverage, for example "33 of the top 40 holders, 33% of supply". Walls are facts about where
people bought, not predictions. Tokens with too little data say so instead of guessing.

## Why it only makes sense on a phone

The value is in the moment a top holder sells, and that moment rarely comes while you're at a desk. Overhang checks
in the background, puts the news in a notification and on your home screen, and lets you act on it in one tap with
the wallet already on your phone.

## How it uses CoinGecko

All market data comes from the CoinGecko API (onchain / GeckoTerminal endpoints):

- `/onchain/networks/solana/tokens/{mint}/top_holders?holders=40&include_pnl_details=true` gives each top holder's
  average buy price and unrealized PnL. This is the core of the walls and the profit-takers.
- `/onchain/networks/solana/tokens/{mint}/trades` gives the latest trades across all pools, with the sender's wallet.
  Matched against the top holders, it shows the live holder moves and drives the alerts.
- `/onchain/simple/networks/solana/token_price/{mint}` gives the current price.
- `/onchain/networks/solana/tokens/multi/{mints}` gives name, symbol, logo and price for the tokens in your wallet.
- `/onchain/networks/solana/tokens/{mint}/ohlcv/{minute|hour}` gives the 1H / 1D / 1W live chart and the 24h
  sparklines in the trending list.
- `/onchain/networks/solana/trending_pools` drives the "Trending on Solana" list, which works without a wallet.

The API key never ships in the app. The app calls a small Cloudflare Worker ([`proxy/worker.js`](proxy/worker.js))
that holds the key, only forwards the Solana paths above, and caches responses briefly so many users share one
upstream call.

## Architecture

```
src/features/overhang/
  data-access/overhang-core.ts   pure logic: walls, profit-takers, holder moves, take-profit targets (tested)
  data-access/alerts-core.ts     pure logic: which alerts to send since the last check (tested)
  data-access/use-overhang.ts    CoinGecko (via proxy) + wallet token queries
  data-access/jupiter-sell.ts    Jupiter quote + swap, signed with Mobile Wallet Adapter
  data-access/trigger-core.ts    pure math for limit sells: SOL amount for a USD target (tested)
  data-access/jupiter-trigger.ts Jupiter Trigger: place, list and cancel limit sells
  ui/overhang-ui-wall-chart.tsx  live SVG chart: walls, holder trades, drag readout
  data-access/alerts-task.ts     background check (expo-background-task) + notifications
  data-access/watch-store.ts     watched tokens in MMKV
  widget/                        Android home-screen widget (react-native-android-widget)
proxy/                           Cloudflare Worker + local dev server for the CoinGecko key
```

Started from the official Solana Mobile template (`npx solana-mobile@latest create`, `expo-kit-wallet`): Expo,
React Native, `@solana/kit`, `@wallet-ui/react-native-kit` (Mobile Wallet Adapter), Uniwind and HeroUI Native.

## Run it

```bash
npm install
node --test src/features/overhang/data-access/*.test.ts   # core logic tests

# CoinGecko proxy, locally (reads COINGECKO_API_KEY from an env file)
node proxy/dev-server.mjs ../.env                          # http://localhost:8787

# App: build the dev client once with EAS, then serve JS from your PC
echo "EXPO_PUBLIC_API_URL=http://<your-lan-ip>:8787" > .env.development.local
npx eas-cli build -p android --profile development
npx expo start --dev-client --lan
```

Deploy the proxy: `cd proxy && npx wrangler deploy && npx wrangler secret put CG_KEY`, then build with
`EXPO_PUBLIC_API_URL` set to the Worker URL.

## Honest limits

- Holder data covers the **top 40 holders** (the CoinGecko maximum on Solana). Every screen says how much supply that is.
- Built for **long-tail tokens**. Large tokens often have no buy-price data for their top holders, and the app says so.
- Android limits background checks to about **every 15 minutes**. While the app is open it checks every 2 minutes.
- Sells go through Jupiter with max 3% slippage. Overhang never holds funds or keys.
- Limit sells are priced in SOL at today's rate, so the dollar trigger moves if SOL does. They need at least $5 and
  expire after 7 days; cancel any time to get the tokens back.

Data by [CoinGecko API](https://www.coingecko.com/en/api). On-chain data provided by GeckoTerminal.
