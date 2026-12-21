# Changelog

## 0.2.1 - 2026-12-20

- README only: header and links from the Gully Labs registry; depends on `@kre8fun/embed` ^0.2.1. No code change.

## 0.2.0 - 2026-12-20

- Renamed to `@kre8fun/embed`. This package now re-exports it (`.`, `/define`, `/react`, `/client` and
  `dist/kre8-embed.global.js`) and depends on it.
- It follows `@kre8fun/embed` 0.2.0, which has breaking changes for the data client and the allowed origins: see
  https://github.com/gully-labs/sdk/blob/main/packages/kre8/CHANGELOG.md
- Package links come from the Gully Labs registry; the package is checked by the domain gate before every pack.

## 0.1.0 - 2026-10-30

- First release: the `<kre8-coin-card>`, `<kre8-player>` and `<kre8-back-button>` web components, a React wrapper and a
  read-only data client.
