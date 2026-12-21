# Changelog

## 0.2.1 - 2026-12-20

- README only: the header, links and Install / Quickstart / What you can do come from the Gully Labs registry. No code change.

## 0.2.0 - 2026-12-20

- Renamed to `@kre8fun/embed`. `@gullylabs/kre8-embed` 0.2.0 re-exports it (`.`, `/define`, `/react`, `/client` and the
  `<script>` file), so existing imports keep working.
- Hosts and links come from the Gully Labs registry: embeds load from `https://kre8.fun` or `https://app.kre8.fun` only.
  The two older origins (the www host, which only redirects, and the closed network's app host) are no longer accepted.
- Breaking: the data client has no default coin indexer, because the old public indexer is closed and kre8 has no
  public one yet. `coin()`, `coins()` and `candles()` need `indexerUrl` and throw without it; `client.indexerUrl` is
  `string | null`. `DEFAULT_INDEXER_URL` is removed.
- Breaking: no chain is assumed. `DEFAULT_CHAIN_ID` is removed, `Kre8Coin.chainId` is the id the indexer row names or
  `null`, and `Kre8CoinCard` has no `chainId`.
- The elements use the current kre8 kit colours, the same ones the embed pages use (the CSS variables are now
  `--k8-accent`, `--k8-on-accent` and `--k8-link`).
- README rewritten for the current kre8: what answers today and what is Soon.
- The package is checked by the domain gate before every pack, and a test fails on a retired name, host or network id
  in anything the package ships.

## 0.1.0 - 2026-10-30

- First release, as `@gullylabs/kre8-embed`.
- Web components `<kre8-coin-card>`, `<kre8-player>` and `<kre8-back-button>`, each with Shadow DOM, kre8 kit tokens and a kit loading state.
- Coin cards and players render inside a sandboxed iframe served from kre8.fun (`/embed/coin/:address`, `/embed/track/:id`, `/embed/video/:id`, `/embed/short/:id`, `/embed/live/:id`); the host page only receives `ready`, `resize`, `open` and `error` messages, checked against the exact kre8 origin and a per-instance nonce.
- `<kre8-back-button>` opens the creator's kre8 page in a new tab (`noopener,noreferrer`); no money moves on the host page.
- `createKre8Client()`: a read-only client for a public coin indexer and the kre8 social API (coins, candles, tracks, creators, profiles).
- React wrapper (`/react`), a side-effect `define` entry and an IIFE build for a `<script>` tag.
- ESM and CommonJS builds with TypeScript types for every entry.
