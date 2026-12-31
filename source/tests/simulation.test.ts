import { expect, it, describe } from 'vitest'
import { addDays, daysBetween, weekday } from '../src/dates'
import { complete, currentCard, emptyState, estimateFinish, openDay, passed, setHard, latestMock, TOTAL } from '../src/engine'
import { describe as about } from '../src/describe'
import { parseState } from '../src/store'
import type { Setup, State, Task } from '../src/types'

/** Friday study day, Saturday free, starting on a Sunday. */
const START = '2027-01-03'
const SETUP: Setup = { off: [5, 6], study: 5, b1: null }

interface Life {
  setup?: Setup
  days: number
  miss?: (date: string, i: number) => boolean
  hard?: (date: string, i: number) => boolean
  /** Stops after this many cards on a given day. */
  half?: (date: string, i: number) => number | undefined
  score?: (n: number, module: string) => number
  helper?: boolean
}
interface Seen { date: string; i: number; tasks: Task[]; minutes: number; status: 'done' | 'hard' | 'missed' | 'half' }

/** Lives through the days one by one. The app is "restarted" from its saved text every morning. */
function live({ setup = SETUP, days, miss, hard, half, score, helper = false }: Life) {
  let s: State = { ...emptyState(), setup, helper }
  const seen: Seen[] = []
  for (let i = 0; i < days; i++) {
    const date = addDays(START, i)
    if (miss?.(date, i)) { seen.push({ date, i, tasks: [], minutes: 0, status: 'missed' }); continue }
    s = parseState(JSON.stringify(s))!
    expect(s).not.toBeNull()
    s = openDay(s, date)
    if (hard?.(date, i)) s = setHard(s, true)
    const stop = half?.(date, i)
    const tasks: Task[] = []
    let minutes = 0
    for (let card = currentCard(s.day!); card && tasks.length !== stop; card = currentCard(s.day!)) {
      tasks.push(card.task)
      minutes += about(card.task, s).minutes
      s = complete(s, card.task.kind === 'mock' ? (score?.(card.task.n, card.task.module) ?? 80) : undefined)
    }
    const status = s.log[date] ?? 'half'
    seen.push({ date, i, tasks, minutes, status })
  }
  return { s, seen }
}
const items = (seen: Seen[], kind: string) => seen.flatMap((d) => d.tasks.filter((t) => t.kind === kind).map((t) => ({ ...t, date: d.date, i: d.i }) as Task & { n: number; date: string; i: number; module?: string }))
const finishedOn = (seen: Seen[], kind: string, n: number) => items(seen, kind).find((t) => t.n === n)?.i
const inARow = (seen: Seen[], kind: string) => { const ns = items(seen, kind).map((t) => t.n); expect(ns, kind).toEqual(ns.map((_, k) => k + 1)) }

describe('a perfect run', () => {
  const { s, seen } = live({ days: 24 * 7 })

  it('has the days the plan describes', () => {
    const kinds = (i: number) => seen[i]!.tasks.map((t) => t.kind)
    const A = ['anki', 'listen', 'rest', 'main']
    const B = ['anki', 'listen', 'rest', 'shadow', 'speaking']
    // The very first evening makes the first clips.
    expect([0, 1, 2, 3, 4].map(kinds)).toEqual([['anki', 'rest', 'prep', 'main'], B, A, B, A])
    expect(kinds(5)).toEqual(['anki', 'main', 'writing', 'grammar', 'forge', 'prep'])
    expect(kinds(6)).toEqual(['anki'])
    expect([7, 8, 9, 10, 11].map(kinds)).toEqual([A, B, A, B, A])
    expect(seen[14]!.minutes).toBe(105)
    expect(seen[15]!.minutes).toBe(105)
    expect(seen[26]!.tasks.map((t) => t.kind)).toEqual(['anki', 'main', 'writing', 'grammar', 'forge', 'prep'])
    expect(seen[26]!.minutes).toBe(195)
    const full = seen.filter((d) => d.tasks.at(-1)?.kind === 'prep' && weekday(d.date) === 5 && d.i < 100)
    expect(full.length).toBeGreaterThan(8)
    for (const d of full) if (!d.tasks.some((t) => 'module' in t && t.module)) expect(d.minutes).toBe(195)
  })
  it('goes through every list in order, once', () => { for (const k of ['main', 'speaking', 'writing', 'grammar', 'forge']) inARow(seen, k); expect([s.main, s.speaking, s.writing, s.grammar]).toEqual([64, 32, 16, 16]) })
  it('puts each test on the first study day after items 8, 24, 40 and 56, alone with Anki', () => {
    for (const [k, after] of [8, 24, 40, 56].entries()) {
      const day = seen.filter((d) => d.tasks.some((t) => t.kind === 'mock' && t.n === k + 1))
      expect(day).toHaveLength(1)
      expect(day[0]!.tasks.map((t) => t.kind)).toEqual(['anki', 'mock', 'mock', 'mock', 'mock'])
      expect(weekday(day[0]!.date)).toBe(5)
      const done = finishedOn(seen, 'main', after)!
      expect(day[0]!.i - done).toBeGreaterThan(0)
      expect(day[0]!.i - done).toBeLessThanOrEqual(7)
    }
  })
  it('reaches item 64 in week 17', () => {
    const end = finishedOn(seen, 'main', 64)!
    console.log(`perfect run: MAIN done on day ${end + 1} (week ${(end + 1) / 7}), speaking day ${finishedOn(seen, 'speaking', 32)! + 1}, writing ${finishedOn(seen, 'writing', 16)! + 1}, grammar ${finishedOn(seen, 'grammar', 16)! + 1}`)
    expect(Math.ceil((end + 1) / 7)).toBe(17)
    expect(estimateFinish({ ...emptyState(), setup: SETUP }, START)).toBe(addDays(START, end))
  })
  it('has nothing left to nag about at the end', () => { expect(seen.at(-1)!.status).toBe('done'); expect(passed(latestMock(s)!)).toBe(true) })
})

describe('a real life run with missed days, hard days, a B1 date and weak tests', () => {
  const b1 = addDays(START, 45)
  const setup = { ...SETUP, b1 }
  // Weekdays 2, 9-11 (three in a row), 26, 47 (a study day), 61, 80 are missed. 17 and 52 are hard. On day 30 he stops after Anki.
  const missed = [2, 9, 10, 11, 26, 47, 61, 80]
  const { s, seen } = live({
    setup, days: 25 * 7,
    miss: (_, i) => missed.includes(i),
    hard: (_, i) => i === 17 || i === 52,
    half: (_, i) => (i === 30 ? 1 : undefined),
    score: (n, m) => (n < 4 ? (m === 'hoeren' ? 50 + n : 70) : 78),
  })
  it('never skips, repeats or reorders an item', () => { for (const k of ['main', 'speaking', 'writing', 'grammar', 'forge', 'b1']) inARow(seen, k); expect(s.main).toBe(TOTAL.main) })
  it('shows the same evening item after a missed day', () => {
    const before = seen[1]!.tasks.map((t) => t.kind)
    expect(before).toContain('speaking')
    expect(seen[3]!.tasks.find((t) => t.kind === 'main')).toMatchObject({ n: 2 })
  })
  it('turns a hard day into Anki only and counts it as completed', () => {
    for (const i of [17, 52]) { expect(seen[i]!.tasks).toEqual([{ kind: 'anki' }]); expect(seen[i]!.status).toBe('hard') }
  })
  it('shows only B1 practice in the 14 days before the exam, then goes on where it stopped', () => {
    const inside = seen.filter((d) => { const left = daysBetween(d.date, b1); return left >= 1 && left <= 14 })
    expect(inside).toHaveLength(14)
    expect(inside.flatMap((d) => d.tasks).filter((t) => t.kind === 'main' && t.n > 8)).toEqual([])
    expect(inside.flatMap((d) => d.tasks).filter((t) => t.kind === 'mock')).toEqual([])
    const extra = items(inside, 'b1')
    expect(extra.length).toBeGreaterThan(5)
    expect(items(seen, 'b1')).toHaveLength(extra.length)
    const last = items(seen.filter((d) => d.date < inside[0]!.date), 'main').at(-1)!.n
    expect(items(seen.filter((d) => d.date > b1), 'main')[0]!.n).toBe(last + 1)
    expect(seen.find((d) => d.date === b1)!.tasks).toEqual([{ kind: 'anki' }])
  })
  it('gives the weakest module extra turns in items 49-64 until a test is passed', () => {
    const exam = items(seen, 'main').filter((t) => t.n >= 49)
    const modules = exam.map((t) => t.module)
    const test4 = items(seen, 'mock').find((t) => t.n === 4)!.i
    expect(modules.slice(0, 8).filter((m) => m === 'hoeren')).toHaveLength(4)
    expect(new Set(modules.slice(0, 8)).size).toBe(4)
    // After test 4 is passed, the plain order is back: Lesen, Hören, Schreiben, Sprechen.
    const plain = ['lesen', 'hoeren', 'schreiben', 'sprechen']
    const after = exam.filter((t) => t.i > test4)
    expect(after.length).toBeGreaterThan(3)
    for (const t of after) expect(t.module).toBe(plain[(t.n - 49) % 4])
  })
  it('still finishes', () => { console.log(`real life run: MAIN done in week ${Math.ceil((finishedOn(seen, 'main', 64)! + 1) / 7)} (${missed.length} missed, 2 hard, B1 on day 46)`) })
})

type Listen = Extract<Task, { kind: 'listen' }>
const listens = (seen: Seen[]) => seen.flatMap((d) => d.tasks.filter((t): t is Listen => t.kind === 'listen').map((t) => ({ ...t, i: d.i })))
/** The five steps always come in order, and a set never changes in the middle of a round. */
const checkRounds = (seen: Seen[]) => {
  const all = listens(seen)
  all.forEach((t, k) => {
    expect(t.step).toBe((k % 5) + 1)
    if (t.step > 1) expect(t.set).toBe(all[k - 1]!.set)
    else if (k) expect(t.set! - all[k - 1]!.set!).toBeOneOf([0, 1])
  })
  const rounds = all.filter((t) => t.step === 1)
  return { rounds: rounds.length, repeats: rounds.filter((t) => t.set === t.before).length, all }
}

describe('clips over the whole plan', () => {
  it('has a new set for every round, except when a practice test takes the study day', () => {
    const { seen, s } = live({ days: 17 * 7 })
    const { rounds, repeats } = checkRounds(seen)
    const preps = seen.filter((d) => d.tasks.some((t) => t.kind === 'prep')).length
    console.log(`clips, perfect run: ${rounds} rounds, ${s.clips.ready} sets made on ${preps} days, ${repeats} repeats`)
    expect(repeats).toBeGreaterThan(0)
    expect(repeats).toBeLessThanOrEqual(4)
    for (const d of seen.filter((x) => x.tasks.some((t) => t.kind === 'mock'))) expect(d.tasks.some((t) => t.kind === 'prep')).toBe(false)
  })
  it('stays in order through missed days, hard days, a B1 date and one to four days off', () => {
    const rows: string[] = []
    for (const off of [[5], [5, 6], [5, 6, 0], [5, 6, 0, 1]]) {
      const { seen, s } = live({ setup: { off, study: 5, b1: addDays(START, 45) }, days: 17 * 7, miss: (_, i) => i % 11 === 3, hard: (_, i) => i % 23 === 9 })
      const { rounds, repeats } = checkRounds(seen)
      rows.push(`${off.length} days off: ${rounds} rounds, ${s.clips.ready} sets, ${repeats} repeats`)
      expect(s.clips.ready - s.clips.playing).toBeLessThanOrEqual(1)
      expect(rounds).toBeGreaterThan(5)
    }
    console.log(rows.join('\n'))
  })
  it('works without any prep when someone else makes the clips', () => {
    const { seen } = live({ days: 17 * 7, helper: true, miss: (_, i) => i % 9 === 4 })
    expect(seen.flatMap((d) => d.tasks).filter((t) => t.kind === 'prep')).toEqual([])
    listens(seen).forEach((t, k) => expect(t.step).toBe((k % 5) + 1))
    expect(seen[0]!.tasks.map((t) => t.kind)).toEqual(['anki', 'listen', 'rest', 'main'])
  })
})

describe('other weeks', () => {
  it('finishes with any choice of days off', () => {
    const rows: string[] = []
    for (const off of [[5], [5, 6], [5, 6, 0], [5, 6, 0, 1]]) {
      const setup: Setup = { off, study: 5, b1: null }
      const plain = estimateFinish({ ...emptyState(), setup }, START)!
      const withB1 = estimateFinish({ ...emptyState(), setup: { ...setup, b1: addDays(START, 45) } }, START)!
      rows.push(`${off.length} days off: ${((daysBetween(START, plain) + 1) / 7).toFixed(1)} weeks, with a B1 exam ${((daysBetween(START, withB1) + 1) / 7).toFixed(1)}`)
      const { s, seen } = live({ setup, days: daysBetween(START, plain) + 1 })
      expect(s.main).toBe(64)
      inARow(seen, 'main')
    }
    console.log(rows.join('\n'))
    expect(rows).toHaveLength(4)
  })
  it('skips leftover B1 practice once the exam is over', () => {
    const b1 = addDays(START, 5)
    const { seen } = live({ setup: { ...SETUP, b1 }, days: 21 })
    expect(items(seen.filter((d) => d.date > b1), 'main')[0]!.n).toBe(9)
  })
})
