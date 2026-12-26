#!/usr/bin/env node
// sync-source.mjs: copies the Morion testnet facts from the Gully Labs stack registry into source/morion-testnet.json.
// The registry snapshot (gully-ops stack/snapshot.json, built from stack/registry + l3/morion/public.json) is the ONE
// source; nothing in this package is typed by hand. scripts/gen.mjs then writes src/generated.ts from the copy.
//
//   node scripts/sync-source.mjs [--ops <gully-ops checkout>] [--ref origin/main]   write source/morion-testnet.json
//   node scripts/sync-source.mjs --check [...]                                       exit 1 when the copy is behind
//
// The checkout is --ops, else $GULLY_OPS_DIR, else a folder named gully-ops next to this repo. --ref worktree reads
// the file on disk instead of a git ref (for a registry change that is still on a branch).
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const SOURCE = path.join(PKG, 'source', 'morion-testnet.json')

const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined }

/** The gully-ops checkout to read, or null when there is none on this machine (CI of this public repo). */
export function opsDir(explicit = arg('--ops') ?? process.env.GULLY_OPS_DIR) {
  const candidates = explicit ? [explicit] : [path.resolve(PKG, '..', '..', '..', 'gully-ops')]
  return candidates.find((d) => fs.existsSync(path.join(d, 'stack', 'snapshot.json'))) ?? null
}

export function readSnapshot(dir, ref = 'origin/main') {
  if (ref === 'worktree') return JSON.parse(fs.readFileSync(path.join(dir, 'stack', 'snapshot.json'), 'utf8'))
  return JSON.parse(execFileSync('git', ['-C', dir, 'show', `${ref}:stack/snapshot.json`], { encoding: 'utf8', maxBuffer: 64 << 20 }))
}

const product = (snap, id) => {
  const p = snap.products.find((x) => x.id === id)
  if (!p) throw new Error(`registry has no product "${id}"`)
  return p
}

/** What this package keeps of the snapshot: the Morion testnet view and the public links of Morion and Morion Safe. */
export function pick(snap) {
  const t = snap.morionTestnet
  if (!t || t.chainId !== 7878787) throw new Error('snapshot carries no Morion testnet 7878787')
  const morion = product(snap, 'morion')
  const safe = product(snap, 'multisig')
  return {
    $comment: 'COPY of the Gully Labs stack registry (gully-ops stack/snapshot.json: morionTestnet + product links). Written by scripts/sync-source.mjs. Do not edit.',
    registrySha256: snap.registrySha256,
    morionTestnet: t,
    products: {
      morion: { name: morion.name, site: morion.domains.site, docs: morion.domains.docs, app: morion.domains.app },
      safe: { name: safe.name, app: safe.domains.app },
    },
  }
}

export const serialise = (o) => `${JSON.stringify(o, null, 1)}\n`

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = opsDir()
  if (!dir) { console.error('no gully-ops checkout: pass --ops <dir> or set GULLY_OPS_DIR'); process.exit(2) }
  const want = serialise(pick(readSnapshot(dir, arg('--ref') ?? 'origin/main')))
  const have = fs.existsSync(SOURCE) ? fs.readFileSync(SOURCE, 'utf8') : null
  if (process.argv.includes('--check')) {
    if (have !== want) { console.error('source/morion-testnet.json is behind the registry: run node scripts/sync-source.mjs, then node scripts/gen.mjs'); process.exit(1) }
    console.log('source/morion-testnet.json matches the registry')
  } else {
    fs.mkdirSync(path.dirname(SOURCE), { recursive: true })
    fs.writeFileSync(SOURCE, want)
    console.log(have === want ? 'unchanged' : 'written', path.relative(PKG, SOURCE))
  }
}
