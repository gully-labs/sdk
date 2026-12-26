/**
 * The Morion testnet faucet: read-only calls and its address. Test ETH has no value.
 *
 * There is no claim helper on purpose: a payout needs the faucet's own check in the browser, so send people to
 * `faucetUrl()` to claim. Browser calls from other sites are not allowed by the faucet (no CORS); call these from a
 * server, a script or a test.
 */
import type { Address, Hex } from 'viem'
import { MorionNotAvailableError } from './chain.js'
import { FAUCET } from './generated.js'

function base(): string {
  if (!FAUCET) throw new MorionNotAvailableError('The Morion faucet is not live in the registry')
  return FAUCET.url.replace(/\/+$/, '')
}

/** The faucet page. Throws while the faucet is not live. */
export function faucetUrl(): string {
  return `${base()}/`
}

export interface FaucetPayout {
  to: Address
  tx: Hex
  /** unix seconds */
  t: number
  /** test ETH, as a decimal string */
  eth: string
}

export interface FaucetInfo {
  testnet: boolean
  chainId: number
  chainName: string
  /** the address that pays out */
  faucet: Address
  /** null when the faucet could not read the chain */
  balanceEth: string | null
  headBlock: number | null
  /** unix seconds */
  at: number
  /** test ETH per payout */
  dripEth: string
  /** hours between payouts to one address */
  windowHours: number
  payouts?: FaucetPayout[]
  [more: string]: unknown
}

export interface FaucetStatus {
  address: Address
  at: number
  eth: string
  windowHours: number
  /** whether this address could be paid now */
  eligible: boolean
  /** why not, when `eligible` is false */
  code?: string
  retryAfterSec?: number
  nextAt?: number
  last: FaucetPayout | null
  [more: string]: unknown
}

export interface FaucetOptions {
  fetch?: typeof fetch
  /** default 8000 ms */
  timeoutMs?: number
}

export class MorionFaucetError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message)
    this.name = 'MorionFaucetError'
  }
}

async function get<T>(path: string, o: FaucetOptions): Promise<T> {
  const f = o.fetch ?? globalThis.fetch
  if (typeof f !== 'function') throw new MorionFaucetError('no fetch in this runtime; pass options.fetch', 0)
  const ctrl = typeof AbortController === 'function' ? new AbortController() : undefined
  const timer = ctrl ? setTimeout(() => ctrl.abort(), o.timeoutMs ?? 8000) : undefined
  try {
    const res = await f(`${base()}${path}`, { headers: { accept: 'application/json' }, signal: ctrl?.signal })
    const body = (await res.json().catch(() => null)) as (T & { error?: string; code?: string }) | null
    if (!res.ok || !body) throw new MorionFaucetError(body?.error ?? `the faucet answered ${res.status}`, res.status, body?.code)
    return body
  } finally {
    if (timer) clearTimeout(timer)
  }
}

/** What the faucet pays, how often, its balance and its latest payouts. */
export function getFaucetInfo(options: FaucetOptions = {}): Promise<FaucetInfo> {
  return get<FaucetInfo>('/api/info', options)
}

/** Whether an address could be paid now, and its last payout. */
export function getFaucetStatus(address: Address, options: FaucetOptions = {}): Promise<FaucetStatus> {
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) throw new TypeError('address must be a 20-byte 0x hex string')
  return get<FaucetStatus>(`/api/status?address=${address}`, options)
}
