/**
 * Read-only clients for the Morion testnet. The public RPC is served by Railhaus without a key.
 */
import { createPublicClient, http, type HttpTransportConfig, type PublicClient } from 'viem'
import { morionTestnet } from './chain.js'
import { CHAIN_ID, RPC_URL } from './generated.js'

export interface MorionClientOptions {
  /** Another RPC address for chain 7878787 (a local node, a Railhaus key address). Default: the public RPC. */
  rpcUrl?: string
  /** Passed to viem's `http()` transport: timeout, retryCount, batch, fetchOptions. */
  transport?: HttpTransportConfig
}

/** A viem public client on Morion testnet. It only reads; this package never holds a key. */
export function createMorionPublicClient(options: MorionClientOptions = {}): PublicClient {
  return createPublicClient({
    chain: morionTestnet,
    transport: http(options.rpcUrl ?? RPC_URL, options.transport),
  }) as PublicClient
}

export interface IsLiveOptions {
  rpcUrl?: string
  /** default 4000 ms */
  timeoutMs?: number
  fetch?: typeof fetch
}

/**
 * True only when the RPC answers `eth_chainId` with 7878787. Never throws: a network error, a timeout, another chain
 * id or a malformed answer all give false.
 */
export async function isMorionTestnetLive(options: IsLiveOptions = {}): Promise<boolean> {
  const f = options.fetch ?? globalThis.fetch
  if (typeof f !== 'function') return false
  const ctrl = typeof AbortController === 'function' ? new AbortController() : undefined
  const timer = ctrl ? setTimeout(() => ctrl.abort(), options.timeoutMs ?? 4000) : undefined
  try {
    const res = await f(options.rpcUrl ?? RPC_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }),
      signal: ctrl?.signal,
    })
    if (!res.ok) return false
    const body = (await res.json()) as { result?: unknown }
    return typeof body?.result === 'string' && BigInt(body.result) === BigInt(CHAIN_ID)
  } catch {
    return false
  } finally {
    if (timer) clearTimeout(timer)
  }
}
