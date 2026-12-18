---
title: Add Morion to your app
status: Planned
target: docs.morionhq.xyz/build/add-morion
note: DRAFT. Publish with the "Planned" badge until the Morion testnet answers on its public RPC; switch the badge to "Testnet" in the release that flips Morion live (TESTNET-READINESS step T18).
---

# Add Morion to your app

> **Planned.** Morion testnet is not live yet. The chain definition below is ready so you can wire your app now; it
> will not connect until the testnet is up. Check with `isMorionLive()` before you show Morion to users.

Morion is an Arbitrum Orbit L3 (rollup mode) that settles on Arbitrum Sepolia.

| | |
|---|---|
| Chain id | 7878787 (`0x783883`) |
| Name | Morion Testnet |
| Currency | ETH (test ETH, no value) |
| Parent chain | Arbitrum Sepolia (421614) |
| RPC (planned) | `https://rpc.gullyrpc.xyz/morion/evm/7878787`, `https://rpc.morionhq.xyz` |
| Explorer (planned) | `https://explorer.morionhq.xyz` |
| Faucet, bridge | Soon |

## 1. Install

```sh
npm install @gullylabs/widgets viem
```

## 2. Use the chain

```ts
import { createPublicClient, http } from 'viem'
import { morion, isMorionLive } from '@gullylabs/widgets/morion'

export async function morionClient() {
  if (!(await isMorionLive())) return null // show "Morion: Soon"
  return createPublicClient({ chain: morion, transport: http() })
}
```

`isMorionLive()` sends one `eth_chainId` request to each planned RPC and returns `true` only when one answers
7878787. It never throws. `assertMorionLive()` does the same and throws `MorionNotLiveError` (code
`MORION_NOT_LIVE`).

`morion.custom.status` is `'soon'` today. It becomes `'testnet'` in the SDK release that follows the launch.

## 3. Add Morion to a wallet

```ts
import { isMorionLive, morionAddChainParams } from '@gullylabs/widgets/morion'

if (await isMorionLive()) {
  await window.ethereum.request({ method: 'wallet_addEthereumChain', params: [morionAddChainParams()] })
}
```

## 4. Contract addresses

`MORION_CONTRACTS` is empty: nothing is deployed on Morion yet. Each address appears in an SDK release after its
contract is deployed, verified and tested on the testnet. `morionContract('stealthPay')` throws `MorionNotLiveError`
until then, so your code fails clearly instead of calling an empty address.

## 5. Stealth payments (Planned)

Receive payments at one-time addresses (ERC-5564, ERC-6538). Stealth addresses hide who was paid, not how much:
amounts, tokens and timing stay public.

```ts
import { generateStealthKeys, stealthMetaAddressOf, generateStealthAddress, matchAnnouncements } from '@gullylabs/widgets/morion/stealth'

const keys = generateStealthKeys()             // keep these in the user's wallet
const meta = stealthMetaAddressOf(keys)        // share this, or register it in ERC-6538
const pay = generateStealthAddress(meta)       // the payer sends to pay.stealthAddress
```

`scanAnnouncements()` reads the announcer's logs. It refuses to run until the announcer is deployed on Morion and your
client is on chain 7878787.

## 6. Post-quantum accounts (Planned)

HybridPQAccount is an ERC-4337 account (EntryPoint v0.7) that needs two signatures for every action: your normal
ECDSA key and an ML-DSA-44 key (FIPS 204). The SDK builds the 2485-byte signature and the user operation.

```ts
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa'
import { signHybridUserOperation } from '@gullylabs/widgets/morion/pq'

const pq = ml_dsa44.keygen(seed)               // seed: 32 random bytes kept by the wallet
const signed = await signHybridUserOperation({
  userOperation,
  ecdsa: account,                              // a viem account
  mlDsa: { publicKey: pq.publicKey, sign: (m) => ml_dsa44.sign(pq.secretKey, m) }, // @noble/post-quantum 0.4.x
})
```

What this protects: the account's own funds need both keys. What it does not: plain wallets on Morion, the sequencer,
the bridge and the parent chain still use classic keys.

Testnet only.
