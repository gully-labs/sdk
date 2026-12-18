# Changelog

## 0.2.0 - 2026-12-18

- Breaking: Holder Map no longer lists the retired Gully Chain testnet (`gully`, 485590).
- New `@gullylabs/widgets/morion`: viem chain definition for Morion testnet (chain 7878787, Arbitrum Orbit L3 on Arbitrum Sepolia), `status: 'soon'` metadata, `isMorionLive()` / `assertMorionLive()` (asks the RPC for its chain id), `MorionNotLiveError`, an empty `MORION_CONTRACTS` map (filled only after deploys), `morionAddChainParams()`, and faucet + bridge client interfaces that reject until the services exist. Morion is not live yet.
- New `@gullylabs/widgets/morion/stealth`: ERC-5564 scheme 1 / ERC-6538 stealth receiving (keys, meta-addresses, stealth address, announcement check, stealth private key, metadata, `scanAnnouncements` behind the not-live guard).
- New `@gullylabs/widgets/morion/pq`: HybridPQAccount helpers (ECDSA + ML-DSA-44 hybrid signature, EntryPoint v0.7 userOpHash and signing, off-chain verify, account and factory ABIs and calldata, `getHybridAccountAddress` behind the not-live guard).
- `viem` (^2.21) and `@noble/curves` (^1.9) are optional peer dependencies, needed only for the Morion entries. The other entries still have no runtime dependencies.

## 0.1.0 - 2026-10-30

- First release of `@gullylabs/widgets`: the tracker client, the Holder Map client with `<HolderMap>`, and the tracker widget loader with `<GullyWidget>`, merged from `@gullylabs/tracker` 0.1.0, `@gullylabs/holders` 0.1.0 and `@gullylabs/widget` 0.1.0 (same APIs).
- Holder Map: Gully Chain (`gully`, chain id 485590) is a supported chain.
- ESM and CommonJS builds with TypeScript types for every entry.
