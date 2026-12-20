// @vitest-environment node
// Nothing this package ships may name a retired product, host or network. The retired domains and old product names
// come from the vendored registry rules (scripts/domain-rules.json, the same file the domain gate reads); the kre8
// extras below are the closed network's id and hosts and the words that only made sense while kre8 ran on it.
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import rules from '../../../scripts/domain-rules.json'

const PKG = join(dirname(fileURLToPath(import.meta.url)), '..')
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const RETIRED_DOMAINS: string[] = rules.retired.map((r: { domain: string }) => r.domain)
const LEGACY_DOMAINS: string[] = rules.legacy.map((l: { domain: string }) => l.domain)
const OLD_NAMES: string[] = rules.oldNames

const CHECKS: { name: string; re: RegExp }[] = [
  { name: 'retired or legacy domain', re: new RegExp(`(?:${[...RETIRED_DOMAINS, ...LEGACY_DOMAINS].map(esc).join('|')})`, 'i') },
  { name: 'old product name', re: new RegExp(`(?:${OLD_NAMES.map((n) => esc(n).replace(/ /g, '[ \\u00a0_-]?')).join('|')})`, 'i') },
  { name: 'closed network id', re: /485590/ },
  { name: 'testnet wording', re: /testnet/i },
  { name: 'old origin', re: /www\.kre8\.fun|testnet\.kre8\.fun|dev\.kre8\.fun/i },
  { name: 'retired yellow kit', re: /#FFE81A|--k8-yellow/i },
]

/** Findings for one text: "<check>: <line>" per offending line. */
function scan(text: string): string[] {
  const out: string[] = []
  for (const line of text.split(/\r?\n/)) for (const c of CHECKS) if (c.re.test(line)) out.push(`${c.name}: ${line.trim().slice(0, 120)}`)
  return out
}

function shipped(): string[] {
  const src = readdirSync(join(PKG, 'src')).map((f) => join('src', f))
  return ['package.json', 'README.md', 'CHANGELOG.md', 'tsup.config.ts', ...src]
}

describe('retired names and hosts', () => {
  it('the check itself catches every kind of retired wording', () => {
    expect(RETIRED_DOMAINS).toContain('gullychain.xyz')
    expect(RETIRED_DOMAINS).toContain('gullyscan.xyz')
    expect(OLD_NAMES).toContain('Gully Chain')
    const bad = ['https://docs.gullychain.xyz/sdks/', 'see gullyscan.xyz', 'a Gully Chain coin', 'Sign in with Gully ID', 'pay with GullyPay', 'gullyrpc.xyz', 'Gully AI', 'chain 485590', 'kre8 testnet', 'https://www.kre8.fun', '--k8-yellow:#FFE81A']
    for (const s of bad) expect(scan(s), s).not.toEqual([])
    expect(scan('Put kre8 on your site: https://kre8.fun, https://app.kre8.fun, https://docs.kre8.fun, alice.gully, Gully Labs')).toEqual([])
  })

  it('no shipped file names one', () => {
    for (const rel of shipped()) expect(scan(readFileSync(join(PKG, rel), 'utf8')), rel).toEqual([])
  })

  it('the package is named for kre8 and links to kre8 hosts from the registry', () => {
    const pkg = JSON.parse(readFileSync(join(PKG, 'package.json'), 'utf8')) as { name: string; homepage: string; scripts: Record<string, string> }
    const kre8 = rules.products.find((p: { id: string }) => p.id === 'kre8')!
    expect(pkg.name).toBe('@kre8fun/embed')
    expect(kre8.npmScopes).toContain('@kre8fun')
    expect(kre8.hosts).toContain(new URL(pkg.homepage).host)
    expect(pkg.scripts.prepack).toContain('domain-sweep.mjs')
    expect(pkg.scripts['test:domains']).toContain('domain-sweep.mjs')
  })

  it('only kre8 hosts from the registry can serve an embed', async () => {
    const { ALLOWED_EMBED_ORIGINS, DEFAULT_EMBED_ORIGIN } = await import('../src/origins')
    const kre8 = rules.products.find((p: { id: string }) => p.id === 'kre8')!
    for (const o of ALLOWED_EMBED_ORIGINS) expect(kre8.hosts).toContain(new URL(o).host)
    expect(DEFAULT_EMBED_ORIGIN).toBe(kre8.site)
  })
})
