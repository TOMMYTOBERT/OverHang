// Seeker owner check. Sign-in-with-Solana proves the caller controls the wallet; then the wallet's Token-2022 accounts
// are checked for a Seeker Genesis Token (one is minted per Seeker phone). Both halves run here, never in the app:
// a patched app could claim anything. Follows the seeker-genesis-token skill (.agents/skills).
import { getSeekerGenesisTokens } from '@solana-mobile/skr-genesis-token'
import { address as toAddress, createSolanaRpc, getBase58Encoder } from '@solana/kit'
import { verifySignIn } from '@solana/wallet-standard-util'

const TTL_MS = 5 * 60_000
// The app's wallet identity is overhang://overhang, so the wallet shows a domain that matches the app asking.
const DOMAIN = 'overhang'
const URI = 'overhang://overhang'
const MAX_BODY = 4096
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

// One-time sign-in payloads. A Durable Object handles one event at a time, and its storage calls hold other events
// back, so reading a payload and deleting it can't interleave with a second request: each signature works once.
export class SeekerNonces {
  constructor(state) {
    this.storage = state.storage
  }

  async fetch(request) {
    const { op, nonce, payload } = await request.json()
    if (op === 'issue') {
      await this.storage.put(nonce, { payload, expires: Date.now() + TTL_MS })
      if ((await this.storage.getAlarm()) === null) await this.storage.setAlarm(Date.now() + 2 * TTL_MS)
      return Response.json({ ok: true })
    }
    if (op === 'consume') {
      const entry = await this.storage.get(nonce)
      if (!entry) return Response.json({ payload: null })
      await this.storage.delete(nonce)
      return Response.json({ payload: entry.expires > Date.now() ? entry.payload : null })
    }
    return new Response('bad op', { status: 400 })
  }

  // Sweep payloads nobody came back for.
  async alarm() {
    const now = Date.now()
    const all = await this.storage.list()
    const stale = [...all].filter(([, v]) => v.expires <= now).map(([k]) => k)
    for (let i = 0; i < stale.length; i += 128) await this.storage.delete(stale.slice(i, i + 128))
    if (all.size > stale.length) await this.storage.setAlarm(now + 2 * TTL_MS)
  }
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })

async function nonces(env, op, nonce, payload) {
  const stub = env.SEEKER_NONCES.get(env.SEEKER_NONCES.idFromName('nonces'))
  const r = await stub.fetch('https://nonces/', { method: 'POST', body: JSON.stringify({ op, nonce, payload }) })
  return r.json()
}

// Reads a request body but stops as soon as it passes `max` bytes (a missing content-length can't be trusted).
async function readCapped(request, max) {
  if (!request.body) return ''
  const reader = request.body.getReader()
  const chunks = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  const all = new Uint8Array(size)
  let at = 0
  for (const c of chunks) {
    all.set(c, at)
    at += c.byteLength
  }
  return new TextDecoder().decode(all)
}

const isBytes = (a, min, max) =>
  Array.isArray(a) && a.length >= min && a.length <= max && a.every((b) => Number.isInteger(b) && b >= 0 && b <= 255)

export async function handleSeeker(request, env, path) {
  // SOLANA_RPC_URL must be a mainnet RPC with its own key: Solana's public endpoint refuses requests from Workers
  // (it blocks anything carrying the CF-Worker header), and SGTs only exist on mainnet.
  if (!env.SEEKER_NONCES || !env.SOLANA_RPC_URL)
    return json({ error: 'Seeker check is not set up on this server.' }, 503)
  if (request.method !== 'POST') return json({ error: 'POST only' }, 405)

  // Step 1: issue the whole sign-in payload, so every field the signature covers is ours, not the caller's.
  if (path === '/seeker/nonce') {
    const issuedAt = new Date()
    const nonce = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('')
    const payload = {
      chainId: 'solana:mainnet',
      domain: DOMAIN,
      expirationTime: new Date(issuedAt.getTime() + TTL_MS).toISOString(),
      issuedAt: issuedAt.toISOString(),
      nonce,
      statement: 'Sign in to Overhang to check this wallet holds a Seeker Genesis Token.',
      uri: URI,
      version: '1',
    }
    await nonces(env, 'issue', nonce, payload)
    return json(payload)
  }

  if (path === '/seeker/verify') {
    if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) return json({ error: 'Request too large.' }, 413)
    const text = await readCapped(request, MAX_BODY)
    if (text === null) return json({ error: 'Request too large.' }, 413)
    let body
    try {
      body = JSON.parse(text)
    } catch {
      return json({ error: 'Bad request.' }, 400)
    }
    const { address, nonce, signature, signedMessage } = body ?? {}
    // Shape checks first: every one of these values is chosen by the caller.
    if (typeof address !== 'string' || !BASE58.test(address)) return json({ error: 'Bad address.' }, 400)
    if (typeof nonce !== 'string' || !/^[0-9a-f]{32}$/.test(nonce)) return json({ error: 'Bad sign-in.' }, 400)
    if (!isBytes(signature, 64, 64) || !isBytes(signedMessage, 1, 2048)) return json({ error: 'Bad signature.' }, 400)
    // The key the signature is checked against comes from the address, never from the request.
    const publicKey = getBase58Encoder().encode(address)
    if (publicKey.length !== 32) return json({ error: 'Bad address.' }, 400)

    // Step 2: take the payload out (single use), then check the signature covers exactly it, for this address.
    const { payload: issued } = await nonces(env, 'consume', nonce)
    if (!issued) return json({ error: 'That sign-in expired or was already used. Try again.' }, 401)
    const valid = verifySignIn(
      { ...issued, address },
      {
        account: { address, chains: [], features: [], publicKey },
        signature: new Uint8Array(signature),
        signedMessage: new Uint8Array(signedMessage),
      },
    )
    if (!valid) return json({ error: 'The signature does not match this wallet.' }, 401)

    // Step 3: Seeker Genesis Tokens held by the address the signature was just verified for.
    let devices
    try {
      const rpc = createSolanaRpc(env.SOLANA_RPC_URL)
      devices = (await getSeekerGenesisTokens(rpc, toAddress(address))).length
    } catch (e) {
      // An RPC failure is not "you have no Seeker": say so, don't answer false.
      console.error('Seeker Genesis Token lookup failed:', e?.message ?? e, e?.cause?.message ?? '')
      return json({ error: 'Could not reach Solana right now. Try again in a minute.' }, 503)
    }
    return json({ seeker: devices > 0, devices })
  }

  return json({ error: 'not found' }, 404)
}
