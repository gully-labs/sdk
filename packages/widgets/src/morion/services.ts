/**
 * Morion faucet and bridge clients: INTERFACES ONLY. Neither service exists yet (status: soon). The types below are
 * what the clients will look like; `createMorionFaucetClient()` / `createMorionBridgeClient()` return clients whose
 * every call rejects with MorionNotLiveError, so an app can wire the UI now and switch on with an SDK update.
 */
import type { Address, Hex } from 'viem'
import { MORION_SERVICES, MorionNotLiveError } from './chain.js'

export interface FaucetStatus {
  /** amount per claim in wei (test ETH, no value) */
  amountWei: bigint
  /** seconds between claims for one address */
  cooldownSeconds: number
  /** next time this address may claim, unix seconds, or null if it may claim now */
  nextClaimAt: number | null
}

export interface FaucetClaim {
  txHash: Hex
  amountWei: bigint
}

export interface MorionFaucetClient {
  status(address: Address): Promise<FaucetStatus>
  /** `proof` = the captcha / sign-in token the faucet asks for */
  claim(address: Address, proof: string): Promise<FaucetClaim>
}

export type BridgeDirection = 'deposit' | 'withdraw'

export interface BridgeQuote {
  direction: BridgeDirection
  amountWei: bigint
  /** fee paid on the sending chain, wei */
  feeWei: bigint
  /** expected time until funds arrive, seconds (withdrawals wait for the rollup challenge period) */
  etaSeconds: number
}

export interface BridgeTransfer {
  direction: BridgeDirection
  sourceTxHash: Hex
  status: 'pending' | 'ready-to-claim' | 'done' | 'failed'
  destinationTxHash?: Hex
}

export interface MorionBridgeClient {
  /** deposit = Arbitrum Sepolia -> Morion, withdraw = Morion -> Arbitrum Sepolia */
  quote(direction: BridgeDirection, amountWei: bigint): Promise<BridgeQuote>
  transfers(address: Address): Promise<BridgeTransfer[]>
}

function notLive(service: 'faucet' | 'bridge'): never {
  throw new MorionNotLiveError(`Morion ${service} is not live yet (status: ${MORION_SERVICES[service]})`)
}

export function createMorionFaucetClient(): MorionFaucetClient {
  return {
    status: async () => notLive('faucet'),
    claim: async () => notLive('faucet'),
  }
}

export function createMorionBridgeClient(): MorionBridgeClient {
  return {
    quote: async () => notLive('bridge'),
    transfers: async () => notLive('bridge'),
  }
}
