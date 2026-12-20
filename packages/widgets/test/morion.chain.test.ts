import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import type { Chain } from 'viem'
import {
  MORION_CHAIN_ID,
  MORION_CHAIN_ID_HEX,
  MORION_CONTRACTS,
  MORION_EXPLORER_URL,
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
  it('is a viem chain with the public RPC and no explorer until one is open', () => {
    const asViemChain: Chain = morion
    expect(asViemChain.id).toBe(7878787)
    expectTypeOf(morion.id).toEqualTypeOf<7878787>()
    expect(morion.id).toBe(7878787)
    expect(MORION_CHAIN_ID_HEX).toBe(`0x${MORION_CHAIN_ID.toString(16)}`)
    expect(morion.name).toBe('Morion Testnet')
    expect(morion.testnet).toBe(true)
    expect(morion.nativeCurrency).toEqual({ name: 'Ether', symbol: 'ETH', decimals: 18 })
    expect(morion.sourceId).toBe(421614)
    expect(morion.rpcUrls.default.http).toEqual(['https://rpc.railhaus.xyz/gullychain/evm/7878787'])
    expect(morion.blockExplorers).toBeUndefined()
    expect(MORION_EXPLORER_URL).toBeNull()
    // no retired host, no planned host
    expect(JSON.stringify(morion)).not.toMatch(/gullyrpc|rpc\.morionhq|explorer\.morionhq/)
    expect(morionTestnet).toBe(morion)
  })

  it('says what is live: status testnet, RPC on, explorer, faucet and bridge still soon', () => {
    const meta: MorionChainMeta = morion.custom
    expect(MORION_STATUS).toBe('testnet')
    expect(meta.status).toBe('testnet')
    expect(meta.planned).toBe(false)
    expect(meta.parentChainId).toBe(421614)
    expect(MORION_SERVICES).toEqual({ rpc: 'testnet', explorer: 'soon', faucet: 'soon', bridge: 'soon' })
  })

  it('has no contract addresses before deploys, and asking for one throws MorionNotLiveError', () => {
    expect(Object.keys(MORION_CONTRACTS)).toEqual([])
    expect(Object.isFrozen(MORION_CONTRACTS)).toBe(true)
    expect(() => morionContract('stealthPay')).toThrow(MorionNotLiveError)
  })

  it('add-chain params use the hex id, the public RPC and no explorer until one is open', () => {
    const p = morionAddChainParams()
    expect(p).toEqual({
      chainId: '0x783883',
      chainName: 'Morion Testnet',
      nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
      rpcUrls: [...MORION_RPC_URLS],
    })
    expect('blockExplorerUrls' in p).toBe(false)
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

  it('tries every RPC it is given, in order', async () => {
    const rpcUrls = ['http://one.invalid', 'http://two.invalid']
    const fetch = vi.fn(async (url: string) => {
      if (url === rpcUrls[0]) throw new Error('down')
      return { ok: true, json: async () => ({ result: '0x783883' }) } as unknown as Response
    })
    expect(await isMorionLive({ fetch: fetch as unknown as typeof globalThis.fetch, rpcUrls })).toBe(true)
    expect(fetch.mock.calls.map((c) => c[0])).toEqual(rpcUrls)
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
