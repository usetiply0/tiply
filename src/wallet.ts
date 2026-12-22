import { getWallets } from '@wallet-standard/app'
import { PublicKey, VersionedTransaction } from '@solana/web3.js'
import { network } from './model.ts'
export type Provider = {
  isPhantom?: boolean
  network?: string
  chainId?: string
  supportsMainnet?: () => boolean
  publicKey: PublicKey | null
  connect: (config?: {
    onlyIfTrusted: boolean
  }) => Promise<{ publicKey: PublicKey }>
  disconnect: () => Promise<void>
  signMessage: (
    message: Uint8Array,
    format: 'utf8',
  ) => Promise<{ signature: Uint8Array }>
  signTransaction: (tx: VersionedTransaction) => Promise<VersionedTransaction>
  on: (e: string, cb: (k?: PublicKey) => void) => void
  removeListener?: (e: string, cb: (k?: PublicKey) => void) => void
}
declare global {
  interface Window {
    phantom?: { solana?: Provider }
    solana?: Provider
    solflare?: Provider
  }
}

export const registry = getWallets()
type Wallet = ReturnType<typeof registry.get>[number]
type Account = Wallet['accounts'][number]
type Listener = (key?: PublicKey) => void
const chain = 'solana:mainnet'
function adapter(w: Wallet, injected?: Provider): Provider {
  const f = w.features as unknown as {
    'standard:connect': {
      connect: (opts: {
        silent: boolean
      }) => Promise<{ accounts: readonly Account[] }>
    }
    'standard:disconnect'?: { disconnect: () => Promise<void> }
    'standard:events': {
      on: (
        event: 'change',
        cb: (x: { accounts?: readonly Account[] }) => void,
      ) => () => void
    }
    'solana:signMessage': {
      signMessage: (x: {
        account: Account
        message: Uint8Array
      }) => Promise<{ signature: Uint8Array }[]>
    }
    'solana:signTransaction': {
      signTransaction: (x: {
        account: Account
        transaction: Uint8Array
        chain: string
      }) => Promise<{ signedTransaction: Uint8Array }[]>
    }
  }
  const listeners = new Map<Listener, () => void>()
  function key(a?: Account) {
    if (!a) return null
    const k = new PublicKey(a.publicKey)
    return k.toBase58() === a.address ? k : null
  }
  const supportsMainnet = () =>
    w.chains.includes(chain) && !!w.accounts[0]?.chains.includes(chain)
  return {
    get publicKey() {
      return key(w.accounts[0])
    },
    get network() {
      return injected?.network ?? injected?.chainId
    },
    supportsMainnet,
    async connect(options) {
      const { accounts } = await f['standard:connect'].connect({
        silent: !!options?.onlyIfTrusted,
      })
      const publicKey = key(accounts[0])
      if (!publicKey)
        throw Error('No account shared. Unlock your wallet and retry.')
      return { publicKey }
    },
    async disconnect() {
      await f['standard:disconnect']?.disconnect()
    },
    async signMessage(message) {
      return (
        await f['solana:signMessage'].signMessage({
          account: w.accounts[0],
          message,
        })
      )[0]
    },
    async signTransaction(tx) {
      if (!supportsMainnet()) throw Error('Switch to Solana mainnet.')
      const [out] = await f['solana:signTransaction'].signTransaction({
        account: w.accounts[0],
        transaction: tx.serialize(),
        chain,
      })
      return VersionedTransaction.deserialize(out.signedTransaction)
    },
    on(event, cb) {
      if (event === 'accountChanged') {
        const off = f['standard:events'].on('change', ({ accounts }) => {
          if (accounts) cb(key(accounts[0]) ?? undefined)
        })
        const unregister = registry.on('unregister', (...removed) => {
          if (removed.includes(w)) cb()
        })
        listeners.set(cb, () => {
          off()
          unregister()
        })
      }
    },
    removeListener(_, cb) {
      listeners.get(cb)?.()
      listeners.delete(cb)
    },
  }
}
export function providers() {
  function find(name: string, fallback?: Provider) {
    const w = registry
      .get()
      .find(
        (w) =>
          w.name === name &&
          [
            'standard:connect',
            'standard:events',
            'solana:signMessage',
            'solana:signTransaction',
          ].every((k) => k in w.features),
      )
    return w ? adapter(w, fallback) : fallback
  }
  return {
    Phantom: find(
      'Phantom',
      window.phantom?.solana ||
        (window.solana?.isPhantom ? window.solana : undefined),
    ),
    Solflare: find('Solflare', window.solflare),
  }
}
export function requireMainnet(
  p: Provider | undefined,
  address: string,
  genesis: string,
) {
  if (!p || p.publicKey?.toBase58() !== address)
    throw Error('Reconnect your wallet.')
  const selected = p.network ?? p.chainId
  const valid =
    !!selected && [network, 'mainnet-beta', 'mainnet', chain].includes(selected)
  if (
    genesis !== network ||
    (selected !== undefined && !valid) ||
    !(p.supportsMainnet?.() ?? valid)
  )
    throw Error(
      'Cannot verify mainnet. Switch to Solana mainnet and reconnect with a Wallet Standard wallet.',
    )
}
