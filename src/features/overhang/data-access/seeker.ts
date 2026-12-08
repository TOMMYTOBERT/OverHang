import type { SignInPayload, useMobileWallet } from '@wallet-ui/react-native-kit'
import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

import { decodeWalletBytes } from './overhang-core'
import { API } from './use-overhang'

// Seeker owners as confirmed by the server, per wallet address. Only the server decides: it checks a
// Sign-in-with-Solana signature and then the wallet's Seeker Genesis Tokens (proxy/seeker.js). The app remembers the
// answer to show the perks, which are cosmetic: a SEEKER badge and the Seeker-edition coin in the game.
export interface SeekerStatus {
  seeker: boolean
  devices: number
  checkedAt: string
}

const storage = createMMKV({ id: 'overhang-seeker' })
const KEY = 'status'
const load = (): Record<string, SeekerStatus> => {
  try {
    return JSON.parse(storage.getString(KEY) ?? '{}')
  } catch {
    return {}
  }
}
export const $seeker = atom<Record<string, SeekerStatus>>(load())

export const isSeekerOwner = (all: Record<string, SeekerStatus>, address?: string) =>
  !!address && !!all[address]?.seeker
export const anySeekerOwner = (all: Record<string, SeekerStatus>) => Object.values(all).some((s) => s.seeker)

async function post<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(API + path, {
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  })
  const j = await r.json().catch(() => null)
  if (r.status === 404) throw new Error("The Seeker check isn't live on the server yet.")
  if (!r.ok) throw new Error(j?.error ?? `Seeker check failed (${r.status}).`)
  return j as T
}

// The server writes the whole sign-in message (with a one-time code); the wallet signs it for this address; the
// server verifies the signature and looks for Seeker Genesis Tokens on that same address.
export async function verifySeeker(signIn: ReturnType<typeof useMobileWallet>['signIn'], address: string) {
  const issued = await post<SignInPayload & { nonce: string }>('/seeker/nonce')
  const output = await signIn({ ...issued, address })
  const result = await post<{ seeker: boolean; devices: number }>('/seeker/verify', {
    address,
    nonce: issued.nonce,
    signature: decodeWalletBytes(output.signature),
    signedMessage: decodeWalletBytes(output.signedMessage),
  })
  const all = { ...load(), [address]: { ...result, checkedAt: new Date().toISOString() } }
  storage.set(KEY, JSON.stringify(all))
  $seeker.set(all)
  return result
}
