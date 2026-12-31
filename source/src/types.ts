export type Module = 'lesen' | 'hoeren' | 'schreiben' | 'sprechen'
export const MODULES: readonly Module[] = ['lesen', 'hoeren', 'schreiben', 'sprechen']
export const MODULE_NAME: Record<Module, string> = {
  lesen: 'Lesen',
  hoeren: 'Hören',
  schreiben: 'Schreiben',
  sprechen: 'Sprechen',
}

/** One card on the Today screen. A day's cards are fixed when the day starts. */
export type Task =
  | { kind: 'anki' | 'rest' }
  /** Morning listening, step 1 to 5 of a set of two clips. `before` is the set of the last round. */
  | { kind: 'listen'; step: number; set: number | null; before: number | null }
  | { kind: 'shadow'; clip: 1 | 2; set: number | null }
  /** Making the next set of clips. */
  | { kind: 'prep'; set: number }
  /** MAIN list. `module` and `set` are filled for exam practice (items 1-8 and 49-64). */
  | { kind: 'main'; n: number; module?: Module; set?: number }
  /** Extra B1 practice in the 14 days before the exam. It never moves the MAIN list. */
  | { kind: 'b1'; n: number; module: Module; set: number }
  /** `grammar` is the lesson, `forge` the practice that follows. Only the practice finishes the item. */
  | { kind: 'speaking' | 'writing' | 'grammar' | 'forge'; n: number }
  | { kind: 'mock'; n: number; module: Module }

export type Slot = 'Morning ride' | 'Evening ride' | '21:00' | 'Weekly prep' | 'Sitting 1' | 'Sitting 2' | 'Today' | 'Practice test'

export interface Card {
  slot: Slot
  task: Task
  /** The evening item of a workday. Finishing it moves the A, B, A, B, A order on. */
  turns?: true
}

export interface Day {
  date: string
  cards: Card[]
  done: number
  hard: boolean
}

export interface Setup {
  /** Weekdays off, 0 = Sunday. */
  off: number[]
  study: number
  b1: string | null
}

export type Scores = Partial<Record<Module, number>>
export interface Mock {
  scores: Scores
  date: string
}

export interface Timer {
  /** Identifies the card, so a timer never leaks into another one. */
  card: string
  /** Milliseconds counted before the last start. */
  banked: number
  startedAt: number | null
}

/** Sets of clips are counted, so the app always names the right one. */
export interface Clips {
  /** The newest set that is ready. 0 = none yet. */
  ready: number
  /** The set of the round that is running. */
  playing: number
  /** Finished listening steps of this round, 0 to 4. */
  step: number
}

export interface State {
  version: 2
  setup: Setup | null
  /** The server or channel for speaking. Empty = just open Discord. */
  discord: string
  /** How many items of each list are finished. */
  main: number
  speaking: number
  writing: number
  grammar: number
  b1Extra: number
  /** Place in the A, B, A, B, A order. */
  turn: number
  mocks: Mock[]
  day: Day | null
  log: Record<string, 'done' | 'hard'>
  timer: Timer | null
  clips: Clips
  /** Someone else prepares the clips, so the app neither asks for them nor counts them. */
  helper: boolean
  /** The address of AnkiForge, if it can be opened by link. */
  ankiforge: string
  /** Drafts of writing tasks, by card. */
  texts: Record<string, string>
}
