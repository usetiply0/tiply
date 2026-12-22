import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { Keypair } from '@solana/web3.js'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const p = await browser.newPage({
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => console.log('error', e.message))
  const url = 'http://127.0.0.1:4182/explore'
  const events = []
  p.on('request', (req) => {
    if (req.url().includes('/api/discovery')) events.push(Date.now())
  })
  const next = () =>
    p
      .waitForResponse((r) => r.url().includes('/api/discovery'), {
        timeout: 30000,
      })
      .then((r) => r.json())
  const initial = next()
  await p.goto(url)
  const data = await initial
  console.log('live', data.state, data.coins.length)
  const second = await next()
  console.log('poll', events[1] - events[0], second.state, second.coins.length)
  assert(Math.abs(events[1] - events[0] - 12000) < 2000)
  const btn = (name) => p.getByRole('button', { name, exact: true })
  for (const [range, seconds] of Object.entries({
    '12m': 720,
    '1h': 3600,
    '6h': 21600,
    '24h': 86400,
    Live: 120,
  })) {
    const wait = next()
    await btn(range).click()
    const { coins } = await wait
    console.log(range, coins.length)
    assert.equal(new Set(coins.map((c) => c.mint)).size, coins.length)
    assert(
      coins.every(
        (c, i) =>
          Date.now() - c.created < seconds * 1000 + 2000 &&
          (!i || coins[i - 1].created >= c.created),
      ),
    )
  }
  const wait = next()
  await btn('24h').click()
  const all = await wait
  if (all.coins.length) {
    await p.locator('.pumpCard').first().waitFor()
    assert.equal(
      await p.locator('.pumpCard').first().getAttribute('href'),
      'https://pump.fun/coin/' + all.coins[0].mint,
    )
    if (all.more) {
      const more = next()
      await btn('Load more').click()
      console.log('expanded', (await more).coins.length)
    }
    const search = next()
    await p.locator('.discoverTools input').fill(all.coins[0].mint)
    assert.equal((await search).coins.length, 1)
    const clear = next()
    await p.locator('.discoverTools input').fill('')
    await clear
  }
  const widths = [360, 390, 430, 768, 1366, 1920]
  async function sizes(label) {
    for (const width of widths) {
      await p.setViewportSize({ width, height: 850 })
      await p.waitForTimeout(180)
      const overflow = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      )
      console.log(label, width, overflow)
      assert.equal(overflow, 0)
      if (width === 360) await p.screenshot({ path: label + '.png' })
    }
  }
  await sizes('explore')
  await p.route('**/api/discovery*', (r) => r.abort())
  await btn('6h').click()
  await btn('Retry now').waitFor()
  await p.unroute('**/api/discovery*')
  await p.locator('.discoverTools input').fill('no-matches-expected-2791911398')
  await p.getByText('No matching launches').waitFor()
  await p.locator('.connect').click()
  await p.getByText(/No supported wallet/).waitFor()
  await p.reload()
  const accounts = [0, 1].map(() => {
    const k = Keypair.generate().publicKey
    return { address: k.toBase58(), bytes: [...k.toBytes()] }
  })
  await p.route('**/api/wallet/*', (r) => r.abort())
  await p.evaluate((items) => {
    window.sigs = 0
    let cb,
      decline = true
    const acc = items.map((a) => ({
      ...a,
      publicKey: new Uint8Array(a.bytes),
      chains: ['solana:mainnet'],
    }))
    const w = {
      name: 'Phantom',
      chains: ['solana:mainnet'],
      accounts: [],
      features: {
        'standard:events': {
          on: (_, fn) => {
            cb = fn
            return () => {}
          },
        },
        'standard:connect': {
          connect: async () => {
            if (decline) {
              decline = false
              throw { code: 4001 }
            }
            w.accounts = [acc[0]]
            return w
          },
        },
        'solana:signMessage': { signMessage: () => window.sigs++ },
        'solana:signTransaction': { signTransaction: () => window.sigs++ },
      },
    }
    window.change = (i) => {
      w.accounts = i < 0 ? [] : [acc[i]]
      cb(w)
    }
    window.dispatchEvent(
      new CustomEvent('wallet-standard:register-wallet', {
        detail: (api) => api.register(w),
      }),
    )
    const publicKey = { toBase58: () => items[0].address }
    window.solflare = {
      publicKey,
      connect: async () => ({ publicKey }),
      disconnect: async () => {},
      on: () => {},
    }
  }, accounts)
  const open = () => p.locator('.connect').click()
  await open()
  const phantom = p.locator('button.provider').filter({ hasText: 'Phantom' })
  await phantom.click()
  await p.getByText(/Connection declined/).waitFor()
  await phantom.click()
  await p.waitForFunction(
    () => localStorage.getItem('tiply.provider') === 'Phantom',
  )
  await p.waitForTimeout(200)
  await p.evaluate(() => window.change(1))
  await p.waitForFunction(
    (a) => document.querySelector('.connect').textContent.includes(a),
    accounts[1].address.slice(0, 5),
  )
  await open()
  await sizes('wallet')
  await btn('Copy ' + accounts[1].address).click()
  assert.equal(
    await p.evaluate(() => navigator.clipboard.readText()),
    accounts[1].address,
  )
  await btn('Disconnect').click()
  await open()
  await p.locator('button.provider').filter({ hasText: 'Solflare' }).click()
  await p.waitForFunction(
    () => localStorage.getItem('tiply.provider') === 'Solflare',
  )
  await open()
  await btn('Disconnect').click()
  assert.equal(await p.evaluate(() => window.sigs), 0)
  console.log('wallet passed')
} finally {
  await browser.close()
}
