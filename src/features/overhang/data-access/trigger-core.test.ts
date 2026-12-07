// Run: node --test src/features/overhang/data-access/trigger-core.test.ts
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { expiresAt, orderUsd, takingLamports } from './trigger-core.ts'

test('1000 tokens (6 decimals) at $0.0005 with SOL at $200 asks 0.0025 SOL', () => {
  assert.equal(takingLamports(1_000_000_000n, 6, 0.0005, 200), 2_500_000n)
})

test('very cheap tokens keep precision', () => {
  // 10M tokens at $0.0000004 = $4 = 0.02 SOL at $200
  assert.equal(takingLamports(10_000_000n * 10n ** 6n, 6, 0.0000004, 200), 20_000_000n)
})

test('decimals 9 and missing prices', () => {
  assert.equal(takingLamports(2n * 10n ** 9n, 9, 100, 200), 1_000_000_000n)
  assert.throws(() => takingLamports(1n, 6, 0, 200))
  assert.throws(() => takingLamports(1n, 6, 1, NaN))
})

test('order value and 7-day expiry in unix seconds', () => {
  assert.equal(orderUsd(5_000_000n, 6, 2), 10)
  assert.equal(expiresAt(1_000_000), String(1000 + 7 * 86_400))
})
