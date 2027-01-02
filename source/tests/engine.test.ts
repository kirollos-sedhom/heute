import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { addDays, msToNextDay, studyDate, isDate } from '../src/dates'
import { changeSetup, complete, currentCard, emptyState, estimateFinish, examModule, openDay, refreshDay, setHard, undo, weakest } from '../src/engine'
import { b1Practice, b2Practice, anki, discord, discordAddress, platform, webAddress } from '../src/links'
import { load, parseState, save } from '../src/store'
import { GRAMMAR } from '../src/content/grammar'
import { SPEAKING } from '../src/content/speaking'
import { WRITING } from '../src/content/writing'
import { describe as about } from '../src/describe'
import { sentenceCount, wordCount } from '../src/text'
import type { State } from '../src/types'

const base = (extra: Partial<State> = {}): State => ({ ...emptyState(), setup: { off: [5, 6], study: 5, b1: null }, ...extra })
const SUN = '2027-01-03'
const FRI = '2027-01-08'
class Mem { m = new Map<string, string>(); getItem = (k: string) => this.m.get(k) ?? null; setItem = (k: string, v: string) => void this.m.set(k, v) }
const mem = () => new Mem() as unknown as Storage

describe('dates', () => {
  it('starts a day at 04:00', () => {
    expect(studyDate(new Date(2027, 0, 4, 3, 59))).toBe('2027-01-03')
    expect(studyDate(new Date(2027, 0, 4, 4, 0))).toBe('2027-01-04')
    expect(studyDate(new Date(2027, 0, 1, 1, 0))).toBe('2026-12-31')
    expect(msToNextDay(new Date(2027, 0, 4, 3, 0, 0))).toBe(3_600_001)
    expect(msToNextDay(new Date(2027, 0, 4, 5, 0, 0))).toBe(23 * 3_600_000 + 1)
  })
  it('survives month ends, leap days and nonsense', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01')
    expect([isDate('2027-02-30'), isDate('2027-02-28'), isDate('x')]).toEqual([false, true, false])
  })
})

describe('a day', () => {
  it('takes back every kind of step exactly', () => {
    for (const [date, extra] of [[SUN, {}], [addDays(SUN, 1), { turn: 1 }], [FRI, {}], [FRI, { main: 8 }], [SUN, { clips: { ready: 3, playing: 2, step: 0 } }], [SUN, { turn: 1, clips: { ready: 3, playing: 3, step: 4 } }], [SUN, { helper: true, clips: { ready: 0, playing: 0, step: 4 } }], [SUN, { turn: 0, main: 20, setup: { off: [5, 6], study: 5, b1: addDays(SUN, 5) } }]] as const) {
      let s = openDay(base(extra as Partial<State>), date)
      const trail = [s]
      while (currentCard(s.day!)) { s = complete(s, 50); trail.push(s) }
      expect(s.log[date]).toBe('done')
      for (let i = trail.length - 2; i >= 0; i--) { s = undo(s); expect(s).toEqual(trail[i]) }
    }
  })
  it('keeps the evening item on a hard day, and can be taken back', () => {
    let s = openDay(base(), SUN)
    s = complete(s)
    const before = s
    s = setHard(s, true)
    expect(currentCard(s.day!)).toBeNull()
    expect(s.log[SUN]).toBe('hard')
    expect(s.main).toBe(0)
    expect(setHard(s, false)).toEqual(before)
    const tomorrow = openDay(s, addDays(SUN, 1))
    expect(tomorrow.day!.cards.map((c) => c.task)).toContainEqual({ kind: 'main', n: 1, module: 'lesen', set: 1 })
  })
  it('does not finish a test part without a result', () => {
    let s = openDay(base({ main: 8 }), FRI)
    s = complete(s)
    expect(complete(s)).toBe(s)
    s = complete(s, 0)
    expect(s.mocks[0]!.scores).toEqual({ lesen: 0 })
  })
  it('continues an interrupted test on the next study day', () => {
    let s = openDay(base({ main: 8 }), FRI)
    s = complete(complete(complete(s), 80), 60)
    s = openDay(s, addDays(FRI, 7))
    expect(s.day!.cards.map((c) => ('module' in c.task ? c.task.module : c.task.kind))).toEqual(['anki', 'schreiben', 'sprechen'])
  })
  it('changes the days off at once if nothing is done, else tomorrow', () => {
    const fresh = openDay(base(), SUN)
    const setup = { off: [0], study: 0, b1: null }
    expect(changeSetup(fresh, setup, SUN).day!.cards[1]!.slot).toBe('Sitting 1')
    const going = complete(fresh)
    expect(changeSetup(going, setup, SUN).day).toEqual(going.day)
  })
})

describe('tests and modules', () => {
  const mock = (l: number, h: number, w: number, p: number) => ({ date: SUN, scores: { lesen: l, hoeren: h, schreiben: w, sprechen: p } })
  it('finds the weakest module and passes at exactly 75', () => {
    expect(weakest(mock(80, 70, 60, 90))).toBe('schreiben')
    const turns = (m: ReturnType<typeof mock>) => Array.from({ length: 16 }, (_, i) => examModule(base({ mocks: [m] }), 49 + i))
    expect(turns(mock(75, 75, 75, 75)).filter((m) => m === 'lesen')).toHaveLength(4)
    expect(turns(mock(75, 75, 75, 74)).filter((m) => m === 'sprechen')).toHaveLength(8)
  })
})

describe('saving', () => {
  it('returns exactly what was saved', () => {
    const store = mem()
    let s = openDay(base({ texts: { 'writing-1': 'Schöne Grüße „ß“' }, ankiforge: 'https://example.org/', discord: 'https://discord.gg/abc', helper: true }), SUN)
    s = complete(s)
    save(s, store)
    expect(load(store)).toEqual(s)
  })
  it('falls back to the spare if the main copy is damaged', () => {
    const store = mem()
    save(base({ main: 5 }), store)
    save(base({ main: 6 }), store)
    store.setItem('heute', '{"version":1,"main":')
    expect(load(store).main).toBe(5)
  })
  it('refuses foreign or broken files', () => {
    const good = base()
    for (const bad of ['', '[]', '{}', '{"version":3}', JSON.stringify({ ...good, clips: { ready: 1, playing: 2, step: 0 } }), JSON.stringify({ ...good, ankiforge: 'javascript:alert(1)' }), JSON.stringify({ ...good, discord: 'https://example.org/' }), JSON.stringify({ ...good, main: 65 }), JSON.stringify({ ...good, main: '3' }), JSON.stringify({ ...good, setup: { off: [], study: 5, b1: null } }), JSON.stringify({ ...good, setup: { off: [1], study: 5, b1: null } }), JSON.stringify({ ...good, mocks: [{ date: SUN, scores: { lesen: 101 } }] }), JSON.stringify({ ...good, day: { date: SUN, cards: [], done: 3, hard: false } })])
      expect(parseState(bad), bad).toBeNull()
  })
})

describe('content', () => {
  it('has the promised amount', () => {
    expect([SPEAKING.length, WRITING.length, GRAMMAR.length]).toEqual([32, 16, 16])
    SPEAKING.forEach((x, i) => expect(x.format).toBe(i % 2 ? 'presentation' : 'discussion'))
    WRITING.forEach((x, i) => expect(x.format).toBe(i % 2 ? 'formal' : 'forum'))
    for (const theme of ['Everyday', 'Work', 'Education', 'Kindergarten']) expect(SPEAKING.filter((x) => x.theme === theme)).toHaveLength(8)
    expect(new Set(SPEAKING.map((x) => x.topic)).size).toBe(32)
    for (const u of GRAMMAR) { expect(u.examples, u.title).toHaveLength(6); expect(u.explain.length).toBeGreaterThan(4) }
    expect(new Set(GRAMMAR.flatMap((u) => u.examples)).size).toBe(96)
  })
  it('counts words', () => expect([wordCount(''), wordCount(' Ich  bin – hier. '), wordCount('Ein\nTest')]).toEqual([0, 3, 2]))
  it('counts sentences by line or by full stop', () => expect(['', 'Eins ist da. Zwei auch!\nDrei', '1.\n2.'].map(sentenceCount)).toEqual([0, 3, 0]))
})

describe('links', () => {
  it('asks the helper app exactly for what its manifest answers', () => {
    const manifest = readFileSync('opener/AndroidManifest.xml', 'utf8')
    const of = (name: string) => new RegExp(`${name}="([^"]+)"`).exec(manifest)![1]
    const url = anki('android')!
    expect(url.startsWith(`intent://${of('android:host')}#Intent;scheme=${of('android:scheme')};package=${of(' package')};`)).toBe(true)
    expect(manifest).not.toContain('uses-permission')
  })
  it('uses only the five sources', () => {
    const urls = [1, 2, 3, 4].flatMap((set) => (['lesen', 'hoeren', 'schreiben', 'sprechen'] as const).map((m) => b1Practice(set, m)))
      .concat([1, 2].flatMap((set) => (['lesen', 'hoeren', 'schreiben', 'sprechen'] as const).map((m) => b2Practice(set, m))))
    for (const u of urls) expect(new URL(u).hostname).toMatch(/(^|\.)goethe\.de$/)
    expect(anki('ios')).toBe('anki://')
    expect(anki('android')).toBe('intent://anki#Intent;scheme=heute-opener;package=io.github.kirollossedhom.heute.opener;S.browser_fallback_url=https%3A%2F%2Fplay.google.com%2Fstore%2Fapps%2Fdetails%3Fid%3Dcom.ichi2.anki;end')
    expect(discord('', 'ios')).toBe('https://discord.com/channels/@me')
    expect(discord('', 'android')).toBe('intent://discord.com/channels/@me#Intent;scheme=https;package=com.discord;S.browser_fallback_url=https%3A%2F%2Fplay.google.com%2Fstore%2Fapps%2Fdetails%3Fid%3Dcom.discord;end')
    expect(discord('https://discord.gg/abc', 'android')).toBe('intent://discord.gg/abc#Intent;scheme=https;package=com.discord;S.browser_fallback_url=https%3A%2F%2Fdiscord.gg%2Fabc;end')
    expect(['', 'discord.gg/abc', 'https://discord.com/channels/1/2'].map(discordAddress)).toEqual(['', 'https://discord.gg/abc', 'https://discord.com/channels/1/2'])
    for (const bad of ['discord.gg', 'http://discord.gg/abc', 'https://discord.com.evil.example/x', 'https://evil.example/discord.gg', 'https://discord.gg@evil.example/x', 'javascript:alert(1)']) expect(discordAddress(bad), bad).toBeNull()
    expect(platform('Mozilla/5.0 (Linux; Android 12; M2007J20CG)', 5)).toBe('android')
    expect(platform('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)', 5)).toBe('ios')
  })
})

describe('clips', () => {
  const kinds = (s: State) => s.day!.cards.map((c) => c.task.kind)
  const finish = (s: State) => { while (currentCard(s.day!)) s = complete(s, 80); return s }
  it('asks for the first set on the first evening, and has nothing to listen to before', () => {
    let s = openDay(base(), SUN)
    expect(kinds(s)).toEqual(['anki', 'rest', 'prep', 'main'])
    s = openDay(finish(s), addDays(SUN, 1))
    expect(kinds(s)).toEqual(['anki', 'listen', 'rest', 'shadow', 'speaking'])
    expect(s.day!.cards[1]!.task).toMatchObject({ step: 1, set: 1 })
  })
  it('plays a new set only when the old one is finished, and makes at most one ahead', () => {
    let s = openDay(base({ clips: { ready: 4, playing: 4, step: 3 } }), FRI)
    expect(s.day!.cards.at(-1)!.task).toEqual({ kind: 'prep', set: 5 })
    s = openDay(finish(s), addDays(FRI, 2))
    expect(s.day!.cards[1]!.task).toMatchObject({ kind: 'listen', step: 4, set: 4 })
    expect(kinds(openDay(s, addDays(FRI, 7)))).not.toContain('prep')
  })
  it('takes the old set again if nothing new is ready, and says so', () => {
    const s = openDay(base({ clips: { ready: 4, playing: 4, step: 0 } }), SUN)
    const task = s.day!.cards[1]!.task
    expect(task).toMatchObject({ step: 1, set: 4 })
    expect(about(task, s).text).toContain('last week’s set again')
    const fresh = openDay(base({ clips: { ready: 5, playing: 4, step: 0 } }), SUN)
    expect(about(fresh.day!.cards[1]!.task, fresh).text).not.toContain('again')
  })
  it('never asks for clips when someone else makes them, but still has all five steps', () => {
    let s = openDay(base({ helper: true }), FRI)
    expect(kinds(s)).toEqual(['anki', 'main', 'writing', 'grammar', 'forge'])
    const steps: number[] = []
    for (let i = 2; i < 7; i++) { s = openDay(s, addDays(FRI, i)); steps.push((s.day!.cards[1]!.task as { step: number }).step); expect(kinds(s)).not.toContain('prep'); s = finish(s) }
    expect(steps).toEqual([1, 2, 3, 4, 5])
    expect(refreshDay(openDay(base(), FRI), FRI).day!.cards.at(-1)!.task.kind).toBe('prep')
  })
  it('shadows the clip of the same morning', () => {
    for (const [step, clip] of [[1, 1], [2, 1], [3, 2], [4, 2]]) {
      const s = openDay(base({ turn: 1, clips: { ready: 2, playing: 2, step: step! - 1 } }), SUN)
      expect(s.day!.cards.find((c) => c.task.kind === 'shadow')!.task).toEqual({ kind: 'shadow', clip, set: 2 })
    }
  })
  it('never mentions recording on the ride', () => {
    for (let step = 1; step <= 5; step++) expect(about({ kind: 'listen', step, set: 1, before: 0 }, base()).text).not.toMatch(/record/i)
  })
})

describe('grammar', () => {
  it('counts an item only after the practice', () => {
    let s = openDay(base({ clips: { ready: 1, playing: 0, step: 0 } }), FRI)
    while (currentCard(s.day!)!.task.kind !== 'forge') s = complete(s)
    expect(s.grammar).toBe(0)
    expect(openDay(s, addDays(FRI, 7)).day!.cards.map((c) => c.task)).toContainEqual({ kind: 'grammar', n: 1 })
    expect(complete(s).grammar).toBe(1)
  })
  it('names today’s topic in the practice', () => expect(about({ kind: 'forge', n: 5 }, base()).text).toContain('Passiv'))
})

describe('coming from version 1.1', () => {
  it('keeps everything on a phone that still has the choice between Tandem and HelloTalk', () => {
    const { discord: _d, ...rest } = complete(openDay(base({ main: 7, clips: { ready: 2, playing: 1, step: 3 } }), SUN))
    const s = parseState(JSON.stringify({ ...rest, partner: 'hellotalk' }))!
    expect(s).toEqual({ ...rest, discord: '' })
  })
})

describe('coming from version 1.0', () => {
  const old = (cards: unknown[], done: number, extra = {}) => {
    const { clips: _c, helper: _h, ankiforge: _l, ...rest } = base({ main: 12, speaking: 5, grammar: 2, turn: 3, texts: { 'writing-1': 'Hallo' } })
    return JSON.stringify({ ...rest, version: 1, answers: { 3: ['weil'] }, day: { date: SUN, cards, done, hard: false }, ...extra })
  }
  const A = [['Morning ride', { kind: 'anki' }], ['Morning ride', { kind: 'dw' }], ['Evening ride', { kind: 'rest' }], ['21:00', { kind: 'main', n: 13 }, true], ['Before bed', { kind: 'download' }]].map(([slot, task, turns]) => ({ slot, task, ...(turns ? { turns } : {}) }))
  it('keeps all progress and the place in the day', () => {
    const s = parseState(old(A, 2))!
    expect(s).toMatchObject({ version: 2, main: 12, speaking: 5, grammar: 2, turn: 3, texts: { 'writing-1': 'Hallo' }, clips: { ready: 0 } })
    expect(s).not.toHaveProperty('answers')
    expect(currentCard(s.day!)!.task.kind).toBe('rest')
    const end = complete(complete(s))
    expect(currentCard(end.day!)).toBeNull()
    expect(end).toMatchObject({ main: 13, turn: 4 })
    expect(estimateFinish(s, SUN)).toBeTruthy()
  })
  it('splits an open grammar item and leaves a finished day finished', () => {
    const study = [['Today', { kind: 'anki' }], ['Sitting 2', { kind: 'grammar', n: 3 }]].map(([slot, task]) => ({ slot, task }))
    expect(parseState(old(study, 1))!.day!.cards.map((c) => c.task.kind)).toEqual(['anki', 'grammar', 'forge'])
    expect(currentCard(parseState(old(study, 2))!.day!)).toBeNull()
    expect(parseState(old(A, 5, { log: { [SUN]: 'done' } }))!.log[SUN]).toBe('done')
  })
})

describe('addresses', () => {
  it('takes web addresses only', () => {
    expect(['', ' https://a.example/x ', 'a.example', 'localhost:8766', 'http://localhost:8766'].map(webAddress)).toEqual(['', 'https://a.example/x', 'https://a.example/', 'https://localhost:8766/', 'http://localhost:8766/'])
    expect(['javascript:alert(1)', 'data:text/html,x', 'file:///c:/x', 'intent://x', 'ha ha'].map(webAddress)).toEqual([null, null, null, null, null])
  })
})
