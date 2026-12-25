<!-- gully-header:start (generated: gully-labs/.github brand/readme, do not edit by hand) -->
<a href="https://gullylabs.xyz">
  <picture>
    <source media="(prefers-color-scheme: dark) and (max-width: 600px)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/banners/sdk-dark-narrow.svg">
    <source media="(max-width: 600px)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/banners/sdk-light-narrow.svg">
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/banners/sdk-dark.svg">
    <img alt="Gully Labs: sdk. Gully Labs SDKs on npm. Widgets, Holder Map, Gully Security and kre8 embeds for your app. TypeScript, MIT." src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/banners/sdk-light.svg" width="100%">
  </picture>
</a>

<p align="center">
  <a href="https://gullylabs.xyz"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/site-dark.svg"><img alt="Website: gullylabs.xyz" src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/site-light.svg" height="40"></picture></a>
  <a href="https://docs.gullylabs.xyz/sdk"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/docs-sdk-dark.svg"><img alt="SDK docs" src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/docs-sdk-light.svg" height="40"></picture></a>
  <a href="https://x.com/Gully_Labs"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/x-dark.svg"><img alt="Gully Labs on X" src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/x-light.svg" height="40"></picture></a>
  <a href="https://github.com/gully-labs"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/github-dark.svg"><img alt="Gully Labs on GitHub" src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/github-light.svg" height="40"></picture></a>
  <a href="https://www.npmjs.com/org/gullylabs"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/npm-dark.svg"><img alt="@gullylabs on npm" src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/npm-light.svg" height="40"></picture></a>
</p>
<p align="center">
  <a href="https://www.npmjs.com/package/@gullylabs/widgets"><img alt="npm @gullylabs/widgets" src="https://img.shields.io/npm/v/%40gullylabs%2Fwidgets?color=3754A0&label=npm%20%40gullylabs%2Fwidgets"></a>
  <a href="https://github.com/gully-labs/sdk/blob/HEAD/LICENSE"><img alt="Licence" src="https://img.shields.io/github/license/gully-labs/sdk?color=3754A0"></a>
  <a href="https://github.com/gully-labs/sdk/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/gully-labs/sdk/actions/workflows/ci.yml/badge.svg"></a>
</p>

**What it is:** The Gully Labs packages on npm under `@gullylabs`: widgets, Holder Map, Gully Security and kre8 embeds. ESM + CommonJS with types. MIT.  
**Install:** `npm i @gullylabs/widgets`  
**First call:** `createHoldersClient().getMap('gully', '0x...')`: a Holder Map for a Gully Chain token, no key needed

---
<!-- gully-header:end -->

# Gully Labs SDKs

The Gully Labs packages on npm, all under the `@gullylabs` scope. Every package: ESM + CommonJS builds with TypeScript types, MIT, semver 0.x, a 5-minute quickstart in its README, a CHANGELOG, and a `files` allowlist (no tests, no secrets).

| Package | What it is |
|---|---|
| [`@gullylabs/widgets`](packages/widgets) | Stock token tracker client, Holder Map client + `<HolderMap>`, the tracker widget + `<GullyWidget>`, and the Morion chain definition with stealth and post-quantum account helpers (`/morion`, Morion: Soon). Replaces `@gullylabs/tracker`, `@gullylabs/holders`, `@gullylabs/widget`. |
| [`@gullylabs/security`](packages/security) | Gully Security scan-a-token API client and the "Secured by Gully Security" badge web component. |
| [`@kre8fun/embed`](packages/kre8) | kre8 embeds: coin card, player and "Back this" button as sandboxed-iframe web components, with a React wrapper and a read-only data client. The framed pages are Soon. The old name `@gullylabs/kre8-embed` ([packages/kre8-embed](packages/kre8-embed)) re-exports it. |
| [`@gullylabs/ads`](packages/ads) | Gully Ads publisher SDK (beta): ad slot component, signed serve requests, impression and click reporting. |

Integrate in 5 minutes: https://docs.gullylabs.xyz/integrate

## Quick start

```ts
import { createHoldersClient, isMapOk } from '@gullylabs/widgets/holders'

const map = await createHoldersClient().getMap('base', '0x...') // Base, no key needed
if (isMapOk(map)) console.log(map.summary.line)
```

```tsx
import { GullyWidget } from '@gullylabs/widgets/widget/react'

export const Nvda = () => <GullyWidget type="badge" ticker="NVDA" chain="robinhood" />
```

## Morion (Soon)

Morion testnet (chain 7878787) answers on its public RPC since 2026-12-19; its explorer, faucet and bridge are not open yet. Its viem chain definition, a live check and the stealth / post-quantum helpers ship in `@gullylabs/widgets/morion`; see [packages/widgets](packages/widgets#morion-testnet) and the docs draft [docs/morion/add-morion-to-your-app.md](docs/morion/add-morion-to-your-app.md).

```ts
import { morion, isMorionLive } from '@gullylabs/widgets/morion'
```

## Morion (Soon)

Morion testnet (chain 7878787) answers on its public RPC since 2026-12-19; its explorer, faucet and bridge are not open yet. Its viem chain definition, a live check and the stealth / post-quantum helpers ship in `@gullylabs/widgets/morion`; see [packages/widgets](packages/widgets#morion-testnet) and the docs draft [docs/morion/add-morion-to-your-app.md](docs/morion/add-morion-to-your-app.md).

```ts
import { morion, isMorionLive } from '@gullylabs/widgets/morion'
```

## Develop

Each package is self-contained: `cd packages/<name> && npm install && npm test && npm run build`. `npm pack --dry-run` shows exactly what would ship.

## Release

1. Bump `version` in the package's `package.json` and add a `CHANGELOG.md` entry.
2. Run `npm ci && npm run typecheck && npm test && npm run build` at the root, then `npm publish --dry-run` in the package folder.
3. Publish from the package folder: `npm publish --access public` (prerelease versions such as `0.1.0-beta.0` with `--tag beta`).

Information only, not investment advice. MIT. Built and run by [Gully Labs](https://gullylabs.xyz).


<!-- gully-footer:start -->
---

<p align="center">
  <a href="https://gullylabs.xyz">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/assets/powered-by-clear-white.svg">
      <img alt="Powered by Gully Labs" src=".github/assets/powered-by-clear-navy.svg" width="186" height="64">
    </picture>
  </a>
</p>
<!-- gully-footer:end -->
