// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import * as kre8 from '@kre8fun/embed'
import * as kre8Client from '@kre8fun/embed/client'
import * as kre8React from '@kre8fun/embed/react'
import * as oldClient from '../src/client'
import * as old from '../src/index'
import * as oldReact from '../src/react'

describe('@gullylabs/kre8-embed keeps working as a re-export of @kre8fun/embed', () => {
  it('exposes every export of the new package from the old entry', () => {
    expect(Object.keys(kre8).length).toBeGreaterThan(20)
    for (const k of Object.keys(kre8)) expect(Object.keys(old)).toContain(k)
    expect(old.defineKre8Embeds).toBe(kre8.defineKre8Embeds)
    expect(old.createKre8Client).toBe(kre8.createKre8Client)
    expect(old.Kre8CoinCardElement).toBe(kre8.Kre8CoinCardElement)
    expect(old.ALLOWED_EMBED_ORIGINS).toEqual(['https://kre8.fun', 'https://app.kre8.fun'])
  })
  it('exposes the client and React entries', () => {
    for (const k of Object.keys(kre8Client)) expect(Object.keys(oldClient)).toContain(k)
    expect(oldClient.createKre8Client).toBe(kre8Client.createKre8Client)
    for (const k of Object.keys(kre8React)) expect(Object.keys(oldReact)).toContain(k)
    expect(oldReact.Kre8CoinCard).toBe(kre8React.Kre8CoinCard)
  })
  it('the old define entry registers the same three elements', async () => {
    await import('../src/define')
    for (const tag of [kre8.COIN_CARD_TAG, kre8.PLAYER_TAG, kre8.BACK_BUTTON_TAG]) expect(customElements.get(tag)).toBeTypeOf('function')
  })
})
