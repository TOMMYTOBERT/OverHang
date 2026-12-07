# Submission kit (draft — edit freely)

## One-liner

Overhang shows where the top holders of your Solana tokens bought, where they'll sell, and pings you the moment one
of them dumps. Then you sell in one tap from your own wallet.

## Short description (Earn form)

Holders of small Solana tokens live at the mercy of a few big wallets, and can't see them. Overhang uses CoinGecko's
top-holders data (with each holder's average buy price and PnL) to draw the "walls" above the price where underwater
holders break even and sell, counts the holders sitting on big gains below, and matches the live trade feed against
the top 40 holders to show their buys and sells. Watch a token and you get a notification (and a home-screen widget
update) when a top holder sells, or when your take-profit just below the next wall is reached. Tap it, and sell 25,
50 or 100% to SOL via Jupiter, signed with Mobile Wallet Adapter. Every number shows its coverage; walls are facts
about where people bought, not predictions.

## Demo video script (≈ 2 min, screen-record the phone)

1. **Hook (10 s).** Home screen with the widget: "HKR: #11 sold $1.2k · 4m". "This is the moment that matters when
   you hold a small token. Most people find out an hour later."
2. **Open the app (15 s).** Intro screen, "Trending on Solana". "Works without a wallet. Tap any token."
3. **Walls (30 s).** HKR: three orange walls between +0 and +75%. "36 of the top 40 holders have a known buy price.
   Nine of them break even within 25% of here: 16% of supply that wants out. That's the overhang."
4. **Profit-takers + moves (15 s).** "Three top holders are 4× up. And here's every buy and sell by the top 40, live,
   linked to Solscan."
5. **Alerts (20 s).** Tap "Take-profit alert at $0.000116 (before +25% wall)". Show the notification permission and
   the token appearing under "Watching". Show a real notification if one fired.
6. **Sell (25 s).** Connect wallet, "Sell now", 25%, quote with price impact, approve in the wallet, Solscan link.
   "Jupiter routes it; I sign in my own wallet. Overhang never holds funds."
7. **Close (10 s).** "Overhang. Know who you hold with. Data by CoinGecko."

## Checklist before submitting

- [x] Deploy the proxy to Cloudflare (https://overhang-proxy.overhang-app.workers.dev) and build the preview APK (eas.json `preview` env)
- [ ] Install the preview APK, test away from home Wi-Fi
- [ ] Record the video
- [ ] Push the repo to GitHub (public), link APK + video + repo in the Earn form
