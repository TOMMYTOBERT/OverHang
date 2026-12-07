import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

import type { Watch } from './alerts-core'

// Watched tokens live in their own MMKV file so the background task can read them without the React tree.
const storage = createMMKV({ id: 'overhang-watch' })
const KEY = 'watches'

const load = (): Watch[] => {
  try {
    return JSON.parse(storage.getString(KEY) ?? '[]')
  } catch {
    return []
  }
}

export const $watches = atom<Watch[]>(load())

export function saveWatches(watches: Watch[]) {
  storage.set(KEY, JSON.stringify(watches))
  $watches.set(watches)
}

// The background task runs in the same JS context but may start cold; always read fresh from disk there.
export const reloadWatches = () => {
  const w = load()
  $watches.set(w)
  return w
}

export function setWatch(mint: string, patch: Partial<Watch> & { symbol: string }) {
  const list = load()
  const i = list.findIndex((w) => w.mint === mint)
  // New watch: only report sells from now on, not the backlog.
  if (i === -1) list.push({ mint, lastTradeAt: new Date().toISOString(), ...patch })
  else list[i] = { ...list[i], ...patch }
  saveWatches(list)
}

export function removeWatch(mint: string) {
  saveWatches(load().filter((w) => w.mint !== mint))
}

// Wallets the user follows without connecting them (any address: your cold wallet, a friend, a whale).
const WALLETS_KEY = 'wallets'
const loadWallets = (): string[] => {
  try {
    return JSON.parse(storage.getString(WALLETS_KEY) ?? '[]')
  } catch {
    return []
  }
}
export const $wallets = atom<string[]>(loadWallets())
const saveWallets = (list: string[]) => {
  storage.set(WALLETS_KEY, JSON.stringify(list))
  $wallets.set(list)
}
export const followWallet = (address: string) => saveWallets([...loadWallets().filter((a) => a !== address), address])
export const unfollowWallet = (address: string) => saveWallets(loadWallets().filter((a) => a !== address))
