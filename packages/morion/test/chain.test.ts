import { readFileSync } from 'node:fs'
import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import type { Chain } from 'viem'
import {
  CHAIN_ID,
  CHAIN_ID_HEX,
  CONTRACTS,
  MorionNotAvailableError,
  PARENT_CONTRACTS,
  RPC_URL,
  addToWallet,
  addToWalletParams,
  explorerAddressUrl,
  explorerTxUrl,
  explorerUrl,
  morionContract,
  morionEthers,
  morionLinks,
  morionSafeUrl,
  morionTestnet,
  parentContract,
} from '../src/index'

const reg = JSON.parse(readFileSync(new URL('../source/morion-testnet.json', import.meta.url), 'utf8'))
const t = reg.morionTestnet

describe('chain definition', () => {
  it('is a viem chain that says what the registry says', () => {
    const asViem: Chain = morionTestnet
    expect(asViem.id).toBe(t.chainId)
    expectTypeOf(morionTestnet.id).toEqualTypeOf<7878787>()
    expect(morionTestnet.name).toBe('Morion Testnet')
    expect(morionTestnet.name).toBe(t.name)
    expect(morionTestnet.testnet).toBe(true)
    expect(morionTestnet.nativeCurrency).toEqual(t.nativeCurrency)
    expect(morionTestnet.rpcUrls.default.http).toEqual([t.rpc.http])
    expect(morionTestnet.rpcUrls.default.http[0]).toMatch(/^https:\/\/rpc\.railhaus\.xyz\//)
    expect(morionTestnet.blockExplorers?.default.url).toBe(t.explorer.url.replace(/\/$/, ''))
    expect(morionTestnet.contracts?.multicall3).toEqual({ address: t.contracts.morion.Multicall3 })
    expect(morionTestnet.sourceId).toBe(t.parent.chainId)
    expect(CHAIN_ID_HEX).toBe(`0x${CHAIN_ID.toString(16)}`)
  })

  it('gives ethers a URL and a network', () => {
    expect(morionEthers).toEqual({ rpcUrl: RPC_URL, network: { chainId: 7878787, name: 'morion-testnet' } })
    expect(Object.isFrozen(morionEthers)).toBe(true)
  })

  it('addToWalletParams is an EIP-3085 object', () => {
    expect(addToWalletParams()).toEqual({
      chainId: '0x783883',
      chainName: 'Morion Testnet',
      nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
      rpcUrls: [t.rpc.http],
      blockExplorerUrls: [explorerUrl],
    })
  })

  it('addToWallet asks the wallet to add, then to switch, and passes a refusal on', async () => {
    const request = vi.fn(async () => null)
    await addToWallet({ request })
    expect(request.mock.calls.map((c) => (c as unknown as [{ method: string }])[0].method)).toEqual(['wallet_addEthereumChain', 'wallet_switchEthereumChain'])
    expect((request.mock.calls[0] as unknown as [{ params: unknown[] }])[0].params).toEqual([addToWalletParams()])
    expect((request.mock.calls[1] as unknown as [{ params: unknown[] }])[0].params).toEqual([{ chainId: '0x783883' }])
    const refused = vi.fn(async () => { throw Object.assign(new Error('User rejected'), { code: 4001 }) })
    await expect(addToWallet({ request: refused })).rejects.toMatchObject({ code: 4001 })
    expect(refused).toHaveBeenCalledTimes(1)
  })

  it('explorer links', () => {
    const h = `0x${'ab'.repeat(32)}`
    expect(explorerTxUrl(h)).toBe(`https://explorer.morionhq.xyz/tx/${h}`)
    expect(explorerAddressUrl(CONTRACTS.multicall3)).toBe(`https://explorer.morionhq.xyz/address/${CONTRACTS.multicall3}`)
    expect(() => explorerTxUrl('0x12')).toThrow(TypeError)
    expect(() => explorerAddressUrl('nope')).toThrow(TypeError)
  })

  it('contract addresses come from the registry; an unknown name throws', () => {
    expect(morionContract('multicall3')).toBe(t.contracts.morion.Multicall3)
    expect(morionContract('entryPointV07')).toBe(t.contracts.morion['EntryPoint v0.7'])
    expect(Object.keys(CONTRACTS)).toHaveLength(Object.keys(t.contracts.morion).length)
    expect(parentContract('inbox')).toBe(t.contracts.parent.Inbox)
    expect(Object.keys(PARENT_CONTRACTS)).toHaveLength(Object.keys(t.contracts.parent).length)
    expect(() => morionContract('nope' as never)).toThrow(MorionNotAvailableError)
    expect(() => parentContract('nope' as never)).toThrow(MorionNotAvailableError)
  })

  it('links, with Morion Safe', () => {
    expect(morionLinks.safe).toBe(reg.products.safe.app)
    expect(morionSafeUrl()).toBe('https://safe.morionhq.xyz/')
    expect(morionLinks.docs).toBe('https://docs.morionhq.xyz')
    expect(morionLinks.faucet).toBe(t.faucet.url)
    expect(morionLinks.bridge).toBe(t.bridge.url)
    expect(morionLinks.status).toBe(t.status.url)
    expect(morionLinks.explorer).toBe(t.explorer.url)
    expect(morionLinks.testnet).toBe(t.page)
  })
})
