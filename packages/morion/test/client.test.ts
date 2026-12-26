import { afterEach, describe, expect, it, vi } from 'vitest'
import { RPC_URL, createMorionPublicClient, isMorionTestnetLive } from '../src/index'

const rpc = (result: unknown, ok = true) =>
  vi.fn(async (_url: unknown, _init?: unknown) => new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result }), { status: ok ? 200 : 500, headers: { 'content-type': 'application/json' } }))

afterEach(() => vi.unstubAllGlobals())

describe('clients', () => {
  it('createMorionPublicClient reads through the public RPC by default', async () => {
    const f = rpc('0x1047')
    vi.stubGlobal('fetch', f)
    const client = createMorionPublicClient({ transport: { retryCount: 0 } })
    expect(client.chain?.id).toBe(7878787)
    expect(await client.getBlockNumber()).toBe(4167n)
    const first = f.mock.calls[0]![0]
    expect(typeof first === 'string' ? first : (first as Request).url).toBe(RPC_URL)
  })

  it('takes another RPC address', async () => {
    const f = rpc('0x783883')
    vi.stubGlobal('fetch', f)
    const client = createMorionPublicClient({ rpcUrl: 'http://127.0.0.1:8547', transport: { retryCount: 0 } })
    expect(await client.getChainId()).toBe(7878787)
    const first = f.mock.calls[0]![0]
    expect(typeof first === 'string' ? first : (first as Request).url).toMatch(/^http:\/\/127\.0\.0\.1:8547/)
  })

  it('isMorionTestnetLive: yes only for 7878787, never throws', async () => {
    expect(await isMorionTestnetLive({ fetch: rpc('0x783883') as unknown as typeof fetch })).toBe(true)
    expect(await isMorionTestnetLive({ fetch: rpc('0x1') as unknown as typeof fetch })).toBe(false)
    expect(await isMorionTestnetLive({ fetch: rpc('0x783883', false) as unknown as typeof fetch })).toBe(false)
    expect(await isMorionTestnetLive({ fetch: rpc(null) as unknown as typeof fetch })).toBe(false)
    expect(await isMorionTestnetLive({ fetch: (async () => { throw new Error('offline') }) as unknown as typeof fetch })).toBe(false)
    const slow = ((_u: unknown, init: { signal: AbortSignal }) => new Promise((_r, rej) => init.signal.addEventListener('abort', () => rej(new Error('aborted'))))) as unknown as typeof fetch
    expect(await isMorionTestnetLive({ fetch: slow, timeoutMs: 20 })).toBe(false)
  })
})
