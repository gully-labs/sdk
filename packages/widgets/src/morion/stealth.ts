/**
 * Stealth receiving for Morion (@gullylabs/widgets/morion/stealth): ERC-5564 scheme 1 (secp256k1 with view tags) and
 * ERC-6538 meta-addresses, written from the EIP texts. Same conventions as the ScopeLift reference SDK (MIT):
 * compressed 33-byte keys; shared secret = compressed point p_eph * P_view, hashed with keccak256; view tag = first
 * byte of that hash. Interoperates with any wallet that speaks ERC-5564 scheme 1.
 *
 * STATUS: prepared, NOT live. The pure key and address maths below works today and is tested. `scanAnnouncements`
 * reads chain logs, so it refuses to run unless the client is on chain 7878787 and an announcer address is known
 * (MORION_CONTRACTS is empty until the contracts are deployed). Testnet only.
 *
 * What stealth addresses hide: who was paid. Not how much: amounts, tokens and timing stay public.
 *
 * Needs `viem` and `@noble/curves` (^1.9, peer dependencies).
 */
import { secp256k1 } from '@noble/curves/secp256k1'
import { bytesToHex, hexToBytes, keccak256, parseAbiItem, type Address, type Hex, type PublicClient } from 'viem'
import { publicKeyToAddress } from 'viem/accounts'
import { MORION_CHAIN_ID, MORION_CONTRACTS, MorionNotLiveError } from './chain.js'

/** ERC-5564 scheme id 1: secp256k1 with view tags. */
export const STEALTH_SCHEME_ID = 1n
/** ERC-3770 short name Morion plans to register (not registered yet). */
export const MORION_SHORT_NAME = 'morion'

const N = secp256k1.CURVE.n
const Point = secp256k1.ProjectivePoint

/** ERC-5564 Announcement event. */
export const announcementEvent = parseAbiItem(
  'event Announcement(uint256 indexed schemeId, address indexed stealthAddress, address indexed caller, bytes ephemeralPubKey, bytes metadata)',
)

export interface StealthKeys {
  spendingPrivateKey: Hex
  viewingPrivateKey: Hex
  /** 33 bytes, compressed */
  spendingPublicKey: Hex
  /** 33 bytes, compressed */
  viewingPublicKey: Hex
}

export interface GeneratedStealthAddress {
  stealthAddress: Address
  /** 33 bytes, compressed: goes into the announcement */
  ephemeralPublicKey: Hex
  /** 1 byte: metadata byte 0 of the announcement */
  viewTag: Hex
}

function toScalar(h: Hex): bigint {
  const k = BigInt(h)
  if (k <= 0n || k >= N) throw new Error('invalid secp256k1 private key')
  return k
}

const scalarHex = (k: bigint): Hex => `0x${k.toString(16).padStart(64, '0')}`

/** Compressed (33-byte) public key of a private key. */
export function stealthPublicKeyOf(privateKey: Hex): Hex {
  return bytesToHex(secp256k1.getPublicKey(hexToBytes(scalarHex(toScalar(privateKey))), true))
}

export function stealthKeysFromPrivate(spendingPrivateKey: Hex, viewingPrivateKey: Hex): StealthKeys {
  return {
    spendingPrivateKey,
    viewingPrivateKey,
    spendingPublicKey: stealthPublicKeyOf(spendingPrivateKey),
    viewingPublicKey: stealthPublicKeyOf(viewingPrivateKey),
  }
}

/** Fresh random spending + viewing keys (for passkey / smart accounts, whose signatures are not deterministic). */
export function generateStealthKeys(): StealthKeys {
  return stealthKeysFromPrivate(bytesToHex(secp256k1.utils.randomPrivateKey()), bytesToHex(secp256k1.utils.randomPrivateKey()))
}

/** The message an EOA signs to derive its stealth keys. Binds the keys to the chain id. */
export function stealthKeyDerivationMessage(chainId: number = MORION_CHAIN_ID): string {
  return `Morion stealth keys v1\nChain: ${chainId}\nSign only on a site you trust: this signature unlocks your private receiving keys.`
}

/**
 * Keys from a 65-byte ECDSA signature over `stealthKeyDerivationMessage()`. Only safe with deterministic (RFC 6979)
 * signers, such as most EOA wallets: a signer that randomises signatures would give different keys each time.
 */
export function deriveStealthKeysFromSignature(signature: Hex): StealthKeys {
  const b = hexToBytes(signature)
  if (b.length !== 65) throw new Error('expected a 65-byte signature')
  const spend = BigInt(keccak256(b.slice(0, 32))) % N
  const view = BigInt(keccak256(b.slice(32, 64))) % N
  if (spend === 0n || view === 0n) throw new Error('degenerate signature')
  return stealthKeysFromPrivate(scalarHex(spend), scalarHex(view))
}

/** ERC-6538 registry form: spendingPubKey ++ viewingPubKey, 66 bytes. */
export function stealthMetaAddressOf(keys: Pick<StealthKeys, 'spendingPublicKey' | 'viewingPublicKey'>): Hex {
  return `0x${keys.spendingPublicKey.slice(2)}${keys.viewingPublicKey.slice(2)}`
}

/** URI form `st:<shortName>:0x<spend><view>` (ERC-5564 / ERC-3770). */
export function stealthMetaAddressURI(meta: Hex, shortName: string = MORION_SHORT_NAME): string {
  return `st:${shortName}:${meta}`
}

/** Parses either form; throws if either key is not a point on secp256k1. */
export function parseStealthMetaAddress(input: string): { spendingPublicKey: Hex; viewingPublicKey: Hex } {
  let hex = input
  if (input.startsWith('st:')) {
    const parts = input.split(':')
    if (parts.length !== 3) throw new Error('invalid stealth meta-address URI')
    hex = parts[2]!
  }
  if (!/^0x[0-9a-fA-F]{132}$/.test(hex)) throw new Error('stealth meta-address must be 66 bytes (two compressed keys)')
  const spendingPublicKey = `0x${hex.slice(2, 68)}` as Hex
  const viewingPublicKey = `0x${hex.slice(68)}` as Hex
  Point.fromHex(spendingPublicKey.slice(2))
  Point.fromHex(viewingPublicKey.slice(2))
  return { spendingPublicKey, viewingPublicKey }
}

function hashedSharedSecret(privateKey: Hex, publicKey: Hex): Hex {
  return keccak256(secp256k1.getSharedSecret(hexToBytes(scalarHex(toScalar(privateKey))), hexToBytes(publicKey), true))
}

function stealthAddressFrom(spendingPublicKey: Hex, sh: Hex): Address {
  const s = BigInt(sh) % N
  if (s === 0n) throw new Error('degenerate shared secret')
  const P = Point.fromHex(spendingPublicKey.slice(2)).add(Point.BASE.multiply(s))
  return publicKeyToAddress(bytesToHex(P.toRawBytes(false)))
}

/** Sender side: a one-time address for the recipient's meta-address (either form). */
export function generateStealthAddress(meta: string, ephemeralPrivateKey?: Hex): GeneratedStealthAddress {
  const { spendingPublicKey, viewingPublicKey } = parseStealthMetaAddress(meta)
  const eph = ephemeralPrivateKey ?? bytesToHex(secp256k1.utils.randomPrivateKey())
  const sh = hashedSharedSecret(eph, viewingPublicKey)
  return {
    stealthAddress: stealthAddressFrom(spendingPublicKey, sh),
    ephemeralPublicKey: stealthPublicKeyOf(eph),
    viewTag: `0x${sh.slice(2, 4)}`,
  }
}

export interface AnnouncementCheck {
  ephemeralPublicKey: Hex
  /** metadata byte 0 */
  viewTag: Hex
  stealthAddress: Address
  viewingPrivateKey: Hex
  spendingPublicKey: Hex
}

/**
 * Recipient side: is this announcement mine? Needs only the VIEWING private key and the spending PUBLIC key, so a
 * scanner can find payments but never spend them. The view tag skips ~255/256 of other announcements early.
 */
export function checkStealthAnnouncement(a: AnnouncementCheck): boolean {
  let sh: Hex
  try {
    sh = hashedSharedSecret(a.viewingPrivateKey, a.ephemeralPublicKey)
  } catch {
    return false // malformed ephemeral key (spam)
  }
  if (`0x${sh.slice(2, 4)}`.toLowerCase() !== a.viewTag.toLowerCase()) return false
  return stealthAddressFrom(a.spendingPublicKey, sh).toLowerCase() === a.stealthAddress.toLowerCase()
}

/** p_stealth = p_spend + keccak(p_view * P_eph) mod n. Needs BOTH private keys. */
export function computeStealthPrivateKey(a: { ephemeralPublicKey: Hex; spendingPrivateKey: Hex; viewingPrivateKey: Hex }): Hex {
  const sh = BigInt(hashedSharedSecret(a.viewingPrivateKey, a.ephemeralPublicKey)) % N
  const k = (toScalar(a.spendingPrivateKey) + sh) % N
  if (k === 0n) throw new Error('degenerate stealth key')
  return scalarHex(k)
}

export interface StealthMetadata {
  viewTag: Hex
  /** bytes 1-4; 0xeeeeeeee for native ETH */
  selector?: Hex
  /** bytes 5-24; 0xEeee...EEeE for native ETH */
  token?: Address
  /** bytes 25-56 */
  amount?: bigint
}

const NATIVE_TOKEN: Address = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE'

/**
 * ERC-5564 metadata for a native ETH payment: view tag, 0xeeeeeeee, 0xEeee...EEeE, amount. (MorionStealthPay builds
 * this itself on chain; this helper is for direct announcer calls and tests.)
 */
export function encodeEthStealthMetadata(viewTag: Hex, amountWei: bigint): Hex {
  if (!/^0x[0-9a-fA-F]{2}$/.test(viewTag)) throw new Error('view tag must be 1 byte')
  if (amountWei < 0n || amountWei >= 2n ** 256n) throw new Error('amount out of range')
  return `0x${viewTag.slice(2)}eeeeeeee${NATIVE_TOKEN.slice(2).toLowerCase()}${amountWei.toString(16).padStart(64, '0')}`
}

/** Reads the ERC-5564 metadata layout (bytes after 56 are ignored). */
export function decodeStealthMetadata(metadata: Hex): StealthMetadata {
  const h = metadata.slice(2)
  if (h.length < 2) throw new Error('metadata must hold at least the view tag')
  const out: StealthMetadata = { viewTag: `0x${h.slice(0, 2)}` }
  if (h.length >= 10) out.selector = `0x${h.slice(2, 10)}`
  if (h.length >= 50) out.token = `0x${h.slice(10, 50)}` as Address
  if (h.length >= 114) out.amount = BigInt(`0x${h.slice(50, 114)}`)
  return out
}

export interface Announcement {
  schemeId: bigint
  stealthAddress: Address
  caller: Address
  ephemeralPubKey: Hex
  metadata: Hex
  blockNumber?: bigint
  transactionHash?: Hex
}

export interface MatchedAnnouncement extends Announcement {
  meta: StealthMetadata
}

/** Pure filter: the announcements (scheme 1) that belong to these keys. No network. */
export function matchAnnouncements(
  announcements: readonly Announcement[],
  keys: Pick<StealthKeys, 'viewingPrivateKey' | 'spendingPublicKey'>,
): MatchedAnnouncement[] {
  const out: MatchedAnnouncement[] = []
  for (const a of announcements) {
    if (a.schemeId !== STEALTH_SCHEME_ID) continue
    let meta: StealthMetadata
    try {
      meta = decodeStealthMetadata(a.metadata)
    } catch {
      continue
    }
    if (
      checkStealthAnnouncement({
        ephemeralPublicKey: a.ephemeralPubKey,
        viewTag: meta.viewTag,
        stealthAddress: a.stealthAddress,
        viewingPrivateKey: keys.viewingPrivateKey,
        spendingPublicKey: keys.spendingPublicKey,
      })
    )
      out.push({ ...a, meta })
  }
  return out
}

export interface ScanOptions {
  client: Pick<PublicClient, 'getChainId' | 'getLogs'>
  keys: Pick<StealthKeys, 'viewingPrivateKey' | 'spendingPublicKey'>
  fromBlock: bigint
  toBlock?: bigint | 'latest'
  /** ERC-5564 announcer. Default: MORION_CONTRACTS.erc5564Announcer (empty until deployed). */
  announcer?: Address
  /**
   * Only announcements made by this caller (indexed topic). Pass the MorionStealthPay address once it is deployed:
   * its announcements are always backed by a transfer, so free spam announcements are skipped.
   */
  caller?: Address
}

/**
 * Reads Announcement logs and returns the ones for these keys. Guarded: throws MorionNotLiveError unless the client
 * is connected to chain 7878787 (the testnet, or a local dev node with that id) and an announcer address is known.
 */
export async function scanAnnouncements(o: ScanOptions): Promise<MatchedAnnouncement[]> {
  const announcer = o.announcer ?? MORION_CONTRACTS.erc5564Announcer
  if (!announcer) throw new MorionNotLiveError('ERC-5564 announcer is not deployed on Morion yet; pass `announcer`')
  let chainId: number
  try {
    chainId = await o.client.getChainId()
  } catch {
    throw new MorionNotLiveError()
  }
  if (chainId !== MORION_CHAIN_ID) throw new MorionNotLiveError(`client is on chain ${chainId}, not Morion (${MORION_CHAIN_ID})`)
  const logs = await o.client.getLogs({
    address: announcer,
    event: announcementEvent,
    args: { schemeId: STEALTH_SCHEME_ID, ...(o.caller ? { caller: o.caller } : {}) },
    fromBlock: o.fromBlock,
    toBlock: o.toBlock ?? 'latest',
  })
  const anns: Announcement[] = logs.map((l) => ({
    schemeId: l.args.schemeId!,
    stealthAddress: l.args.stealthAddress!,
    caller: l.args.caller!,
    ephemeralPubKey: l.args.ephemeralPubKey!,
    metadata: l.args.metadata!,
    blockNumber: l.blockNumber ?? undefined,
    transactionHash: l.transactionHash ?? undefined,
  }))
  return matchAnnouncements(anns, o.keys)
}
