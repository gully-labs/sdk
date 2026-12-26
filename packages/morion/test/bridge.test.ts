import { describe, expect, it, vi } from 'vitest'
import { encodeAbiParameters, encodeEventTopics, toFunctionSelector, type Hex } from 'viem'
import {
  ARB_SYS,
  MorionNotAvailableError,
  PARENT_CONTRACTS,
  bridgeAbi,
  getBridgeBalance,
  isWithdrawalClaimed,
  prepareDeposit,
  prepareWithdraw,
  readWithdrawal,
} from '../src/index'

const TO = '0x96Cf48eA80bb4d40FE98d9Dbe6AFf08624514CE2'
const H: Hex = `0x${'11'.repeat(32)}`

describe('bridge (prepared transactions and reads)', () => {
  it('prepareDeposit: Inbox.depositEth on the parent chain, value = amount', () => {
    const tx = prepareDeposit({ amount: 1000n })
    expect(tx).toEqual({ chainId: 421614, to: PARENT_CONTRACTS.inbox, data: toFunctionSelector('function depositEth()'), value: 1000n })
  })

  it('prepareWithdraw: ArbSys.withdrawEth(destination) on Morion', () => {
    const tx = prepareWithdraw({ to: TO, amount: 5n })
    expect(tx.chainId).toBe(7878787)
    expect(tx.to).toBe(ARB_SYS)
    expect(tx.value).toBe(5n)
    expect(tx.data).toBe(`${toFunctionSelector('function withdrawEth(address)')}${'0'.repeat(24)}${TO.slice(2).toLowerCase()}`)
  })

  it('refuses an amount that is not a positive bigint', () => {
    expect(() => prepareDeposit({ amount: 0n })).toThrow(RangeError)
    expect(() => prepareWithdraw({ to: TO, amount: -1n })).toThrow(RangeError)
    expect(() => prepareDeposit({ amount: 1 as never })).toThrow(RangeError)
  })

  it('getBridgeBalance reads the parent bridge and refuses another chain', async () => {
    const getBalance = vi.fn(async () => 42n)
    expect(await getBridgeBalance({ getChainId: async () => 421614, getBalance } as never)).toBe(42n)
    expect(getBalance).toHaveBeenCalledWith({ address: PARENT_CONTRACTS.bridge })
    await expect(getBridgeBalance({ getChainId: async () => 1, getBalance } as never)).rejects.toBeInstanceOf(MorionNotAvailableError)
  })

  it('readWithdrawal decodes the L2ToL1Tx event of a Morion transaction', async () => {
    const topics = encodeEventTopics({ abi: bridgeAbi, eventName: 'L2ToL1Tx', args: { destination: TO, hash: 7n, position: 3n } })
    const data = encodeAbiParameters(
      [{ type: 'address' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'bytes' }],
      [TO, 19n, 339000000n, 1797700000n, 500n, '0x'],
    )
    const receipt = (logs: unknown[], status = 'success') => ({ getChainId: async () => 7878787, getTransactionReceipt: vi.fn(async () => ({ status, logs })) }) as never
    const other = { address: '0x0000000000000000000000000000000000000001', topics, data }
    const w = await readWithdrawal(receipt([other, { address: ARB_SYS, topics: [H], data: '0x' }, { address: ARB_SYS, topics, data }]), H)
    expect(w).toEqual({ caller: TO, destination: TO, position: 3n, amount: 500n, morionBlock: 19n, timestamp: 1797700000n })
    expect(await readWithdrawal(receipt([other]), H)).toBeNull()
    expect(await readWithdrawal(receipt([{ address: ARB_SYS, topics, data }], 'reverted'), H)).toBeNull()
    await expect(readWithdrawal({ getChainId: async () => 421614, getTransactionReceipt: vi.fn() } as never, H)).rejects.toBeInstanceOf(MorionNotAvailableError)
  })

  it('isWithdrawalClaimed asks the outbox on the parent chain', async () => {
    const readContract = vi.fn(async () => true)
    expect(await isWithdrawalClaimed({ getChainId: async () => 421614, readContract } as never, 0n)).toBe(true)
    expect(readContract.mock.calls[0]![0]).toMatchObject({ address: PARENT_CONTRACTS.outbox, functionName: 'isSpent', args: [0n] })
    await expect(isWithdrawalClaimed({ getChainId: async () => 7878787, readContract } as never, 0n)).rejects.toBeInstanceOf(MorionNotAvailableError)
  })
})
