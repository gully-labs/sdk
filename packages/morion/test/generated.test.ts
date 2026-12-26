// The generated constants are never behind their source: src/generated.ts == gen(source/morion-testnet.json), and,
// where a gully-ops checkout is on this machine, source/morion-testnet.json == the registry snapshot on origin/main.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { OUT, SOURCE, camel, model, render } from '../scripts/gen.mjs'
import { opsDir, pick, readSnapshot, serialise } from '../scripts/sync-source.mjs'

const source = () => JSON.parse(readFileSync(SOURCE, 'utf8'))

describe('generated from the registry', () => {
  it('src/generated.ts is exactly what scripts/gen.mjs writes from the copy of the registry', () => {
    expect(readFileSync(OUT, 'utf8'), 'run: node scripts/gen.mjs').toBe(render())
  })

  it('fails when the copy changes and the generated file does not follow', () => {
    const s = source()
    s.morionTestnet.rpc.http = 'https://rpc.example.org/x'
    expect(render(model(s))).not.toBe(readFileSync(OUT, 'utf8'))
  })

  const ops = opsDir()
  it.skipIf(!ops)('the copy equals the registry snapshot of the gully-ops checkout (origin/main)', () => {
    const ref = process.env.MORION_SOURCE_REF ?? 'origin/main'
    expect(readFileSync(SOURCE, 'utf8'), 'run: node scripts/sync-source.mjs && node scripts/gen.mjs').toBe(serialise(pick(readSnapshot(ops!, ref))))
  })

  it('names contracts the same way every time', () => {
    expect(camel('Multicall3')).toBe('multicall3')
    expect(camel('EntryPoint v0.7')).toBe('entryPointV07')
    expect(camel('ERC-5564 announcer')).toBe('erc5564Announcer')
    expect(camel('Safe 1.4.1 singletons')).toBe('safe141Singletons')
    expect(camel('Token bridge router')).toBe('tokenBridgeRouter')
    expect(camel('WETH')).toBe('weth')
    expect(camel('WETH9')).toBe('weth9')
    expect(camel('HybridPQAccountFactory')).toBe('hybridPQAccountFactory')
  })

  it('a service that is not live carries no address, and a dead RPC stops the build', () => {
    const s = source()
    s.morionTestnet.explorer = { state: 'soon', url: 'https://planned.example.org/' }
    s.morionTestnet.faucet = { state: 'soon' }
    s.morionTestnet.bridge = { state: 'soon' }
    const m = model(s)
    expect(m.explorerUrl).toBeNull()
    expect(m.faucet).toBeNull()
    expect(m.bridgeUrl).toBeNull()
    expect(m.parentContracts).toEqual({})
    s.morionTestnet.rpc.state = 'soon'
    expect(() => model(s)).toThrow(/RPC is not live/)
  })

  it('refuses a record that is not the Morion testnet, a bad address and a live service without https', () => {
    const a = source(); a.morionTestnet.chainId = 1
    expect(() => model(a)).toThrow()
    const b = source(); b.morionTestnet.contracts.morion.Multicall3 = '0x12'
    expect(() => model(b)).toThrow(/not an address/)
    const c = source(); c.morionTestnet.explorer.url = 'http://explorer.example.org/'
    expect(() => model(c)).toThrow(/https/)
    expect(() => pick({ morionTestnet: { chainId: 1 }, products: [] })).toThrow()
  })

  it('carries no retired name or host', () => {
    const text = readFileSync(OUT, 'utf8') + readFileSync(SOURCE, 'utf8')
    expect(text).not.toMatch(/gullychain|485590|gullyrpc\.xyz|Gully Chain|gullymultisig/i)
  })
})
