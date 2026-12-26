/**
 * The ML-DSA-44 signature verification precompile of the Morion testnet node.
 *
 * What it is: a precompile that checks one ML-DSA-44 (FIPS 204) signature. Input is raw bytes, no ABI encoding:
 * public key, then signature, then the message (any length, may be empty). It returns 32 bytes, 1 when the signature
 * is valid for that key and message and 0 otherwise, and it does not revert. A signature made with a non-empty
 * FIPS 204 context is not accepted. The layout follows a standard that is not final (see `MLDSA44.spec`), so the
 * address or the layout can change with it.
 *
 * What it is not: it does not make the chain, its accounts, its sequencer or its bridge post-quantum. It verifies a
 * signature; what a contract does with the answer is up to that contract.
 */
import { bytesToHex, concat, hexToBigInt, size, type Address, type Hex, type PublicClient } from 'viem'
import { MorionNotAvailableError } from './chain.js'
import { CHAIN_ID, MLDSA44 } from './generated.js'

type Bytes = Hex | Uint8Array
const hex = (b: Bytes): Hex => (typeof b === 'string' ? b : bytesToHex(b))

function precompile() {
  if (!MLDSA44) throw new MorionNotAvailableError('The registry lists no ML-DSA-44 precompile on the Morion testnet')
  return MLDSA44
}

/** The precompile's address on Morion testnet. Throws when the registry lists none. */
export function mldsa44Address(): Address {
  return precompile().address
}

export interface MlDsa44Input {
  /** 1312 bytes */
  publicKey: Bytes
  /** 2420 bytes, made with an empty FIPS 204 context */
  signature: Bytes
  /** the signed message, any length */
  message: Bytes
}

/** The precompile's calldata: publicKey ++ signature ++ message. Throws when the key or signature has the wrong length. */
export function encodeMlDsa44Input(input: MlDsa44Input): Hex {
  const p = precompile()
  const [pk, sig, msg] = [hex(input.publicKey), hex(input.signature), hex(input.message)]
  if (size(pk) !== p.publicKeyBytes) throw new RangeError(`ML-DSA-44 public key must be ${p.publicKeyBytes} bytes, got ${size(pk)}`)
  if (size(sig) !== p.signatureBytes) throw new RangeError(`ML-DSA-44 signature must be ${p.signatureBytes} bytes, got ${size(sig)}`)
  return concat([pk, sig, msg])
}

/** The read-only part of a viem client this call needs. */
export type MlDsa44Client = Pick<PublicClient, 'getChainId' | 'call'>

/**
 * Asks the Morion testnet node whether an ML-DSA-44 signature is valid (one `eth_call`, nothing is sent or signed).
 * Refuses a client that is not on chain 7878787: address 0x12 means something else, or nothing, on other chains.
 */
export async function verifyMlDsa44(client: MlDsa44Client, input: MlDsa44Input): Promise<boolean> {
  const data = encodeMlDsa44Input(input)
  const chainId = await client.getChainId()
  if (chainId !== CHAIN_ID) throw new MorionNotAvailableError(`the client is on chain ${chainId}, not the Morion testnet (${CHAIN_ID})`)
  const { data: out } = await client.call({ to: mldsa44Address(), data })
  if (!out || size(out) !== 32) throw new MorionNotAvailableError('the ML-DSA-44 precompile did not answer with 32 bytes; this node may not have it')
  return hexToBigInt(out) === 1n
}
