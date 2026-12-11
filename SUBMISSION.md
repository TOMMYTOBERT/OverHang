# Submission kit (draft — edit freely)

## One-liner

Overhang shows where the top holders of your Solana tokens bought, where they'll sell, and pings you the moment one
of them dumps. Then you sell in one tap from your own wallet.

## Short description (Earn form)

Holders of small Solana tokens live at the mercy of a few big wallets, and can't see them. Overhang uses CoinGecko's
top-holders data (each holder's average buy price and PnL) to find the "walls" above the price where underwater
holders break even and are likely to sell, and opens every token with a 2-second verdict: heavy overhead, some, or
clear air. A live candle chart draws those walls as dashed lines with every top-holder trade marked on it; hold it at
any price to see how many top holders break even on the way and roughly how much they could sell. Watch a token to
get a notification when a top holder sells or the price breaks a wall. Then act from your own wallet: sell now via
Jupiter, or place a real on-chain limit sell just under the next wall (Jupiter Trigger) that fills with the app
closed. Built for Seeker: Mobile Wallet Adapter signing, .skr names for holders, home-screen widget. Every number shows
its coverage; walls are facts about where people bought, not predictions.

## Demo video

Final cut: 2:00, recorded from v1.4.0 on 11 Dec with Michiel's voice. Order: the problem (home), how it works, verdict,
candle chart, crosshair (+38%: 11 holders, about $34k), one holder, alerts, sell now, follow a wallet, Dodge the Dump,
honest limits, end card.

### First script idea (≈ 90 s, kept for reference; not what was recorded)

1. **Hook (10 s).** A real notification: "Blip: top holder #21 is selling · Sold $565". "When you hold a small token,
   this is the moment that matters. Most people find out an hour later."
2. **Trending (10 s).** Home, "Trending on Solana": every row already says "wall +25% · 8% supply" or "clear air above".
   "No wallet needed. Tap one."
3. **Verdict (10 s).** "Heavy overhead: 11% of supply breaks even within 50% of here." The meter fills.
4. **Live chart + drag (25 s).** The line ticks live; orange bands are walls; dots are top-holder buys and sells. Hold
   and drag up: "At +23%, 5 holders break even, about $11.7k they could sell." Switch 1H / 1D / 1W.
5. **Holder (10 s).** Tap a holder: avg buy, −33%, "breaks even if Blip rises 51%". Show a .skr name if one appears.
6. **Act (20 s).** "Sell before the wall": pick the wall, 50%, "Place sell order", approve in the wallet. "A real
   Jupiter limit order. It fills even with the app closed. Overhang never holds funds."
7. **Close (5 s).** "Overhang. Know who you hold with. Data by CoinGecko."

## Checklist before submitting

- [x] Deploy the proxy to Cloudflare (https://overhang-proxy.overhang-app.workers.dev) and build the preview APK (eas.json `preview` env)
- [x] Latest proxy is live (checked 11 Dec: 20s minute candles, https redirect and the /seeker routes all answer)
- [x] Rebuild the APK so it includes the holder gain/loss fix (1.4.0 build 10, Expo, 11 Dec)
- [ ] Test build 10 away from home Wi-Fi
- [x] Record the video
- [x] Upload the video (YouTube) and link it at the top of the README: https://www.youtube.com/shorts/FIsY4V0GEGk
- [x] GitHub release with the APK, linked in the README
- [ ] Push the repo to GitHub (public), link APK + video + repo in the Earn form
