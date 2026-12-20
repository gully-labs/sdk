# Changelog

## 0.2.1

- Package links come from the Gully Labs registry; the package is checked by the domain gate before every pack.

## 0.2.0 - 2026-11-25 (not published)

- Follows `@swoopads/sdk` 0.2.0: the ad rules (exact size or nothing, no layout shift, one unit in view on phones, never on money,
  sign-in or form pages). `<gully-ad-slot>` now needs a `size` attribute.

## 0.1.0 - 2026-11-22

- Renamed to `@swoopads/sdk`. This package now re-exports it (`.`, `/server`, `/react`, `/define`) and depends on it.
