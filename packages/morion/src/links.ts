/**
 * Links to the Morion surfaces, from the registry. A link is null while its service is not live.
 */
import { BRIDGE_URL, EXPLORER_URL, FAUCET, LINKS, STATUS_URL, TESTNET_PAGE_URL } from './generated.js'

export const morionLinks = Object.freeze({
  site: LINKS.morion.site,
  docs: LINKS.morion.docs,
  app: LINKS.morion.app,
  /** everything a developer needs on one page */
  testnet: TESTNET_PAGE_URL,
  explorer: EXPLORER_URL,
  faucet: FAUCET ? FAUCET.url : null,
  bridge: BRIDGE_URL,
  status: STATUS_URL,
  /** Morion Safe, the multisig app */
  safe: LINKS.safe.app,
})

/** The Morion Safe app (multisig). */
export function morionSafeUrl(): string {
  return `${LINKS.safe.app.replace(/\/+$/, '')}/`
}
