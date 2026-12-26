/**
 * The Morion testnet chain definition for viem, an ethers-compatible config and the wallet "add network" call.
 * Every value comes from src/generated.ts (the Gully Labs registry). Morion is a TESTNET: it can be reset.
 */
import { defineChain, type Address, type Chain } from 'viem'
import {
  CHAIN_ID,
  CHAIN_ID_HEX,
  CHAIN_NAME,
  CONTRACTS,
  EXPLORER_URL,
  LINKS,
  NATIVE_CURRENCY,
  PARENT_CHAIN,
  PARENT_CONTRACTS,
  RPC_URL,
  WEBSOCKET_URL,
} from './generated.js'

const noSlash = (u: string) => u.replace(/\/+$/, '')

/** The block explorer address without a trailing slash, or null while no explorer is live. */
export const explorerUrl: string | null = EXPLORER_URL ? noSlash(EXPLORER_URL) : null

/** viem `Chain` with Morion's fixed fields spelled out (keeps the published .d.ts portable). */
export type MorionTestnet = Chain & {
  id: typeof CHAIN_ID
  name: typeof CHAIN_NAME
  testnet: true
  sourceId: (typeof PARENT_CHAIN)['chainId']
}

/** Morion testnet (chain 7878787) as a viem chain. `testnet` is true; `sourceId` is the parent chain. */
export const morionTestnet: MorionTestnet = defineChain({
  id: CHAIN_ID,
  name: CHAIN_NAME,
  nativeCurrency: { ...NATIVE_CURRENCY },
  rpcUrls: { default: { http: [RPC_URL], ...(WEBSOCKET_URL ? { webSocket: [WEBSOCKET_URL] } : {}) } },
  ...(explorerUrl ? { blockExplorers: { default: { name: `${LINKS.morion.name} Explorer`, url: explorerUrl } } } : {}),
  contracts: { multicall3: { address: CONTRACTS.multicall3 } },
  testnet: true,
  sourceId: PARENT_CHAIN.chainId,
}) as MorionTestnet

/**
 * For ethers v6: `new JsonRpcProvider(morionEthers.rpcUrl, morionEthers.network, { staticNetwork: true })`.
 * Plain data, so this package does not depend on ethers.
 */
export const morionEthers = Object.freeze({
  rpcUrl: RPC_URL,
  network: Object.freeze({ chainId: CHAIN_ID, name: 'morion-testnet' }),
})

export type MorionContractName = keyof typeof CONTRACTS
export type ParentContractName = keyof typeof PARENT_CONTRACTS

/** The address of a contract on Morion testnet. Throws for a name the registry does not list. */
export function morionContract(name: MorionContractName): Address {
  const a = (CONTRACTS as Record<string, Address | undefined>)[name]
  if (!a) throw new MorionNotAvailableError(`"${String(name)}" is not a contract the registry lists on ${CHAIN_NAME}`)
  return a
}

/** The address of a rollup or token-bridge contract on the parent chain. Throws while the bridge is not live. */
export function parentContract(name: ParentContractName): Address {
  const a = (PARENT_CONTRACTS as Record<string, Address | undefined>)[name]
  if (!a) throw new MorionNotAvailableError(`"${String(name)}" is not listed on ${PARENT_CHAIN.name} (the bridge is not live in the registry)`)
  return a
}

/** Thrown when something is asked for that is not live on the Morion testnet. Nothing is faked instead. */
export class MorionNotAvailableError extends Error {
  readonly code = 'MORION_NOT_AVAILABLE'
  constructor(message: string) {
    super(message)
    this.name = 'MorionNotAvailableError'
  }
}

export interface AddEthereumChainParameter {
  chainId: string
  chainName: string
  nativeCurrency: { name: string; symbol: string; decimals: number }
  rpcUrls: string[]
  blockExplorerUrls?: string[]
}

/** EIP-3085 `wallet_addEthereumChain` parameters for the Morion testnet. */
export function addToWalletParams(): AddEthereumChainParameter {
  return {
    chainId: CHAIN_ID_HEX,
    chainName: CHAIN_NAME,
    nativeCurrency: { ...NATIVE_CURRENCY },
    rpcUrls: [RPC_URL],
    ...(explorerUrl ? { blockExplorerUrls: [explorerUrl] } : {}),
  }
}

/** Any EIP-1193 provider (`window.ethereum`, a wallet SDK's provider). */
export interface Eip1193Provider {
  request(args: { method: string; params?: unknown[] | object }): Promise<unknown>
}

/**
 * Asks the wallet to add the Morion testnet (EIP-3085), then to switch to it (EIP-3326). The wallet shows its own
 * prompt; the person can refuse, and that rejection is thrown as the wallet gave it.
 */
export async function addToWallet(provider: Eip1193Provider): Promise<void> {
  await provider.request({ method: 'wallet_addEthereumChain', params: [addToWalletParams()] })
  await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: CHAIN_ID_HEX }] })
}

const HASH = /^0x[0-9a-fA-F]{64}$/
const ADDR = /^0x[0-9a-fA-F]{40}$/

function explorer(): string {
  if (!explorerUrl) throw new MorionNotAvailableError('The Morion explorer is not live in the registry')
  return explorerUrl
}

/** Explorer page of a transaction on Morion testnet. */
export function explorerTxUrl(hash: string): string {
  if (!HASH.test(hash)) throw new TypeError('hash must be a 32-byte 0x hex string')
  return `${explorer()}/tx/${hash}`
}

/** Explorer page of an address on Morion testnet. */
export function explorerAddressUrl(address: string): string {
  if (!ADDR.test(address)) throw new TypeError('address must be a 20-byte 0x hex string')
  return `${explorer()}/address/${address}`
}
