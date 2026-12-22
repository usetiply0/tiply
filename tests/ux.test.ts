import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { historyStore } from '../server/history.ts'
import { Keypair } from '@solana/web3.js'
import { network } from '../src/model.ts'
import { requireMainnet, type Provider } from '../src/wallet.ts'

test('Observed windows use block times, retain history, deduplicate and bound results', () => {
  const db = new DatabaseSync(':memory:')
  const store = historyStore(db, () => undefined)
  const now = 100000000
  const coins = [0, 121, 721, 3601, 21601, 86401, -1].map((seconds) => ({
    mint: String(seconds),
    creator: 'owner',
    name: 'Name',
    symbol: 'ABC',
    image: null,
    created: now - seconds * 1000,
  }))
  const data = {
    coins: [...coins, ...coins],
    updated: now,
    state: 'ready' as const,
    retry: 0,
  }
  for (const [i, range] of ['Live', '12m', '1h', '6h', '24h'].entries()) {
    const page = store.page(data, { range, q: '$abc' }, now)
    assert.deepEqual(
      page.coins.map((c) => c.mint),
      coins.slice(0, i + 1).map((c) => c.mint),
    )
  }
  assert.equal(store.page(data, { q: '%' }, now).coins.length, 0)
  const many = {
    ...data,
    updated: now + 1,
    coins: Array.from({ length: 110 }, (_, i) => ({
      ...coins[0],
      mint: 'a' + i,
    })),
  }
  assert.equal(store.page(many, {}, now).coins.length, 12)
  assert.equal(store.page(many, { limit: 1000 }, now).coins.length, 96)
  assert.equal(
    historyStore(db, () => undefined).page(
      { ...data, updated: null, coins: [] },
      { q: 'a109' },
      now,
    ).coins.length,
    1,
  )
  db.close()
})
test('Preparation rejects wrong chain, unknown network, wrong account or wrong genesis', () => {
  const publicKey = Keypair.generate().publicKey,
    address = publicKey.toBase58()
  const p = { publicKey } as Provider
  assert.throws(() => requireMainnet(p, address, network))
  p.network = 'devnet'
  assert.throws(() => requireMainnet(p, address, network))
  p.network = 'mainnet-beta'
  requireMainnet(p, address, network)
  assert.throws(() => requireMainnet(p, 'other', network))
  assert.throws(() => requireMainnet(p, address, 'wrong'))
  p.supportsMainnet = () => false
  assert.throws(() => requireMainnet(p, address, network))
})
