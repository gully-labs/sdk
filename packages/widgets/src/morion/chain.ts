/**
 * Morion: chain definition and status (@gullylabs/widgets/morion).
 *
 * Morion is the Gully Labs Arbitrum Orbit L3 (rollup mode) on Arbitrum Sepolia, chain id 7878787.
 * STATUS: TESTNET. The public RPC answers since 2026-12-19 (through Railhaus, no key, 25 requests a second per
 * visitor, no WebSocket). The explorer, faucet and bridge are not open yet (see MORION_SERVICES) and no product
 * contract address is published. Testnet: it may be reset. `isMorionLive()` asks the RPC for its chain id and only
 * says yes when 7878787 answers.
 *
 * Needs `viem` (peer dependency) for `defineChain`.
 */
import { defineChain, type Address, type Chain } from 'viem'

export const MORION_CHAIN_ID = 7878787 as const
/** 7878787 as 0x hex (EIP-3085 / eth_chainId form). */
export const MORION_CHAIN_ID_HEX = '0x783883' as const
/** Arbitrum Sepolia: Morion's parent (settlement) chain. */
export const MORION_PARENT_CHAIN_ID = 421614 as const

/** Lifecycle of Morion as a whole. Moves to 'testnet' only when the chain answers on its public RPC. */
export type MorionStatus = 'soon' | 'testnet'
export const MORION_STATUS: MorionStatus = 'testnet'

/** The public RPC (live). Source: the Morion testnet record, https://morionhq.xyz/testnet/ */
export const MORION_RPC_URLS = ['https://rpc.railhaus.xyz/gullychain/evm/7878787'] as const
/** The block explorer is not open yet: null until it is, never a planned host. */
export const MORION_EXPLORER_URL: string | null = null
/** Everything a developer needs, on one page. */
export const MORION_TESTNET_PAGE_URL = 'https://morionhq.xyz/testnet/'
export const MORION_DOCS_URL = 'https://docs.morionhq.xyz'

/** Extra metadata carried in viem's `chain.custom`. */
export type MorionChainMeta = {
  status: MorionStatus
  /** false since the public RPC answers (2026-12-19) */
  planned: boolean
  parentChainId: typeof MORION_PARENT_CHAIN_ID
  stack: 'arbitrum-orbit-l3-rollup'
  docs: string
}

/** viem `Chain` with Morion's fixed fields spelled out (keeps the published .d.ts portable). */
export type MorionChain = Chain & {
  id: typeof MORION_CHAIN_ID
  testnet: true
  sourceId: typeof MORION_PARENT_CHAIN_ID
  custom: MorionChainMeta
}

/**
 * The viem chain object for Morion testnet. It carries no block explorer until one is open.
 */
export const morion: MorionChain = defineChain({
  id: MORION_CHAIN_ID,
  name: 'Morion Testnet',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: { default: { http: [...MORION_RPC_URLS] } },
  testnet: true,
  sourceId: MORION_PARENT_CHAIN_ID,
  custom: {
    status: MORION_STATUS,
    planned: false,
    parentChainId: MORION_PARENT_CHAIN_ID,
    stack: 'arbitrum-orbit-l3-rollup',
    docs: MORION_DOCS_URL,
  } satisfies MorionChainMeta,
}) as MorionChain

/** Alias so `import { morionTestnet } from ...` also works. */
export const morionTestnet: MorionChain = morion

/**
 * Morion contract addresses. EMPTY on purpose: nothing is deployed on Morion yet. Each entry is filled in a release
 * after its contract is deployed, verified and through the testnet gates. Never put a placeholder here.
 */
export type MorionContractName =
  | 'erc5564Announcer'
  | 'erc6538Registry'
  | 'stealthPay'
  | 'stealthSweeper'
  | 'entryPointV07'
  | 'hybridPQAccountFactory'
  | 'mlDsa44Verifier'
  | 'multicall3'
export const MORION_CONTRACTS: Readonly<Partial<Record<MorionContractName, Address>>> = Object.freeze({})

/** Services around the chain. Each one is 'soon' until it is open. */
export type MorionServiceName = 'rpc' | 'explorer' | 'faucet' | 'bridge'
export const MORION_SERVICES: Readonly<Record<MorionServiceName, MorionStatus>> = Object.freeze({
  rpc: 'testnet',
  explorer: 'soon',
  faucet: 'soon',
  bridge: 'soon',
})

export class MorionNotLiveError extends Error {
  readonly code = 'MORION_NOT_LIVE'
  constructor(message = 'Morion testnet did not answer on its RPC. See https://morionhq.xyz/testnet/') {
    super(message)
    this.name = 'MorionNotLiveError'
  }
}

/** The address of a Morion contract, or a MorionNotLiveError while it is not deployed. */
export function morionContract(name: MorionContractName): Address {
  const a = MORION_CONTRACTS[name]
  if (!a) throw new MorionNotLiveError(`Morion contract "${name}" is not deployed yet`)
  return a
}

export interface IsLiveOptions {
  /** RPC URLs to try, in order. Default: the public RPC. A local dev node with chain id 7878787 works too. */
  rpcUrls?: readonly string[]
  /** per-URL timeout, default 4000 ms */
  timeoutMs?: number
  fetch?: typeof fetch
}

/**
 * True only when one of the RPCs answers `eth_chainId` with 7878787. Never throws: network errors, timeouts, a wrong
 * chain id or a malformed answer all give false.
 */
export async function isMorionLive(opts: IsLiveOptions = {}): Promise<boolean> {
  const f = opts.fetch ?? globalThis.fetch
  if (typeof f !== 'function') return false
  const timeoutMs = opts.timeoutMs ?? 4000
  for (const url of opts.rpcUrls ?? MORION_RPC_URLS) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : undefined
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : undefined
    try {
      const res = await f(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }),
        signal: ctrl?.signal,
      })
      if (!res.ok) continue
      const body = (await res.json()) as { result?: unknown }
      if (typeof body?.result === 'string' && BigInt(body.result) === BigInt(MORION_CHAIN_ID)) return true
    } catch {
      // try the next URL
    } finally {
      if (timer) clearTimeout(timer)
    }
  }
  return false
}

/** Throws MorionNotLiveError unless `isMorionLive(opts)` is true. */
export async function assertMorionLive(opts: IsLiveOptions = {}): Promise<void> {
  if (!(await isMorionLive(opts))) throw new MorionNotLiveError()
}

/** EIP-3085 `wallet_addEthereumChain` parameters. No block explorer is listed until one is open. */
export function morionAddChainParams(rpcUrls: readonly string[] = MORION_RPC_URLS) {
  return {
    chainId: MORION_CHAIN_ID_HEX,
    chainName: 'Morion Testnet',
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
    rpcUrls: [...rpcUrls],
    ...(MORION_EXPLORER_URL ? { blockExplorerUrls: [MORION_EXPLORER_URL] } : {}),
  }
}
