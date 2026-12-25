// The root README lists every published package of this repo under its current name, once.
//   node --test scripts/readme.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const root = new URL('../', import.meta.url)
const readme = fs.readFileSync(new URL('README.md', root), 'utf8')
const pkgs = fs.readdirSync(new URL('packages/', root)).map((d) => ({ dir: d, ...JSON.parse(fs.readFileSync(new URL(`packages/${d}/package.json`, root), 'utf8')) })).filter((p) => !p.private)

test('every published package is named with a link to its folder', () => {
  for (const p of pkgs) {
    assert.ok(readme.includes(`\`${p.name}\``), `${p.name} is not in the README`)
    assert.ok(readme.includes(`(packages/${p.dir})`), `packages/${p.dir} is not linked`)
  }
})

test('an old name is shown only as the old name of its current package, and no retired product name is used', () => {
  // an alias package depends on the package that replaced it
  const alias = pkgs.filter((p) => Object.keys(p.dependencies ?? {}).some((d) => pkgs.some((q) => q.name === d)))
  assert.ok(alias.length >= 2)
  for (const a of alias) assert.ok(!readme.includes(`| [\`${a.name}\`]`), `${a.name} has a table row of its own`)
  assert.doesNotMatch(readme, /Gully Ads|Gully ID\b|Gully Pay\b|Gully RPC\b|Gully AI\b|Gully Chain\b/)
})

test('no section is there twice', () => {
  const heads = readme.split('\n').filter((l) => /^## /.test(l))
  assert.equal(new Set(heads).size, heads.length, heads.join(' | '))
})
