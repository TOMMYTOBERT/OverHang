// Pure math for a Jupiter Trigger (limit) sell order: token -> SOL at a USD target. Runs under plain Node for tests.

export const MIN_ORDER_USD = 5 // Jupiter rejects smaller orders
export const ORDER_DAYS = 7

// Lamports to ask for when selling `rawMaking` (smallest units) of a token with `decimals` at `targetUsd` each.
// Jupiter orders are priced in SOL, so the USD target is converted at today's SOL price.
export function takingLamports(rawMaking: bigint, decimals: number, targetUsd: number, solUsd: number): bigint {
  if (!(targetUsd > 0) || !(solUsd > 0)) throw new Error('Missing price')
  // Nano-lamports per whole token, so a $0.0000004 token doesn't round to 0 lamports.
  const nanoLamportsPerToken = BigInt(Math.round((targetUsd / solUsd) * 1e18))
  return (rawMaking * nanoLamportsPerToken) / (10n ** BigInt(decimals) * 1_000_000_000n)
}

export function orderUsd(rawMaking: bigint, decimals: number, priceUsd: number) {
  return (Number(rawMaking) / 10 ** decimals) * priceUsd
}

export const expiresAt = (now = Date.now()) => String(Math.floor(now / 1000) + ORDER_DAYS * 86_400)
