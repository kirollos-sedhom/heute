import { addDays, daysBetween, weekday } from './dates'
import { MODULES } from './types'
import type { Card, Day, Mock, Module, Scores, Setup, Slot, State, Task } from './types'

export const TOTAL = { main: 64, speaking: 32, writing: 16, grammar: 16 } as const
export const MOCK_AFTER = [8, 24, 40, 56] as const
export const PASS = 75
const B1_ITEMS = 8
const WINDOW = 14
const TURNS = ['A', 'B', 'A', 'B', 'A'] as const

export const emptyState = (): State => ({
  version: 2,
  setup: null,
  partner: 'tandem',
  main: 0,
  speaking: 0,
  writing: 0,
  grammar: 0,
  b1Extra: 0,
  turn: 0,
  mocks: [],
  day: null,
  log: {},
  timer: null,
  texts: {},
  clips: { ready: 0, playing: 0, step: 0 },
  helper: false,
  ankiforge: '',
})

/* ---------- B1 exam ---------- */

/** The 14 days before the B1 exam. The exam day itself is not part of it. */
export function inB1Window(setup: Setup, date: string): boolean {
  if (!setup.b1) return false
  const left = daysBetween(date, setup.b1)
  return left >= 1 && left <= WINDOW
}

/** B1 practice left over after the B1 exam has no use any more, so the list goes on at item 9. */
function mainDone(s: State, date: string): number {
  const over = s.setup?.b1 != null && daysBetween(s.setup.b1, date) >= 0
  return over ? Math.max(s.main, B1_ITEMS) : s.main
}

/* ---------- mock tests ---------- */

export const mockComplete = (m: Mock) => MODULES.every((x) => m.scores[x] !== undefined)
export const latestMock = (s: State) => s.mocks.filter(mockComplete).at(-1)
export const passed = (m: Mock) => MODULES.every((x) => m.scores[x]! >= PASS)
export const weakest = (m: Mock): Module =>
  MODULES.reduce((low, x) => (m.scores[x]! < m.scores[low]! ? x : low))

function openMock(s: State, date: string): { n: number; scores: Scores } | null {
  const finished = s.mocks.filter(mockComplete).length
  const due = MOCK_AFTER.filter((n) => mainDone(s, date) >= n).length
  if (finished >= due) return null
  return { n: finished + 1, scores: s.mocks[finished]?.scores ?? {} }
}

/** Items 49-64. After a failed test every second one trains the weakest module. */
export function examModule(s: State, n: number): Module {
  const i = n - 49
  const last = latestMock(s)
  if (!last || passed(last)) return MODULES[i % 4]!
  const weak = weakest(last)
  if (i % 2 === 0) return weak
  return MODULES.filter((m) => m !== weak)[((i - 1) / 2) % 3]!
}

/* ---------- building a day ---------- */

function mainTask(s: State, date: string): Task | null {
  const n = mainDone(s, date) + 1
  if (n <= B1_ITEMS) return { kind: 'main', n, module: MODULES[(n - 1) % 4]!, set: n <= 4 ? 1 : 2 }
  if (inB1Window(s.setup!, date)) {
    const i = s.b1Extra
    return { kind: 'b1', n: i + 1, module: MODULES[i % 4]!, set: 3 + (Math.floor(i / 4) % 2) }
  }
  if (n > TOTAL.main) return null
  // Set 2 stays unused until test 4 is over, so that test 4 repeats as little as possible.
  if (n >= 49) return { kind: 'main', n, module: examModule(s, n), set: n <= 56 ? 1 : 2 }
  return { kind: 'main', n }
}

type List = 'main' | 'speaking' | 'writing' | 'grammar'
const next = (s: State, date: string, list: List): Task | null =>
  list === 'main' ? mainTask(s, date) : s[list] < TOTAL[list] ? { kind: list, n: s[list] + 1 } : null

/** When a list is finished, its evening goes to the next list that still has items. */
function evening(s: State, date: string, first: List): Task | null {
  for (const list of [first, 'main', 'writing', 'grammar', 'speaking'] as const) {
    const task = next(s, date, list)
    if (task) return task
  }
  return null
}

/* ---------- clips ---------- */

const LISTENING_STEPS = 5
/** Is a finished set still unused? Then there is no need to make another one. */
const setWaiting = (s: State) => s.clips.ready > s.clips.playing

function listenTask(s: State): Extract<Task, { kind: 'listen' }> | null {
  const { ready, playing, step } = s.clips
  // A new round takes the newest set. If nothing new is ready, that is the old one again.
  if (s.helper) return { kind: 'listen', step: step + 1, set: null, before: null }
  if (ready === 0) return null
  return { kind: 'listen', step: step + 1, set: step === 0 || playing === 0 ? ready : playing, before: playing }
}

/** A grammar item is a lesson and the practice on the same topic. */
const asCards = (slot: Slot, task: Task, turns?: true): Card[] => {
  const cards: Card[] = task.kind === 'grammar' ? [{ slot, task }, { slot, task: { kind: 'forge', n: task.n } }] : [{ slot, task }]
  if (turns) cards[cards.length - 1]!.turns = true
  return cards
}

function cardsFor(s: State, date: string): Card[] {
  const { off, study, b1 } = s.setup!
  const day = weekday(date)
  const anki: Card = { slot: 'Today', task: { kind: 'anki' } }

  if (date === b1) return [anki]
  if (off.includes(day)) {
    if (day !== study) return [anki]
    const mock = inB1Window(s.setup!, date) ? null : openMock(s, date)
    if (mock) {
      const open = MODULES.filter((m) => mock.scores[m] === undefined)
      return [anki, ...open.map((module): Card => ({ slot: 'Practice test', task: { kind: 'mock', n: mock.n, module } }))]
    }
    const cards: Card[] = [anki]
    for (const [slot, list] of [['Sitting 1', 'main'], ['Sitting 2', 'writing'], ['Sitting 2', 'grammar']] as const) {
      const task = next(s, date, list)
      if (task) cards.push(...asCards(slot, task))
    }
    if (!s.helper && !setWaiting(s)) cards.push({ slot: 'Weekly prep', task: { kind: 'prep', set: s.clips.ready + 1 } })
    return cards
  }

  const speaking = TURNS[s.turn] === 'B'
  const item = evening(s, date, speaking ? 'speaking' : 'main')
  const listen = listenTask(s)
  const cards: Card[] = [{ slot: 'Morning ride', task: { kind: 'anki' } }]
  if (listen) cards.push({ slot: 'Morning ride', task: listen })
  cards.push({ slot: 'Evening ride', task: { kind: 'rest' } })
  // Only at the very beginning: without a first set there is nothing to listen to.
  if (!listen) cards.push({ slot: '21:00', task: { kind: 'prep', set: 1 } })
  if (speaking) cards.push({ slot: '21:00', task: { kind: 'shadow', clip: listen && listen.step > 2 ? 2 : 1, set: s.helper ? null : (listen?.set ?? 1) } })
  if (item) cards.push(...asCards('21:00', item, true))
  return cards
}

/** Starts a new day, or keeps the one that is running. Unfinished days simply disappear. */
export function openDay(s: State, date: string): State {
  if (!s.setup || s.day?.date === date) return s
  return { ...s, day: { date, cards: cardsFor(s, date), done: 0, hard: false }, timer: null }
}

/* ---------- moving through a day ---------- */

/** On a hard day only Anki is left. It is always the first card. */
export const visibleCards = (d: Day) => (d.hard ? d.cards.slice(0, 1) : d.cards)
export const currentCard = (d: Day): Card | null => visibleCards(d)[d.done] ?? null

function settle(s: State): State {
  const day = s.day!
  const log = { ...s.log }
  if (currentCard(day)) delete log[day.date]
  else log[day.date] = day.hard ? 'hard' : 'done'
  return { ...s, log }
}

export function complete(s: State, score?: number): State {
  const day = s.day
  const card = day && currentCard(day)
  if (!day || !card) return s
  const out: State = { ...s, timer: null, day: { ...day, done: day.done + 1 } }
  const t = card.task
  if (t.kind === 'main' || t.kind === 'speaking' || t.kind === 'writing') out[t.kind] = t.n
  if (t.kind === 'forge') out.grammar = t.n
  if (t.kind === 'b1') out.b1Extra = t.n
  if (t.kind === 'prep') out.clips = { ...s.clips, ready: t.set }
  if (t.kind === 'listen') out.clips = { ...s.clips, step: t.step % LISTENING_STEPS, playing: t.set ?? s.clips.playing }
  if (t.kind === 'mock') {
    if (score === undefined) return s
    const mocks = [...s.mocks]
    mocks[t.n - 1] = { date: day.date, scores: { ...mocks[t.n - 1]?.scores, [t.module]: score } }
    out.mocks = mocks
  }
  if (card.turns) out.turn = (s.turn + 1) % TURNS.length
  return settle(out)
}

/** Takes back the last Done of today, for a slip of the thumb. */
export function undo(s: State): State {
  const day = s.day
  if (!day || day.done === 0) return s
  const card = day.cards[day.done - 1]!
  const out: State = { ...s, timer: null, day: { ...day, done: day.done - 1 } }
  const t = card.task
  if (t.kind === 'main' || t.kind === 'speaking' || t.kind === 'writing') out[t.kind] = t.n - 1
  if (t.kind === 'forge') out.grammar = t.n - 1
  if (t.kind === 'b1') out.b1Extra = t.n - 1
  if (t.kind === 'prep') out.clips = { ...s.clips, ready: t.set - 1 }
  if (t.kind === 'listen') out.clips = { ...s.clips, step: t.step - 1, playing: t.before ?? s.clips.playing }
  if (t.kind === 'mock') {
    const { [t.module]: _, ...scores } = s.mocks[t.n - 1]!.scores
    out.mocks = Object.keys(scores).length
      ? s.mocks.map((m, i) => (i === t.n - 1 ? { ...m, scores } : m))
      : s.mocks.slice(0, t.n - 1)
  }
  if (card.turns) out.turn = (s.turn + TURNS.length - 1) % TURNS.length
  return settle(out)
}

export function setHard(s: State, hard: boolean): State {
  if (!s.day) return s
  return settle({ ...s, timer: null, day: { ...s.day, hard } })
}

/** After a change in Settings. Today's cards change only if nothing is done yet. */
export function refreshDay(s: State, date: string): State {
  return s.day && s.day.done > 0 ? s : openDay({ ...s, day: null }, date)
}
export const changeSetup = (s: State, setup: Setup, date: string) => refreshDay({ ...s, setup }, date)

/* ---------- estimate ---------- */

/** The day MAIN item 64 gets done if no day is missed from now on. */
export function estimateFinish(start: State, date: string): string | null {
  if (!start.setup) return null
  if (start.main >= TOTAL.main) return null
  let s = openDay(start, date)
  for (let i = 0; i < 1500; i++) {
    const today = addDays(date, i)
    s = openDay(s, today)
    // A hard day today leaves its items for later, as it does in real use.
    while (currentCard(s.day!)) s = complete(s, PASS)
    if (s.main >= TOTAL.main) return today
  }
  return null
}

/** Turns today's cards of version 1 into cards of this version, and keeps what is already done. */
export function upgradeDay(day: { date: string; done: number; hard: boolean; cards: { slot: string; task: { kind: string }; turns?: true }[] }): Day {
  const cards: Card[] = []
  let done = 0
  day.cards.forEach((old, i) => {
    const gone = old.task.kind === 'dw' || old.task.kind === 'shadow' || old.task.kind === 'download'
    const now = gone ? [] : asCards(old.slot as Slot, old.task as Task, old.turns)
    cards.push(...now)
    if (i < day.done) done += now.length
  })
  return { date: day.date, cards, done, hard: day.hard }
}

export const cardId = (c: Card): string => {
  const t = c.task
  if (t.kind === 'listen') return `listen-${t.set ?? 'x'}-${t.step}`
  return 'n' in t ? `${t.kind}-${t.n}${'module' in t && t.module ? `-${t.module}` : ''}` : t.kind
}
