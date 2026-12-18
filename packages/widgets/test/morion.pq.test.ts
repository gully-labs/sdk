import { describe, expect, it, vi } from 'vitest'
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa'
import { bytesToHex, decodeFunctionData, hexToBytes, keccak256, size, type Address, type Hex } from 'viem'
import { getUserOperationHash, type UserOperation } from 'viem/account-abstraction'
import { privateKeyToAccount } from 'viem/accounts'
import { MorionNotLiveError } from '../src/morion/chain'
import {
  ENTRY_POINT_V07,
  HYBRID_DUMMY_SIGNATURE,
  HYBRID_SIG_LEN,
  MLDSA44_PUBLIC_KEY_LEN,
  MLDSA44_SIG_LEN,
  encodeCreateAccount,
  encodeExecute,
  encodeExecuteBatch,
  encodeHybridSignature,
  getHybridAccountAddress,
  getHybridUserOpHash,
  hybridPQAccountAbi,
  hybridPQAccountFactoryAbi,
  normalizeEcdsaSignature,
  signHybrid,
  signHybridUserOperation,
  splitHybridSignature,
  verifyHybridSignature,
  type MlDsaSigner,
} from '../src/morion/pq'

// test keys only (throwaway, deterministic)
const owner = privateKeyToAccount('0x4c0883a69102937d6231471b5dbb6204fe5129617082792ae468d01a3f362318')
const pq = ml_dsa44.keygen(hexToBytes(keccak256('0x6d6f72696f6e2d7465737400')))
// @noble/post-quantum 0.4.x: sign(secretKey, msg) with an empty context = FIPS 204 pure ML-DSA, as EIP-8355 wants
const mlDsa: MlDsaSigner = { publicKey: pq.publicKey, sign: (m) => ml_dsa44.sign(pq.secretKey, m) }
const verifyMlDsa = (pk: Uint8Array, m: Uint8Array, s: Uint8Array) => ml_dsa44.verify(pk, m, s)

const userOp: UserOperation<'0.7'> = {
  sender: '0x00000000000000000000000000000000000000aa',
  nonce: 0n,
  callData: encodeExecute('0x00000000000000000000000000000000000000bb', 1n),
  callGasLimit: 100_000n,
  verificationGasLimit: 400_000n,
  preVerificationGas: 60_000n,
  maxFeePerGas: 100_000_000n,
  maxPriorityFeePerGas: 0n,
  signature: HYBRID_DUMMY_SIGNATURE,
}

describe('HybridPQAccount signature layout', () => {
  it('key and signature sizes match ML-DSA-44 (FIPS 204)', () => {
    expect(pq.publicKey.length).toBe(MLDSA44_PUBLIC_KEY_LEN)
    expect(HYBRID_SIG_LEN).toBe(2485)
    expect(size(HYBRID_DUMMY_SIGNATURE)).toBe(HYBRID_SIG_LEN)
  })

  it('signHybrid = EIP-191 ECDSA (65 B) ++ ML-DSA-44 over the raw hash (2420 B), and verifies', async () => {
    const hash = keccak256('0x01')
    const sig = await signHybrid({ hash, ecdsa: owner, mlDsa })
    expect(size(sig)).toBe(HYBRID_SIG_LEN)
    const { ecdsa, mlDsa: ml } = splitHybridSignature(sig)
    expect(ecdsa).toBe(await owner.signMessage({ message: { raw: hash } }))
    expect(ml_dsa44.verify(pq.publicKey, hexToBytes(hash), hexToBytes(ml))).toBe(true)
    expect(await verifyHybridSignature({ hash, signature: sig, owner: owner.address, pqPublicKey: pq.publicKey, verifyMlDsa })).toBe(true)
  })

  it('rejects a wrong owner, a flipped ML-DSA bit, a different hash, a wrong length', async () => {
    const hash = keccak256('0x02')
    const sig = await signHybrid({ hash, ecdsa: owner, mlDsa })
    const base = { hash, signature: sig, owner: owner.address, pqPublicKey: pq.publicKey, verifyMlDsa }
    expect(await verifyHybridSignature({ ...base, owner: '0x0000000000000000000000000000000000000001' })).toBe(false)
    const b = hexToBytes(sig)
    b[100] ^= 1
    expect(await verifyHybridSignature({ ...base, signature: bytesToHex(b) })).toBe(false)
    expect(await verifyHybridSignature({ ...base, hash: keccak256('0x03') })).toBe(false)
    expect(await verifyHybridSignature({ ...base, signature: `${sig}00` as Hex })).toBe(false)
    expect(await verifyHybridSignature({ ...base, signature: HYBRID_DUMMY_SIGNATURE })).toBe(false)
  })

  it('ECDSA part: v 0/1 is normalised to 27/28, high s and bad lengths are refused', () => {
    const r = 'aa'.repeat(32)
    const lowS = '11'.repeat(32)
    expect(normalizeEcdsaSignature(`0x${r}${lowS}00`)).toBe(`0x${r}${lowS}1b`)
    expect(() => normalizeEcdsaSignature(`0x${r}${'ff'.repeat(32)}1b`)).toThrow(/high s/)
    expect(() => normalizeEcdsaSignature(`0x${r}${lowS}05`)).toThrow()
    expect(() => encodeHybridSignature(`0x${r}${lowS}1b`, new Uint8Array(MLDSA44_SIG_LEN - 1))).toThrow()
  })
})

describe('EntryPoint v0.7 user operations', () => {
  it('userOpHash is the v0.7 hash for chain 7878787 and the canonical EntryPoint', () => {
    expect(ENTRY_POINT_V07).toBe('0x0000000071727De22E5E9d8BAf0edAc6f37da032')
    expect(getHybridUserOpHash(userOp)).toBe(
      getUserOperationHash({ chainId: 7878787, entryPointAddress: ENTRY_POINT_V07, entryPointVersion: '0.7', userOperation: userOp }),
    )
    expect(getHybridUserOpHash(userOp, { chainId: 421614 })).not.toBe(getHybridUserOpHash(userOp))
  })

  it('signHybridUserOperation sets a signature both keys made over that hash', async () => {
    const signed = await signHybridUserOperation({ userOperation: userOp, ecdsa: owner, mlDsa })
    const hash = getHybridUserOpHash({ ...userOp, signature: '0x' })
    expect(hash).toBe(getHybridUserOpHash(userOp)) // the hash ignores the signature field
    expect(await verifyHybridSignature({ hash, signature: signed.signature, owner: owner.address, pqPublicKey: pq.publicKey, verifyMlDsa })).toBe(true)
  })

  it('callData and factoryData encode against the account and factory ABIs', () => {
    const to: Address = '0x00000000000000000000000000000000000000bb'
    const batch = decodeFunctionData({ abi: hybridPQAccountAbi, data: encodeExecuteBatch([{ to, value: 2n }, { to, data: '0x1234' }]) })
    expect(batch.functionName).toBe('executeBatch')
    expect(batch.args).toEqual([[to, to], [2n, 0n], ['0x', '0x1234']])
    const create = decodeFunctionData({ abi: hybridPQAccountFactoryAbi, data: encodeCreateAccount({ owner: owner.address, pqPublicKey: pq.publicKey }) })
    expect(create.functionName).toBe('createAccount')
    expect(create.args[1]).toBe(bytesToHex(pq.publicKey))
    expect(create.args[2]).toBe('0x0000000000000000000000000000000000000000')
    expect(() => encodeCreateAccount({ owner: owner.address, pqPublicKey: '0x1234' })).toThrow()
  })
})

describe('getHybridAccountAddress (not-live guard)', () => {
  it('refuses while no factory is deployed on Morion, or on another chain', async () => {
    const readContract = vi.fn()
    await expect(
      getHybridAccountAddress({ client: { getChainId: async () => 7878787, readContract } as never, owner: owner.address, pqPublicKey: pq.publicKey }),
    ).rejects.toBeInstanceOf(MorionNotLiveError)
    await expect(
      getHybridAccountAddress({
        client: { getChainId: async () => 421614, readContract } as never,
        factory: '0x00000000000000000000000000000000000000ff',
        owner: owner.address,
        pqPublicKey: pq.publicKey,
      }),
    ).rejects.toBeInstanceOf(MorionNotLiveError)
    expect(readContract).not.toHaveBeenCalled()
  })

  it('reads getAddress from the factory on chain 7878787', async () => {
    const readContract = vi.fn(async () => '0x00000000000000000000000000000000000000cc')
    const a = await getHybridAccountAddress({
      client: { getChainId: async () => 7878787, readContract } as never,
      factory: '0x00000000000000000000000000000000000000ff',
      owner: owner.address,
      pqPublicKey: pq.publicKey,
    })
    expect(a).toBe('0x00000000000000000000000000000000000000cc')
    expect((readContract.mock.calls[0] as unknown as [{ functionName: string }])[0].functionName).toBe('getAddress')
  })
})
