# Changelog

## 0.2.2

- The npm page shows the generated README top (product banner, install line, short quickstart, links from the registry): 0.2.1 was packed before that README landed. No code change.

## 0.2.1

- Package links point at the current hosts; the package is checked by the domain gate before every pack.

## 0.2.0

- Docs: the retired chain's docs link is gone.
- Breaking: the retired testnet 485590 (key `gully`) is no longer a supported chain; `GULLY_CHAIN_ID` is removed.

## 0.1.0 - 2026-10-30

Initial release.

- `GullySecurity` client for the gullysecurity.xyz API: published reports, stats, live feed, engine status, offer,
  sample report, Gully Score (index, methodology, one contract), the visitor's scans (start, get, wait, cancel,
  publish, report HTML) and Security Review requests. Injectable fetch, `baseUrl`, timeouts, `AbortSignal`,
  typed `GullySecurityError`.
- `<gully-security-badge>` web component (`defineSecurityBadge()` or the side-effect entry
  `@gullylabs/security/badge.js`) showing the official "Secured by GullySecurity" badge from the brand kit,
  linking to the contract's published report or Gully Score page, with an optional status caption.
- React wrapper `@gullylabs/security/react`: `GullySecurityBadge`, `useGullyScore`.
- Testnet 485590 (key `gully`, since retired) supported everywhere the API supports it.
