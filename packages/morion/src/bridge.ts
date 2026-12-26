/**
 * The Morion testnet bridge for test ETH, between the parent chain (Arbitrum Sepolia) and Morion.
 *
 * This module prepares transaction objects and reads status. It never signs and never sends: hand a prepared
 * transaction to the person's own wallet, after simulating it (`client.call`) on the chain named in `chainId`.
 *
 *   deposit   parent -> Morion   Inbox.depositEth() on the parent chain; arrives on Morion in well under a minute
 *   withdraw  Morion -> parent   ArbSys.withdrawEth(destination) on Morion; it can be finished on the parent chain
 *                                only after an assertion holding it is confirmed there (hours). Finish it on the
 *                                bridge page (`BRIDGE_URL`): this version has no helper for that step.
 *
 * Test ETH from the faucet is made on Morion and is not held in the parent bridge, so a withdrawal can only be paid
 * from what deposits left there (`getBridgeBalance`).
 */
import { decodeEventLog, encodeFunctionData, parseAbi, type Address, type Hex, type PublicClient } from 'viem'
import { MorionNotAvailableError, parentContract } from './chain.js'
import { BRIDGE_URL, CHAIN_ID, PARENT_CHAIN } from './generated.js'

/** ArbSys, a system contract every Arbitrum Nitro chain has at this fixed address (part of the node, not deployed). */
export const ARB_SYS: Address = '0x0000000000000000000000000000000000000064'

export const bridgeAbi = parseAbi([
  'function depositEth() payable returns (uint256)',
  'function withdrawEth(address destination) payable returns (uint256)',
  'event L2ToL1Tx(address caller, address indexed destination, uint256 indexed hash, uint256 indexed position, uint256 arbBlockNum, uint256 ethBlockNum, uint256 timestamp, uint256 callvalue, bytes data)',
  'function isSpent(uint256 index) view returns (bool)',
])

/** A transaction for the person's wallet to sign. `chainId` is the chain it must be sent on. */
export interface PreparedTransaction {
  chainId: number
  to: Address
  data: Hex
  value: bigint
}

function requireBridge(): void {
  if (!BRIDGE_URL) throw new MorionNotAvailableError('The Morion bridge is not live in the registry')
}

function requireAmount(amount: bigint): void {
  if (typeof amount !== 'bigint' || amount <= 0n) throw new RangeError('amount must be a bigint above 0, in wei')
}

/**
 * A deposit of test ETH from the parent chain to Morion: send it on the parent chain. The same address receives it on
 * Morion when the sender is a plain wallet; a contract sender is credited at its aliased address (Arbitrum's rule).
 */
export function prepareDeposit(args: { amount: bigint }): PreparedTransaction {
  requireBridge()
  requireAmount(args.amount)
  return {
    chainId: PARENT_CHAIN.chainId,
    to: parentContract('inbox'),
    data: encodeFunctionData({ abi: bridgeAbi, functionName: 'depositEth' }),
    value: args.amount,
  }
}

/** The start of a withdrawal of test ETH from Morion to `to` on the parent chain: send it on Morion. */
export function prepareWithdraw(args: { to: Address; amount: bigint }): PreparedTransaction {
  requireBridge()
  requireAmount(args.amount)
  return {
    chainId: CHAIN_ID,
    to: ARB_SYS,
    data: encodeFunctionData({ abi: bridgeAbi, functionName: 'withdrawEth', args: [args.to] }),
    value: args.amount,
  }
}

async function requireChain(client: Pick<PublicClient, 'getChainId'>, id: number, name: string): Promise<void> {
  const got = await client.getChainId()
  if (got !== id) throw new MorionNotAvailableError(`this call needs a client on ${name} (${id}); the client is on chain ${got}`)
}

/** Test ETH held by the bridge on the parent chain, in wei: the most that withdrawals can be paid from. */
export async function getBridgeBalance(parentClient: Pick<PublicClient, 'getChainId' | 'getBalance'>): Promise<bigint> {
  requireBridge()
  await requireChain(parentClient, PARENT_CHAIN.chainId, PARENT_CHAIN.name)
  return parentClient.getBalance({ address: parentContract('bridge') })
}

export interface Withdrawal {
  /** who started it on Morion */
  caller: Address
  /** who receives it on the parent chain */
  destination: Address
  /** its position in the outbox; pass it to `isWithdrawalClaimed` */
  position: bigint
  amount: bigint
  morionBlock: bigint
  /** unix seconds */
  timestamp: bigint
}

/** Reads a withdrawal from the Morion transaction that started it. Null when that transaction started none. */
export async function readWithdrawal(
  morionClient: Pick<PublicClient, 'getChainId' | 'getTransactionReceipt'>,
  hash: Hex,
): Promise<Withdrawal | null> {
  requireBridge()
  await requireChain(morionClient, CHAIN_ID, 'the Morion testnet')
  const receipt = await morionClient.getTransactionReceipt({ hash })
  if (receipt.status !== 'success') return null
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== ARB_SYS.toLowerCase()) continue
    try {
      const e = decodeEventLog({ abi: bridgeAbi, data: log.data, topics: log.topics })
      if (e.eventName !== 'L2ToL1Tx') continue
      const a = e.args
      return { caller: a.caller, destination: a.destination, position: a.position, amount: a.callvalue, morionBlock: a.arbBlockNum, timestamp: a.timestamp }
    } catch {
      // another ArbSys event
    }
  }
  return null
}

/** Whether a withdrawal was already finished (paid out) on the parent chain. */
export async function isWithdrawalClaimed(
  parentClient: Pick<PublicClient, 'getChainId' | 'readContract'>,
  position: bigint,
): Promise<boolean> {
  requireBridge()
  await requireChain(parentClient, PARENT_CHAIN.chainId, PARENT_CHAIN.name)
  return parentClient.readContract({ address: parentContract('outbox'), abi: bridgeAbi, functionName: 'isSpent', args: [position] }) as Promise<boolean>
}
