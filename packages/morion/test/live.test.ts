// Read-only calls against the real Morion testnet. Off by default:  MORION_LIVE=1 npx vitest run test/live.test.ts
import { describe, expect, it } from 'vitest'
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa'
import { parseAbi } from 'viem'
import { ARB_SYS, CONTRACTS, createMorionPublicClient, getFaucetInfo, isMorionTestnetLive, morionTestnet, verifyMlDsa44 } from '../src/index'

const live = process.env.MORION_LIVE === '1'
const multicall3 = parseAbi(['function getChainId() view returns (uint256)', 'function getBlockNumber() view returns (uint256)'])

describe.skipIf(!live)('live Morion testnet (read-only)', () => {
  const client = createMorionPublicClient()

  it('answers with chain id 7878787 and a block number', async () => {
    expect(await isMorionTestnetLive()).toBe(true)
    const [chainId, block] = [await client.getChainId(), await client.getBlockNumber()]
    console.log('LIVE chainId', chainId, 'block', block.toString())
    expect(chainId).toBe(morionTestnet.id)
    expect(block).toBeGreaterThan(0n)
  })

  it('Multicall3 is deployed and answers a contract read', async () => {
    const id = await client.readContract({ address: CONTRACTS.multicall3, abi: multicall3, functionName: 'getChainId' })
    const viaMulticall = await client.multicall({ contracts: [{ address: CONTRACTS.multicall3, abi: multicall3, functionName: 'getBlockNumber' }], allowFailure: false })
    console.log('LIVE Multicall3.getChainId', id.toString(), 'multicall getBlockNumber', viaMulticall[0].toString())
    expect(id).toBe(7878787n)
  })

  it('every listed contract has code, and ArbSys answers', async () => {
    for (const [name, address] of Object.entries(CONTRACTS)) {
      const code = await client.getCode({ address })
      expect(code && code.length > 2, `${name} ${address} has no code`).toBe(true)
    }
    expect((await client.getCode({ address: ARB_SYS }))?.length ?? 0).toBeGreaterThan(2)
  })

  it('the ML-DSA-44 precompile says yes to a valid signature and no to a changed message', async () => {
    const keys = ml_dsa44.keygen(crypto.getRandomValues(new Uint8Array(32)))
    const message = new TextEncoder().encode('morion sdk live test')
    const signature = ml_dsa44.sign(keys.secretKey, message)
    const good = await verifyMlDsa44(client, { publicKey: keys.publicKey, signature, message })
    const bad = await verifyMlDsa44(client, { publicKey: keys.publicKey, signature, message: new TextEncoder().encode('another message') })
    console.log('LIVE mldsa44 valid ->', good, 'changed message ->', bad)
    expect(good).toBe(true)
    expect(bad).toBe(false)
  })

  it('the faucet answers its info', async () => {
    const info = await getFaucetInfo()
    console.log('LIVE faucet drip', info.dripEth, 'chainId', info.chainId, 'head', info.headBlock)
    expect(info.chainId).toBe(7878787)
    expect(info.testnet).toBe(true)
  })
})
