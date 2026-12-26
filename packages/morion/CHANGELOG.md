# Changelog

## 0.1.0

First version. Morion testnet (chain 7878787) only.

- `morionTestnet` for viem and `morionEthers` for ethers, `createMorionPublicClient`, `isMorionTestnetLive`.
- `addToWallet` / `addToWalletParams` (EIP-3085), explorer links, `morionLinks`, `morionSafeUrl`.
- Faucet reads: `getFaucetInfo`, `getFaucetStatus`. No claim helper: a payout needs the faucet's own check in the browser.
- Bridge for test ETH: `prepareDeposit`, `prepareWithdraw` (transaction objects for the person's wallet), `getBridgeBalance`, `readWithdrawal`, `isWithdrawalClaimed`. Finishing a withdrawal is done on the bridge page.
- `verifyMlDsa44` / `encodeMlDsa44Input`: a typed call to the ML-DSA-44 signature verification precompile.
- Every address and host is generated from the Gully Labs registry; a test fails when the generated file is behind.
