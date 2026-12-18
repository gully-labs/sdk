import { describe, expect, it, vi } from 'vitest'
import type { Address, Hex } from 'viem'
import { privateKeyToAddress } from 'viem/accounts'
import { MorionNotLiveError } from '../src/morion/chain'
import {
  STEALTH_SCHEME_ID,
  checkStealthAnnouncement,
  computeStealthPrivateKey,
  decodeStealthMetadata,
  deriveStealthKeysFromSignature,
  encodeEthStealthMetadata,
  generateStealthAddress,
  generateStealthKeys,
  matchAnnouncements,
  parseStealthMetaAddress,
  scanAnnouncements,
  stealthKeysFromPrivate,
  stealthMetaAddressOf,
  stealthMetaAddressURI,
  type Announcement,
} from '../src/morion/stealth'

// fixed keys so the vector below is stable
const SPEND: Hex = '0x1111111111111111111111111111111111111111111111111111111111111111'
const VIEW: Hex = '0x2222222222222222222222222222222222222222222222222222222222222222'
const EPH: Hex = '0x3333333333333333333333333333333333333333333333333333333333333333'
const ANNOUNCER: Address = '0x55649E01B5Df198D18D95b5cc5051630cfD45564'

function announce(meta: string, amount = 10n ** 15n, eph?: Hex): Announcement {
  const g = generateStealthAddress(meta, eph)
  return {
    schemeId: STEALTH_SCHEME_ID,
    stealthAddress: g.stealthAddress,
    caller: '0x0000000000000000000000000000000000000abc',
    ephemeralPubKey: g.ephemeralPublicKey,
    metadata: encodeEthStealthMetadata(g.viewTag, amount),
  }
}

describe('ERC-5564 scheme 1 maths', () => {
  const keys = stealthKeysFromPrivate(SPEND, VIEW)
  const meta = stealthMetaAddressOf(keys)

  it('meta-address is two compressed keys (66 bytes) and round-trips through the URI form', () => {
    expect(meta).toMatch(/^0x(02|03)[0-9a-f]{64}(02|03)[0-9a-f]{64}$/)
    const uri = stealthMetaAddressURI(meta)
    expect(uri).toBe(`st:morion:${meta}`)
    expect(parseStealthMetaAddress(uri)).toEqual({ spendingPublicKey: keys.spendingPublicKey, viewingPublicKey: keys.viewingPublicKey })
    expect(() => parseStealthMetaAddress('0x1234')).toThrow()
    expect(() => parseStealthMetaAddress(`0x02${'00'.repeat(32)}02${'00'.repeat(32)}`)).toThrow()
  })

  it('the recipient finds the payment and derives the key that controls the stealth address', () => {
    const g = generateStealthAddress(meta, EPH)
    expect(
      checkStealthAnnouncement({ ...g, viewingPrivateKey: VIEW, spendingPublicKey: keys.spendingPublicKey }),
    ).toBe(true)
    const pk = computeStealthPrivateKey({ ephemeralPublicKey: g.ephemeralPublicKey, spendingPrivateKey: SPEND, viewingPrivateKey: VIEW })
    expect(privateKeyToAddress(pk)).toBe(g.stealthAddress)
    // deterministic for a fixed ephemeral key
    expect(generateStealthAddress(meta, EPH)).toEqual(g)
  })

  it('someone else (other viewing key) does not match, and a wrong view tag is rejected early', () => {
    const g = generateStealthAddress(meta, EPH)
    const other = generateStealthKeys()
    expect(checkStealthAnnouncement({ ...g, viewingPrivateKey: other.viewingPrivateKey, spendingPublicKey: other.spendingPublicKey })).toBe(false)
    const badTag = (`0x${((parseInt(g.viewTag.slice(2), 16) + 1) % 256).toString(16).padStart(2, '0')}`) as Hex
    expect(checkStealthAnnouncement({ ...g, viewTag: badTag, viewingPrivateKey: VIEW, spendingPublicKey: keys.spendingPublicKey })).toBe(false)
    expect(checkStealthAnnouncement({ ...g, ephemeralPublicKey: '0x02', viewingPrivateKey: VIEW, spendingPublicKey: keys.spendingPublicKey })).toBe(false)
  })

  it('random ephemeral keys give a fresh address every time', () => {
    const a = generateStealthAddress(meta)
    const b = generateStealthAddress(meta)
    expect(a.stealthAddress).not.toBe(b.stealthAddress)
  })

  it('keys from a signature are deterministic and need exactly 65 bytes', () => {
    const sig = `0x${'ab'.repeat(32)}${'cd'.repeat(32)}1b` as Hex
    expect(deriveStealthKeysFromSignature(sig)).toEqual(deriveStealthKeysFromSignature(sig))
    expect(() => deriveStealthKeysFromSignature('0x1234')).toThrow()
  })

  it('metadata: view tag, ETH selector, ETH token, amount', () => {
    const m = encodeEthStealthMetadata('0x7a', 123n)
    expect(decodeStealthMetadata(m)).toEqual({
      viewTag: '0x7a',
      selector: '0xeeeeeeee',
      token: '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee',
      amount: 123n,
    })
    expect(() => encodeEthStealthMetadata('0x7a7a' as Hex, 1n)).toThrow()
  })

  it('matchAnnouncements keeps only scheme-1 announcements for these keys', () => {
    const mine = announce(meta, 5n)
    const theirs = announce(stealthMetaAddressOf(generateStealthKeys()))
    const otherScheme = { ...announce(meta), schemeId: 2n }
    const junk = { ...mine, metadata: '0x' as Hex }
    const got = matchAnnouncements([theirs, mine, otherScheme, junk], keys)
    expect(got).toHaveLength(1)
    expect(got[0]!.stealthAddress).toBe(mine.stealthAddress)
    expect(got[0]!.meta.amount).toBe(5n)
  })
})

describe('scanAnnouncements (not-live guard)', () => {
  const keys = stealthKeysFromPrivate(SPEND, VIEW)
  const meta = stealthMetaAddressOf(keys)

  it('refuses while no announcer is deployed on Morion', async () => {
    const client = { getChainId: vi.fn(async () => 7878787), getLogs: vi.fn() }
    await expect(scanAnnouncements({ client: client as never, keys, fromBlock: 0n })).rejects.toBeInstanceOf(MorionNotLiveError)
    expect(client.getLogs).not.toHaveBeenCalled()
  })

  it('refuses a client on another chain or one that does not answer', async () => {
    const wrong = { getChainId: vi.fn(async () => 8453), getLogs: vi.fn() }
    await expect(scanAnnouncements({ client: wrong as never, keys, fromBlock: 0n, announcer: ANNOUNCER })).rejects.toBeInstanceOf(MorionNotLiveError)
    const down = { getChainId: vi.fn(async () => Promise.reject(new Error('fetch failed'))), getLogs: vi.fn() }
    await expect(scanAnnouncements({ client: down as never, keys, fromBlock: 0n, announcer: ANNOUNCER })).rejects.toBeInstanceOf(MorionNotLiveError)
    expect(wrong.getLogs).not.toHaveBeenCalled()
  })

  it('on chain 7878787 (e.g. a local dev node) it filters logs by scheme and caller and returns the matches', async () => {
    const mine = announce(meta, 42n)
    const theirs = announce(stealthMetaAddressOf(generateStealthKeys()))
    const toLog = (a: Announcement, n: bigint) => ({ args: a, blockNumber: n, transactionHash: `0x${'0'.repeat(63)}${n}` })
    const getLogs = vi.fn(async () => [toLog(theirs, 1n), toLog(mine, 2n)])
    const client = { getChainId: vi.fn(async () => 7878787), getLogs }
    const caller: Address = '0x0000000000000000000000000000000000000abc'
    const got = await scanAnnouncements({ client: client as never, keys, fromBlock: 10n, announcer: ANNOUNCER, caller })
    expect(got.map((g) => [g.stealthAddress, g.meta.amount, g.blockNumber])).toEqual([[mine.stealthAddress, 42n, 2n]])
    const call = (getLogs.mock.calls[0] as unknown as [Record<string, unknown>])[0]
    expect(call).toMatchObject({ address: ANNOUNCER, fromBlock: 10n, toBlock: 'latest', args: { schemeId: 1n, caller } })
  })
})
