import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import type { Chain } from 'viem'
import {
  MORION_CHAIN_ID,
  MORION_CHAIN_ID_HEX,
  MORION_CONTRACTS,
  MORION_RPC_URLS,
  MORION_SERVICES,
  MORION_STATUS,
  MorionNotLiveError,
  assertMorionLive,
  createMorionBridgeClient,
  createMorionFaucetClient,
  isMorionLive,
  morion,
  morionAddChainParams,
  morionContract,
  morionTestnet,
  type MorionChainMeta,
} from '../src/morion/index'

const rpcAnswer = (result: unknown, ok = true) =>
  vi.fn(async () => ({ ok, json: async () => ({ jsonrpc: '2.0', id: 1, result }) }) as unknown as Response)

describe('Morion chain definition', () => {
  it('is a viem chain with the planned endpoints', () => {
    const asViemChain: Chain = morion
    expect(asViemChain.id).toBe(7878787)
    expectTypeOf(morion.id).toEqualTypeOf<7878787>()
    expect(morion.id).toBe(7878787)
    expect(MORION_CHAIN_ID_HEX).toBe(`0x${MORION_CHAIN_ID.toString(16)}`)
    expect(morion.name).toBe('Morion Testnet')
    expect(morion.testnet).toBe(true)
    expect(morion.nativeCurrency).toEqual({ name: 'Ether', symbol: 'ETH', decimals: 18 })
    expect(morion.sourceId).toBe(421614)
    expect(morion.rpcUrls.default.http).toEqual([
      'https://rpc.gullyrpc.xyz/morion/evm/7878787',
      'https://rpc.morionhq.xyz',
    ])
    expect(morion.blockExplorers.default.url).toBe('https://explorer.morionhq.xyz')
    expect(morionTestnet).toBe(morion)
  })

  it('says it is not live: status soon, planned endpoints, every service soon', () => {
    const meta: MorionChainMeta = morion.custom
    expect(MORION_STATUS).toBe('soon')
    expect(meta.status).toBe('soon')
    expect(meta.planned).toBe(true)
    expect(meta.parentChainId).toBe(421614)
    expect(Object.values(MORION_SERVICES).every((s) => s === 'soon')).toBe(true)
  })

  it('has no contract addresses before deploys, and asking for one throws MorionNotLiveError', () => {
    expect(Object.keys(MORION_CONTRACTS)).toEqual([])
    expect(Object.isFrozen(MORION_CONTRACTS)).toBe(true)
    expect(() => morionContract('stealthPay')).toThrow(MorionNotLiveError)
  })

  it('add-chain params use the hex id and the planned explorer', () => {
    expect(morionAddChainParams()).toMatchObject({
      chainId: '0x783883',
      chainName: 'Morion Testnet',
      rpcUrls: [...MORION_RPC_URLS],
      blockExplorerUrls: ['https://explorer.morionhq.xyz'],
    })
  })
})

describe('isMorionLive (not-live guard)', () => {
  it('true only when an RPC answers eth_chainId 7878787', async () => {
    const fetch = rpcAnswer('0x783883')
    expect(await isMorionLive({ fetch })).toBe(true)
    const body = JSON.parse((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body as string)
    expect(body.method).toBe('eth_chainId')
  })

  it('false for another chain, an HTTP error, a malformed answer or a network error', async () => {
    expect(await isMorionLive({ fetch: rpcAnswer('0x66eee') })).toBe(false)
    expect(await isMorionLive({ fetch: rpcAnswer('0x783883', false) })).toBe(false)
    expect(await isMorionLive({ fetch: rpcAnswer('not-hex') })).toBe(false)
    expect(await isMorionLive({ fetch: rpcAnswer(undefined) })).toBe(false)
    expect(await isMorionLive({ fetch: vi.fn(async () => Promise.reject(new Error('ENOTFOUND'))) })).toBe(false)
  })

  it('tries every planned RPC in order', async () => {
    const fetch = vi.fn(async (url: string) => {
      if (url === MORION_RPC_URLS[0]) throw new Error('down')
      return { ok: true, json: async () => ({ result: '0x783883' }) } as unknown as Response
    })
    expect(await isMorionLive({ fetch: fetch as unknown as typeof globalThis.fetch })).toBe(true)
    expect(fetch.mock.calls.map((c) => c[0])).toEqual([...MORION_RPC_URLS])
  })

  it('times out instead of hanging', async () => {
    const fetch = vi.fn(
      (_u: string, init?: RequestInit) =>
        new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))),
    )
    expect(await isMorionLive({ fetch: fetch as unknown as typeof globalThis.fetch, timeoutMs: 20, rpcUrls: ['http://x'] })).toBe(false)
  })

  it('assertMorionLive throws MorionNotLiveError with code MORION_NOT_LIVE', async () => {
    const err = await assertMorionLive({ fetch: rpcAnswer('0x1') }).catch((e) => e)
    expect(err).toBeInstanceOf(MorionNotLiveError)
    expect(err.code).toBe('MORION_NOT_LIVE')
    await expect(assertMorionLive({ fetch: rpcAnswer('0x783883') })).resolves.toBeUndefined()
  })
})

describe('faucet and bridge clients (interfaces only until the services exist)', () => {
  it('every call rejects with MorionNotLiveError', async () => {
    const f = createMorionFaucetClient()
    const b = createMorionBridgeClient()
    const a = '0x0000000000000000000000000000000000000001'
    await expect(f.status(a)).rejects.toBeInstanceOf(MorionNotLiveError)
    await expect(f.claim(a, 'token')).rejects.toBeInstanceOf(MorionNotLiveError)
    await expect(b.quote('deposit', 1n)).rejects.toBeInstanceOf(MorionNotLiveError)
    await expect(b.transfers(a)).rejects.toBeInstanceOf(MorionNotLiveError)
  })
})
