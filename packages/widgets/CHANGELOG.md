# Changelog

## 0.3.2

- The npm page shows the generated README top (product banner, install line, short quickstart, links from the registry): 0.3.1 was packed before that README landed. No code change.

## 0.3.1

- Package links point at the current hosts; the package is checked by the domain gate before every pack.

## 0.3.0 - 2026-12-19

- Morion testnet is live on its public RPC: `morion` / `morionTestnet` now point at `https://rpc.railhaus.xyz/gullychain/evm/7878787` (through Railhaus; no key, 25 requests a second per visitor, no WebSocket). `MORION_STATUS` and `morion.custom.status` are `'testnet'`, `morion.custom.planned` is `false`, `MORION_SERVICES.rpc` is `'testnet'`.
- Breaking: the two planned RPC hosts of 0.2.0 are gone (they never answered). `MORION_EXPLORER_URL` is `null` and the chain object and `morionAddChainParams()` carry no block explorer until one is open. Explorer, faucet and bridge stay `'soon'`; `MORION_CONTRACTS` stays empty.
- New `MORION_TESTNET_PAGE_URL` (https://morionhq.xyz/testnet/): network details, addresses and examples on one page.

## 0.2.0 - 2026-12-18

- Breaking: Holder Map no longer lists the retired testnet (`gully`, 485590).
- New `@gullylabs/widgets/morion`: viem chain definition for Morion testnet (chain 7878787, Arbitrum Orbit L3 on Arbitrum Sepolia), `status: 'soon'` metadata, `isMorionLive()` / `assertMorionLive()` (asks the RPC for its chain id), `MorionNotLiveError`, an empty `MORION_CONTRACTS` map (filled only after deploys), `morionAddChainParams()`, and faucet + bridge client interfaces that reject until the services exist. Morion is not live yet.
- New `@gullylabs/widgets/morion/stealth`: ERC-5564 scheme 1 / ERC-6538 stealth receiving (keys, meta-addresses, stealth address, announcement check, stealth private key, metadata, `scanAnnouncements` behind the not-live guard).
- New `@gullylabs/widgets/morion/pq`: HybridPQAccount helpers (ECDSA + ML-DSA-44 hybrid signature, EntryPoint v0.7 userOpHash and signing, off-chain verify, account and factory ABIs and calldata, `getHybridAccountAddress` behind the not-live guard).
- `viem` (^2.21) and `@noble/curves` (^1.9) are optional peer dependencies, needed only for the Morion entries. The other entries still have no runtime dependencies.

## 0.1.0 - 2026-10-30

- First release of `@gullylabs/widgets`: the tracker client, the Holder Map client with `<HolderMap>`, and the tracker widget loader with `<GullyWidget>`, merged from `@gullylabs/tracker` 0.1.0, `@gullylabs/holders` 0.1.0 and `@gullylabs/widget` 0.1.0 (same APIs).
- Holder Map: the `gully` testnet (chain id 485590, since retired) is a supported chain.
- ESM and CommonJS builds with TypeScript types for every entry.
