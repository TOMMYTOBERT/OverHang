import {
  type Address,
  getBase58Decoder,
  getBase64Encoder,
  getTransactionDecoder,
  type TransactionSendingSigner,
} from '@solana/kit'

import { mainnetRpc } from '@/features/wallet/data-access/mainnet-rpc'

// Keyless Jupiter Swap API (rate limited, fine for one user tapping "sell").
const JUP = 'https://lite-api.jup.ag/swap/v1'
export const SOL_MINT = 'So11111111111111111111111111111111111111112'
const SLIPPAGE_BPS = 300 // long-tail tokens move fast; 3% max slippage

export interface SellQuote {
  outAmount: string // lamports
  otherAmountThreshold: string // minimum lamports after slippage
  priceImpactPct: string
  [k: string]: unknown // Jupiter wants the whole quote back for /swap
}

export async function quoteSell(mint: string, rawAmount: string): Promise<SellQuote> {
  const r = await fetch(
    `${JUP}/quote?inputMint=${encodeURIComponent(mint)}&outputMint=${SOL_MINT}&amount=${rawAmount}&slippageBps=${SLIPPAGE_BPS}`,
  )
  const j = await r.json()
  if (!r.ok || j.error) throw new Error(j.error ?? `Jupiter quote failed (${r.status})`)
  return j
}

// Builds the swap with Jupiter, then the wallet signs and sends it. Returns the signature.
export async function executeSell({
  owner,
  quote,
  getTransactionSigner,
}: {
  owner: Address
  quote: SellQuote
  getTransactionSigner: (address: Address, minContextSlot: bigint) => TransactionSendingSigner
}) {
  const r = await fetch(`${JUP}/swap`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      quoteResponse: quote,
      userPublicKey: owner,
      dynamicComputeUnitLimit: true,
      prioritizationFeeLamports: 'auto',
    }),
  })
  const j = await r.json()
  if (!r.ok || !j.swapTransaction) throw new Error(j.error ?? `Jupiter swap failed (${r.status})`)

  const tx = getTransactionDecoder().decode(getBase64Encoder().encode(j.swapTransaction))
  const slot = await mainnetRpc.getSlot({ commitment: 'confirmed' }).send()
  const [signature] = await getTransactionSigner(owner, slot).signAndSendTransactions([tx])
  return getBase58Decoder().decode(signature)
}
