/**
 * Post-quantum accounts on Morion (@gullylabs/widgets/morion/pq): helpers for HybridPQAccount, an ERC-4337
 * (EntryPoint v0.7) smart account that moves funds only when BOTH a classic ECDSA signature AND an ML-DSA-44
 * (FIPS 204, empty context) signature are valid.
 *
 * Signature layout (2485 bytes): ECDSA r||s||v (65 B, v 27/28, low-s) over the EIP-191 personal message of the 32-byte
 * hash, then ML-DSA-44 (2420 B) over the raw 32-byte hash. For a user operation the hash is the v0.7 userOpHash, which
 * already commits to the chain id and the EntryPoint.
 *
 * STATUS: prepared, NOT live. Nothing is deployed on Morion: the factory and verifier addresses are empty until they
 * are deployed and through the testnet gates. Testnet only. Plain EOAs on Morion are not post-quantum; neither are
 * the sequencer, the bridge or the parent chain. Never describe this as a "quantum-safe chain".
 *
 * Bring your own ML-DSA-44 implementation (e.g. `@noble/post-quantum`, MIT) through the `MlDsaSigner` interface.
 * Needs `viem` (peer dependency).
 */
import {
  bytesToHex,
  concat,
  encodeFunctionData,
  hexToBytes,
  parseAbi,
  recoverMessageAddress,
  size,
  slice,
  type Address,
  type Hex,
  type PublicClient,
} from 'viem'
import { entryPoint07Address, getUserOperationHash, type UserOperation } from 'viem/account-abstraction'
import { MORION_CHAIN_ID, MORION_CONTRACTS, MorionNotLiveError } from './chain.js'

export const ECDSA_SIG_LEN = 65
export const MLDSA44_PUBLIC_KEY_LEN = 1312
export const MLDSA44_SIG_LEN = 2420
export const HYBRID_SIG_LEN = ECDSA_SIG_LEN + MLDSA44_SIG_LEN // 2485
/** Seven days between a guardian's proposal and when recovery can run. */
export const RECOVERY_DELAY_SECONDS = 7 * 24 * 60 * 60

/** Canonical ERC-4337 EntryPoint v0.7 (same address on every chain that has it; NOT deployed on Morion yet). */
export const ENTRY_POINT_V07: Address = entryPoint07Address
/**
 * Native ML-DSA-44 precompile (EIP-8355, a standard that is not final, address 0x12) in Morion's own Nitro build. It
 * answers on the testnet since 2026-12-19 (input: public key 1312 bytes, signature 2420 bytes, then the message; returns
 * 32 bytes, 1 or 0). The hybrid account and its factory are not deployed yet (MORION_CONTRACTS is empty).
 */
export const MLDSA44_PRECOMPILE_PLANNED: Address = '0x0000000000000000000000000000000000000012'

const HALF_N = 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0n

export const hybridPQAccountAbi = parseAbi([
  'function execute(address target, uint256 value, bytes data)',
  'function executeBatch(address[] targets, uint256[] values, bytes[] datas)',
  'function isValidSignature(bytes32 hash, bytes signature) view returns (bytes4)',
  'function setOwner(address newOwner)',
  'function setPQKey(bytes newPublicKey)',
  'function setVerifier(address newVerifier)',
  'function setGuardian(address newGuardian)',
  'function proposeRecovery(address newOwner, bytes newPublicKey)',
  'function cancelRecovery()',
  'function executeRecovery()',
  'function pqPublicKey() view returns (bytes)',
  'function owner() view returns (address)',
  'function verifier() view returns (address)',
  'function guardian() view returns (address)',
])

export const hybridPQAccountFactoryAbi = parseAbi([
  'function createAccount(address owner, bytes pqPublicKey, address guardian, bytes32 salt) returns (address account)',
  'function getAddress(address owner, bytes pqPublicKey, address guardian, bytes32 salt) view returns (address)',
])

/** An ML-DSA-44 key you control. `sign` must be FIPS 204 ML-DSA.Sign with an EMPTY context (pure, not pre-hash). */
export interface MlDsaSigner {
  /** 1312 bytes */
  publicKey: Uint8Array
  sign(message: Uint8Array): Uint8Array | Promise<Uint8Array>
}

/** Anything that signs an EIP-191 personal message over raw bytes, e.g. a viem LocalAccount or WalletClient account. */
export interface EcdsaSigner {
  signMessage(args: { message: { raw: Hex } }): Promise<Hex>
}

/** Normalises v (0/1 -> 27/28) and checks the shape the account accepts (65 bytes, low-s). */
export function normalizeEcdsaSignature(sig: Hex): Hex {
  const b = hexToBytes(sig)
  if (b.length !== ECDSA_SIG_LEN) throw new Error(`ECDSA signature must be ${ECDSA_SIG_LEN} bytes, got ${b.length}`)
  let v = b[64]!
  if (v === 0 || v === 1) v += 27
  if (v !== 27 && v !== 28) throw new Error(`ECDSA v must be 27 or 28, got ${b[64]}`)
  const s = BigInt(bytesToHex(b.slice(32, 64)))
  if (s > HALF_N) throw new Error('ECDSA signature has high s; the account rejects it')
  b[64] = v
  return bytesToHex(b)
}

/** ECDSA (65 B) ++ ML-DSA-44 (2420 B) = 2485 bytes. */
export function encodeHybridSignature(ecdsaSignature: Hex, mlDsaSignature: Hex | Uint8Array): Hex {
  const ml = typeof mlDsaSignature === 'string' ? mlDsaSignature : bytesToHex(mlDsaSignature)
  if (size(ml) !== MLDSA44_SIG_LEN) throw new Error(`ML-DSA-44 signature must be ${MLDSA44_SIG_LEN} bytes, got ${size(ml)}`)
  return concat([normalizeEcdsaSignature(ecdsaSignature), ml])
}

export function splitHybridSignature(signature: Hex): { ecdsa: Hex; mlDsa: Hex } {
  if (size(signature) !== HYBRID_SIG_LEN) throw new Error(`hybrid signature must be ${HYBRID_SIG_LEN} bytes`)
  return { ecdsa: slice(signature, 0, ECDSA_SIG_LEN), mlDsa: slice(signature, ECDSA_SIG_LEN) }
}

/** Signs a 32-byte hash with both keys and returns the 2485-byte hybrid signature (also valid for ERC-1271). */
export async function signHybrid(args: { hash: Hex; ecdsa: EcdsaSigner; mlDsa: MlDsaSigner }): Promise<Hex> {
  if (size(args.hash) !== 32) throw new Error('hash must be 32 bytes')
  const [ecdsaSig, mlSig] = await Promise.all([
    args.ecdsa.signMessage({ message: { raw: args.hash } }),
    Promise.resolve(args.mlDsa.sign(hexToBytes(args.hash))),
  ])
  return encodeHybridSignature(ecdsaSig, mlSig)
}

/**
 * A correctly sized stand-in signature for gas estimation (eth_estimateUserOperationGas). It never validates: the
 * account returns SIG_VALIDATION_FAILED for it, which is what bundlers expect from a dummy.
 */
export const HYBRID_DUMMY_SIGNATURE: Hex = `0x${'ff'.repeat(32)}${'7f'}${'ff'.repeat(31)}1c${'ff'.repeat(MLDSA44_SIG_LEN)}`

export interface UserOpHashOptions {
  /** default 7878787 (Morion) */
  chainId?: number
  /** default the canonical EntryPoint v0.7 */
  entryPoint?: Address
}

/** The EntryPoint v0.7 userOpHash (what both keys sign). */
export function getHybridUserOpHash(userOperation: UserOperation<'0.7'>, o: UserOpHashOptions = {}): Hex {
  return getUserOperationHash({
    chainId: o.chainId ?? MORION_CHAIN_ID,
    entryPointAddress: o.entryPoint ?? ENTRY_POINT_V07,
    entryPointVersion: '0.7',
    userOperation,
  })
}

/** Hashes and signs a v0.7 user operation; returns the operation with `signature` set. */
export async function signHybridUserOperation(
  args: { userOperation: UserOperation<'0.7'>; ecdsa: EcdsaSigner; mlDsa: MlDsaSigner } & UserOpHashOptions,
): Promise<UserOperation<'0.7'>> {
  const hash = getHybridUserOpHash(args.userOperation, args)
  const signature = await signHybrid({ hash, ecdsa: args.ecdsa, mlDsa: args.mlDsa })
  return { ...args.userOperation, signature }
}

/**
 * Off-chain check of a hybrid signature, the same rules the account applies: exact length, low-s, v 27/28, ECDSA
 * signer == owner, and ML-DSA-44 valid under the account's public key. `verifyMlDsa` is your library's verify
 * (empty context). Useful before submitting, and in tests.
 */
export async function verifyHybridSignature(args: {
  hash: Hex
  signature: Hex
  owner: Address
  pqPublicKey: Uint8Array
  verifyMlDsa: (publicKey: Uint8Array, message: Uint8Array, signature: Uint8Array) => boolean | Promise<boolean>
}): Promise<boolean> {
  let parts: { ecdsa: Hex; mlDsa: Hex }
  try {
    parts = splitHybridSignature(args.signature)
    if (normalizeEcdsaSignature(parts.ecdsa) !== parts.ecdsa.toLowerCase()) return false // v must already be 27/28
  } catch {
    return false
  }
  let signer: Address
  try {
    signer = await recoverMessageAddress({ message: { raw: args.hash }, signature: parts.ecdsa })
  } catch {
    return false
  }
  if (signer.toLowerCase() !== args.owner.toLowerCase()) return false
  return Boolean(await args.verifyMlDsa(args.pqPublicKey, hexToBytes(args.hash), hexToBytes(parts.mlDsa)))
}

export interface CreateAccountArgs {
  owner: Address
  /** 1312-byte ML-DSA-44 public key */
  pqPublicKey: Hex | Uint8Array
  /** optional recovery guardian (e.g. a Safe); zero address = no recovery */
  guardian?: Address
  salt?: Hex
}

const ZERO_ADDRESS: Address = '0x0000000000000000000000000000000000000000'
const ZERO_SALT: Hex = `0x${'00'.repeat(32)}`

function createArgs(a: CreateAccountArgs) {
  const pk = typeof a.pqPublicKey === 'string' ? a.pqPublicKey : bytesToHex(a.pqPublicKey)
  if (size(pk) !== MLDSA44_PUBLIC_KEY_LEN) throw new Error(`ML-DSA-44 public key must be ${MLDSA44_PUBLIC_KEY_LEN} bytes`)
  return [a.owner, pk, a.guardian ?? ZERO_ADDRESS, a.salt ?? ZERO_SALT] as const
}

/** `factoryData` for the first user operation (the EntryPoint calls the factory with it). */
export function encodeCreateAccount(a: CreateAccountArgs): Hex {
  return encodeFunctionData({ abi: hybridPQAccountFactoryAbi, functionName: 'createAccount', args: createArgs(a) })
}

/** `callData` for one call from the account. */
export function encodeExecute(target: Address, value: bigint, data: Hex = '0x'): Hex {
  return encodeFunctionData({ abi: hybridPQAccountAbi, functionName: 'execute', args: [target, value, data] })
}

/** `callData` for several calls from the account, in order, all or nothing. */
export function encodeExecuteBatch(calls: readonly { to: Address; value?: bigint; data?: Hex }[]): Hex {
  return encodeFunctionData({
    abi: hybridPQAccountAbi,
    functionName: 'executeBatch',
    args: [calls.map((c) => c.to), calls.map((c) => c.value ?? 0n), calls.map((c) => c.data ?? '0x')],
  })
}

/**
 * The counterfactual account address, read from the factory. Guarded: throws MorionNotLiveError unless the client is
 * on chain 7878787 and a factory address is known (MORION_CONTRACTS is empty until the factory is deployed).
 */
export async function getHybridAccountAddress(
  args: CreateAccountArgs & { client: Pick<PublicClient, 'getChainId' | 'readContract'>; factory?: Address },
): Promise<Address> {
  const factory = args.factory ?? MORION_CONTRACTS.hybridPQAccountFactory
  if (!factory) throw new MorionNotLiveError('HybridPQAccountFactory is not deployed on Morion yet; pass `factory`')
  let chainId: number
  try {
    chainId = await args.client.getChainId()
  } catch {
    throw new MorionNotLiveError()
  }
  if (chainId !== MORION_CHAIN_ID) throw new MorionNotLiveError(`client is on chain ${chainId}, not Morion (${MORION_CHAIN_ID})`)
  return args.client.readContract({
    address: factory,
    abi: hybridPQAccountFactoryAbi,
    functionName: 'getAddress',
    args: createArgs(args),
  }) as Promise<Address>
}
