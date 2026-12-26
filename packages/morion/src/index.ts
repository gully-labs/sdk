/**
 * @morion/sdk: the Morion TESTNET (chain 7878787) for viem and ethers apps.
 * Chain definition, a read-only client, the wallet "add network" call, explorer links, faucet reads, prepared bridge
 * transactions and the ML-DSA-44 signature verification precompile. Every address and host comes from the Gully Labs
 * registry at build time. This package never holds a key and never sends a transaction.
 */
export {
  CHAIN_ID,
  CHAIN_ID_HEX,
  CHAIN_NAME,
  NATIVE_CURRENCY,
  PARENT_CHAIN,
  RPC_URL,
  WEBSOCKET_URL,
  EXPLORER_URL,
  FAUCET,
  BRIDGE_URL,
  STATUS_URL,
  TESTNET_PAGE_URL,
  LINKS,
  MLDSA44,
  CONTRACTS,
  PARENT_CONTRACTS,
  LIMITS,
} from './generated.js'
export * from './chain.js'
export * from './client.js'
export * from './faucet.js'
export * from './bridge.js'
export * from './mldsa.js'
export * from './links.js'
