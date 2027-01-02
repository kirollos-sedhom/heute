import type { Module } from './types'

/**
 * Every address the app can open. Checked on 30 and 31 December 2026, except DW, which could not be
 * opened from the place where this app was built. The Shadowing Player
 * has no address, so its tasks name the app and the step. AnkiForge's address is typed in Settings.
 */
const enc = encodeURIComponent
const playPage = (id: string) => `https://play.google.com/store/apps/details?id=${id}`

export type Platform = 'android' | 'ios' | 'other'
export function platform(ua: string = navigator.userAgent, touch: number = navigator.maxTouchPoints ?? 0): Platform {
  if (/android/i.test(ua)) return 'android'
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && touch > 1)) return 'ios'
  return 'other'
}

export const DW = 'https://www.dw.com/langsamenachrichten'
export const VHS = 'https://b2-beruf.vhs-lernportal.de'
export const CLAUDE = 'https://claude.ai/new'

/** Only web addresses. Returns '' for an empty field and null for anything else. */
export function webAddress(text: string): string | null {
  const t = text.trim()
  if (!t) return ''
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^[^/]*:\d/.test(t) ? t : `https://${t}`)
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname ? url.href : null
  } catch {
    return null
  }
}

/** The helper app from opener/. It starts AnkiDroid, which a website can't do by itself. */
export const OPENER = './heute-opener.apk'

/**
 * AnkiDroid's only own link opens the card browser. So Android asks the helper app to open the deck list.
 * Without the helper, Chrome shows AnkiDroid's page in Google Play, with an Open button. A computer has no such link.
 */
export function anki(on: Platform): string | null {
  if (on === 'ios') return 'anki://'
  if (on === 'android')
    return `intent://anki#Intent;scheme=heute-opener;package=io.github.kirollossedhom.heute.opener;S.browser_fallback_url=${enc(playPage('com.ichi2.anki'))};end`
  return null
}

/** A Discord channel, server or invite. Returns '' for an empty field and null for anything else. */
export function discordAddress(text: string): string | null {
  const url = webAddress(text)
  if (!url) return url
  const { protocol, hostname, pathname } = new URL(url)
  return protocol === 'https:' && /^((www\.|ptb\.|canary\.)?discord\.com|discord\.gg)$/.test(hostname) && pathname.length > 1 ? url : null
}

/** Opens the server from Settings, or just Discord. On Android it names the app, because a browser would stay in the browser. */
export function discord(server: string, on: Platform): string {
  const url = server || 'https://discord.com/channels/@me'
  if (on !== 'android') return url
  const { host, pathname, search } = new URL(url)
  return `intent://${host}${pathname}${search}#Intent;scheme=https;package=com.discord;S.browser_fallback_url=${enc(server || playPage('com.discord'))};end`
}

const B1_PAGE = 'https://www.goethe.de/de/spr/prf/ueb/pb1.html'
const B2_PAGE = 'https://www.goethe.de/de/spr/prf/ueb/pb2.html'
const FILES = 'https://www.goethe.de/pro/relaunch/prf/materialien'
const online = (level: 'b1_mod' | 'b2_mod_2MX6', m: Module) => `https://bfu.goethe.de/${level}/${m}.php`

/** B1 has four sets: 1 is online, 2 to 4 are PDFs. Listening needs PDF and audio, so it opens the page with both. */
export function b1Practice(set: number, m: Module): string {
  if (set === 1) return online('b1_mod', m)
  if (m === 'hoeren') return `${B1_PAGE}#infotext-${set === 2 ? '10453957' : '10453960'}`
  return `${FILES}/B1/${{ 2: 'B1_Uebungssatz_Erwachsene', 3: 'b1_modellsatz_jugend', 4: 'B1_Uebungssatz_Jugendliche' }[set]}.pdf`
}

/** B2 has two sets: 1 is online, 2 is the PDF for young people. */
export function b2Practice(set: number, m: Module): string {
  if (set === 1) return online('b2_mod_2MX6', m)
  return m === 'hoeren' ? `${B2_PAGE}#infotext-10453951` : `${FILES}/B2/b2_modellsatz_jugendliche.pdf`
}
