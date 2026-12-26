import { describe, expect, it, vi } from 'vitest'
import { MorionFaucetError, faucetUrl, getFaucetInfo, getFaucetStatus } from '../src/index'

const A = '0x96Cf48eA80bb4d40FE98d9Dbe6AFf08624514CE2'
const answer = (body: unknown, status = 200) => vi.fn(async (_url: string, _init?: unknown) => new Response(JSON.stringify(body), { status }))

describe('faucet (read-only)', () => {
  it('faucetUrl is the registry address', () => {
    expect(faucetUrl()).toBe('https://faucet.morionhq.xyz/')
  })

  it('getFaucetInfo reads /api/info', async () => {
    const f = answer({ testnet: true, chainId: 7878787, chainName: 'Morion Testnet', faucet: A, balanceEth: '999.4', headBlock: 4167, at: 1, dripEth: '0.05', windowHours: 24 })
    const info = await getFaucetInfo({ fetch: f as unknown as typeof fetch })
    expect(info.dripEth).toBe('0.05')
    expect(info.testnet).toBe(true)
    expect(f.mock.calls[0]![0]).toBe('https://faucet.morionhq.xyz/api/info')
  })

  it('getFaucetStatus reads /api/status for one address', async () => {
    const f = answer({ address: A, at: 1, eth: '0.05', windowHours: 24, eligible: false, code: 'address-window', retryAfterSec: 60, last: null })
    const s = await getFaucetStatus(A, { fetch: f as unknown as typeof fetch })
    expect(s.eligible).toBe(false)
    expect(s.retryAfterSec).toBe(60)
    expect(f.mock.calls[0]![0]).toBe(`https://faucet.morionhq.xyz/api/status?address=${A}`)
    expect(() => getFaucetStatus('0x12' as never)).toThrow(TypeError)
  })

  it('an error answer becomes a MorionFaucetError with the faucet\'s own words', async () => {
    const f = answer({ error: 'That is not a wallet address.', code: 'bad-address' }, 400)
    await expect(getFaucetStatus(A, { fetch: f as unknown as typeof fetch })).rejects.toMatchObject({ name: 'MorionFaucetError', status: 400, code: 'bad-address', message: 'That is not a wallet address.' })
    const html = vi.fn(async () => new Response('<html>', { status: 502 }))
    await expect(getFaucetInfo({ fetch: html as unknown as typeof fetch })).rejects.toBeInstanceOf(MorionFaucetError)
  })

  it('there is no claim helper', async () => {
    const all = await import('../src/index')
    expect(Object.keys(all).filter((k) => /claim/i.test(k) && /faucet/i.test(k))).toEqual([])
  })
})
