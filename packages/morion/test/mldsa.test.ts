import { describe, expect, it, vi } from 'vitest'
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa'
import { bytesToHex, size } from 'viem'
import { MLDSA44, MorionNotAvailableError, encodeMlDsa44Input, mldsa44Address, verifyMlDsa44 } from '../src/index'

const keys = ml_dsa44.keygen(new Uint8Array(32).fill(7))
const message = new TextEncoder().encode('morion sdk test')
const signature = ml_dsa44.sign(keys.secretKey, message)
const yes = `0x${'00'.repeat(31)}01` as const
const no = `0x${'00'.repeat(32)}` as const

describe('ML-DSA-44 signature verification precompile', () => {
  it('sits at the address the registry names', () => {
    expect(mldsa44Address()).toBe('0x0000000000000000000000000000000000000012')
    expect(MLDSA44).toMatchObject({ publicKeyBytes: 1312, signatureBytes: 2420 })
  })

  it('encodes publicKey ++ signature ++ message as raw bytes', () => {
    expect(ml_dsa44.verify(keys.publicKey, message, signature)).toBe(true)
    const data = encodeMlDsa44Input({ publicKey: keys.publicKey, signature, message })
    expect(size(data)).toBe(1312 + 2420 + message.length)
    expect(data).toBe(`0x${bytesToHex(keys.publicKey).slice(2)}${bytesToHex(signature).slice(2)}${bytesToHex(message).slice(2)}`)
    expect(encodeMlDsa44Input({ publicKey: bytesToHex(keys.publicKey), signature: bytesToHex(signature), message: '0x' })).toHaveLength(2 + 2 * (1312 + 2420))
  })

  it('refuses a key or signature of the wrong length before any call', async () => {
    expect(() => encodeMlDsa44Input({ publicKey: '0x00', signature, message })).toThrow(RangeError)
    expect(() => encodeMlDsa44Input({ publicKey: keys.publicKey, signature: signature.slice(1), message })).toThrow(RangeError)
    const call = vi.fn()
    await expect(verifyMlDsa44({ getChainId: async () => 7878787, call } as never, { publicKey: '0x00', signature, message })).rejects.toBeInstanceOf(RangeError)
    expect(call).not.toHaveBeenCalled()
  })

  it('verifyMlDsa44 makes one eth_call to 0x12 and reads 1 or 0', async () => {
    const call = vi.fn(async () => ({ data: yes }))
    const input = { publicKey: keys.publicKey, signature, message }
    expect(await verifyMlDsa44({ getChainId: async () => 7878787, call } as never, input)).toBe(true)
    expect(call).toHaveBeenCalledWith({ to: mldsa44Address(), data: encodeMlDsa44Input(input) })
    expect(await verifyMlDsa44({ getChainId: async () => 7878787, call: async () => ({ data: no }) } as never, input)).toBe(false)
  })

  it('refuses another chain and a node without the precompile', async () => {
    const input = { publicKey: keys.publicKey, signature, message }
    const call = vi.fn(async () => ({ data: yes }))
    await expect(verifyMlDsa44({ getChainId: async () => 1, call } as never, input)).rejects.toBeInstanceOf(MorionNotAvailableError)
    expect(call).not.toHaveBeenCalled()
    await expect(verifyMlDsa44({ getChainId: async () => 7878787, call: async () => ({ data: undefined }) } as never, input)).rejects.toBeInstanceOf(MorionNotAvailableError)
  })
})
