import { isDate } from './dates'
import { emptyState, TOTAL, upgradeDay } from './engine'
import { discordAddress, webAddress } from './links'
import { MODULES } from './types'
import type { State } from './types'

const KEY = 'heute'
const SPARE = 'heute-spare'

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const count = (v: unknown, max: number) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max

/** Accepts only data this app wrote. Anything else is refused as a whole. */
export function parseState(text: string): State | null {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  if (!isObj(raw) || (raw.version !== 1 && raw.version !== 2)) return null
  const old = raw.version === 1
  // Left over from older versions: answers of the exercises, and the choice between Tandem and HelloTalk.
  const { answers: _, partner: _p, ...kept } = raw
  const s = { ...emptyState(), ...kept, version: 2 } as State
  const lists = (['main', 'speaking', 'writing', 'grammar'] as const).every((k) => count(s[k], TOTAL[k]))
  if (!lists || !count(s.turn, 4) || !count(s.b1Extra, 1e6)) return null
  if (s.setup !== null) {
    const { off, study, b1 } = isObj(s.setup) ? s.setup : ({} as never)
    if (!Array.isArray(off) || off.length === 0 || !off.every((d) => count(d, 6)) || !off.includes(study)) return null
    if (b1 !== null && !isDate(b1)) return null
  }
  if (!Array.isArray(s.mocks) || s.mocks.length > 4) return null
  for (const m of s.mocks) {
    if (!isObj(m) || !isDate(m.date) || !isObj(m.scores)) return null
    if (!MODULES.every((x) => m.scores[x] === undefined || count(m.scores[x], 100))) return null
  }
  if (!isObj(s.clips) || !(['ready', 'playing'] as const).every((k) => count(s.clips[k], 1e6)) || !count(s.clips.step, 4)) return null
  if (s.clips.playing > s.clips.ready || typeof s.helper !== 'boolean') return null
  if (typeof s.ankiforge !== 'string' || webAddress(s.ankiforge) === null) return null
  if (typeof s.discord !== 'string' || discordAddress(s.discord) === null) return null
  if (!isObj(s.log) || !isObj(s.texts)) return null
  if (!Object.values(s.texts).every((t) => typeof t === 'string')) return null
  if (s.day !== null) {
    const d = s.day
    if (!isObj(d) || !isDate(d.date) || !Array.isArray(d.cards) || !count(d.done, d.cards.length)) return null
    if (!d.cards.every((c) => isObj(c) && isObj(c.task) && typeof c.task.kind === 'string')) return null
    if (old) s.day = upgradeDay(d)
  }
  return s
}

export function load(store: Storage = localStorage): State {
  for (const key of [KEY, SPARE]) {
    const text = store.getItem(key)
    const s = text && parseState(text)
    if (s) return s
  }
  return emptyState()
}

/** Keeps the last good version as a spare, in case the phone stops in the middle of writing. */
export function save(s: State, store: Storage = localStorage): void {
  const before = store.getItem(KEY)
  const text = JSON.stringify(s)
  if (text === before) return
  if (before && parseState(before)) store.setItem(SPARE, before)
  store.setItem(KEY, text)
}

export const backupName = (date: string) => `heute-backup-${date}.json`

export function backupFile(s: State, date: string): File {
  // A running timer means nothing on another day or phone.
  return new File([JSON.stringify({ ...s, timer: null }, null, 1)], backupName(date), { type: 'application/json' })
}
