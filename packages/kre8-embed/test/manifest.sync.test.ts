// The chain kre8 coins live on must match the public Gully Core manifest (snapshot in scripts/gullycore-chains.json;
// GULLY_LIVE=1 compares against https://gullycore.xyz/manifest.json itself).
import { describe, expect, it } from 'vitest'
import snapshot from '../../../scripts/gullycore-chains.json'
import { DEFAULT_CHAIN_ID } from '../src/origins'

describe('Gully Core manifest sync', () => {
  it('DEFAULT_CHAIN_ID is a live mainnet of the manifest, never the retired 485590', async () => {
    const m: { chainId: number; kind: string; status: string }[] = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.GULLY_LIVE === '1' ? (await (await fetch(snapshot.source)).json()).chains : snapshot.chains
    expect(DEFAULT_CHAIN_ID).not.toBe(485590)
    expect(m.find((c) => c.chainId === DEFAULT_CHAIN_ID)).toMatchObject({ kind: 'mainnet', status: 'live' })
  })
})
