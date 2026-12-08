import {
  type Address,
  getBase58Decoder,
  getBase64Encoder,
  getTransactionDecoder,
  type TransactionSendingSigner,
} from '@solana/kit'

import { mainnetRpc } from '@/features/wallet/data-access/mainnet-rpc'

import { SOL_MINT } from './jupiter-sell'
import { expiresAt } from './trigger-core'

// Jupiter Trigger V1: an on-chain limit order held in Jupiter's escrow program, filled by their keepers.
// Keyless on lite-api (checked 7 Dec 2026). V2 needs an API key and a custodial vault, so we stay on V1.
const JUP = 'https://lite-api.jup.ag/trigger/v1'

type Signer = (address: Address, minContextSlot: bigint) => TransactionSendingSigner

async function jup<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(`${JUP}/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const j = await r.json()
  if (!r.ok || j.error) throw new Error(j.cause ?? j.error ?? `Jupiter ${r.status}`)
  return j
}

// The wallet signs and sends Jupiter's prepared transaction. Returns the signature.
async function signAndSend(owner: Address, base64Tx: string, getTransactionSigner: Signer) {
  const tx = getTransactionDecoder().decode(getBase64Encoder().encode(base64Tx))
  const slot = await mainnetRpc.getSlot({ commitment: 'confirmed' }).send()
  const [signature] = await getTransactionSigner(owner, slot).signAndSendTransactions([tx])
  return getBase58Decoder().decode(signature)
}

export async function placeSellOrder(a: {
  owner: Address
  mint: string
  rawMaking: bigint
  lamports: bigint
  getTransactionSigner: Signer
}) {
  const j = await jup<{ transaction: string; order: string }>('createOrder', {
    inputMint: a.mint,
    outputMint: SOL_MINT,
    maker: a.owner,
    payer: a.owner,
    params: {
      makingAmount: a.rawMaking.toString(),
      takingAmount: a.lamports.toString(),
      expiredAt: expiresAt(),
    },
    computeUnitPrice: 'auto',
  })
  return { order: j.order, signature: await signAndSend(a.owner, j.transaction, a.getTransactionSigner) }
}

export interface TriggerOrder {
  orderKey: string
  inputMint: string
  makingAmount: string // UI units
  takingAmount: string // UI units (SOL)
  remainingMakingAmount: string
  expiredAt: string | null
  status: string
}

export async function openOrders(owner: string, mint: string) {
  const q = new URLSearchParams({ user: owner, orderStatus: 'active', inputMint: mint })
  const j = await jup<{ orders: TriggerOrder[] }>(`getTriggerOrders?${q}`)
  return j.orders
}

export async function cancelOrder(owner: Address, order: string, getTransactionSigner: Signer) {
  const j = await jup<{ transaction: string }>('cancelOrder', { maker: owner, order, computeUnitPrice: 'auto' })
  return signAndSend(owner, j.transaction, getTransactionSigner)
}
