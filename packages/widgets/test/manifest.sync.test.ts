// The Holder Map no longer lists the retired Gully Chain testnet; checked against the public Gully Core manifest
// (snapshot in scripts/gullycore-chains.json; GULLY_LIVE=1 compares against https://gullycore.xyz/manifest.json).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import snapshot from '../../../scripts/gullycore-chains.json'
import { HOLDER_CHAINS } from '../src/holders'

describe('Gully Core manifest sync', () => {
  it('the retired Gully Chain testnet 485590 (`gully`) is gone; no Gully Chain mainnet id is presented', async () => {
    const m: { chainId: number; kind: string }[] = process.env.GULLY_LIVE === '1' ? (await (await fetch(snapshot.source)).json()).chains : snapshot.chains
    expect(HOLDER_CHAINS).not.toContain('gully')
    expect(m.some((c) => c.chainId === 485590)).toBe(false)
    for (const f of ['holders.ts', 'tracker.ts', 'widget.ts']) {
      expect(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')).not.toMatch(/\b48559\b/)
    }
  })
})
