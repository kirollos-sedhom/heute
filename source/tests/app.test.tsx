// @vitest-environment jsdom
import { mkdirSync, writeFileSync } from 'node:fs'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../src/App'
import { GRAMMAR } from '../src/content/grammar'
import { complete, currentCard, emptyState, openDay } from '../src/engine'
import { CORRECTION } from '../src/text'
import type { State } from '../src/types'

/** Saves a screen, so that its layout can be checked at 360 px outside this test. */
const OUT = process.env.SCREENS
const shot = (name: string) => {
  if (!OUT) return
  mkdirSync(OUT, { recursive: true })
  writeFileSync(`${OUT}/${name}.html`, document.body.innerHTML)
}

const SUN = new Date(2027, 0, 3, 7, 0)
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const title = () => screen.getByRole('heading', { level: 1 }).textContent
const saved = () => JSON.parse(localStorage.getItem('heute')!) as State
const put = (s: Partial<State>) => localStorage.setItem('heute', JSON.stringify({ ...emptyState(), setup: { off: [5, 6], study: 5, b1: null }, ...s }))
const restart = () => { cleanup(); render(<App />) }
const at = (y: number, m: number, d: number, h = 7, min = 0) => vi.setSystemTime(new Date(y, m, d, h, min))
const wake = () => act(() => void document.dispatchEvent(new Event('visibilitychange')))
/** Jumps to the first card of a kind on a day. */
const goTo = (kind: string, date: string, s: Partial<State> = {}) => {
  vi.setSystemTime(new Date(`${date}T07:00:00`))
  let state = openDay({ ...emptyState(), setup: { off: [5, 6], study: 5, b1: null }, ...s }, date)
  while (currentCard(state.day!)!.task.kind !== kind) state = complete(state, 70)
  localStorage.setItem('heute', JSON.stringify(state))
}
const READY = { clips: { ready: 3, playing: 2, step: 0 } }

beforeEach(() => {
  localStorage.clear()
  location.hash = ''
  vi.useFakeTimers()
  vi.setSystemTime(SUN)
})
afterEach(() => { cleanup(); vi.useRealTimers() })

describe('first run', () => {
  it('asks three questions and starts with Anki', () => {
    render(<App />)
    expect(title()).toBe('Which days are you off?')
    expect((screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement).disabled).toBe(true)
    click('Friday'); click('Saturday'); shot('01-days'); click('Next')
    expect(screen.queryByRole('button', { name: 'Monday' })).toBeNull()
    click('Friday'); shot('02-study'); click('Next')
    fireEvent.change(screen.getByLabelText('B1 exam date'), { target: { value: '2027-02-17' } }); shot('03-b1'); click('Next')
    expect(screen.getByText(/one alarm on your phone for 21:00/)).toBeTruthy(); shot('04-alarm')
    click('Start')
    expect(title()).toBe('Anki')
    expect(saved().setup).toEqual({ off: [5, 6], study: 5, b1: '2027-02-17' })
    shot('05-anki')
  })
  it('skips the study day question with one day off, and the date can be skipped', () => {
    render(<App />)
    click('Friday'); click('Next')
    expect(title()).toBe('When is your B1 exam?')
    click('Skip'); click('Start')
    expect(saved().setup).toEqual({ off: [5], study: 5, b1: null })
  })
})

describe('a workday', () => {
  it('shows one task at a time and ends the day', () => {
    put(READY); render(<App />)
    const seen: (string | null)[] = []
    for (let i = 0; i < 4; i++) { seen.push(title()); expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1); shot(`06-workday-a-${i}`); click('Done') }
    expect(seen).toEqual(['Anki', 'Clip 1: listen', 'Rest.', 'B1 exam practice: Lesen'])
    expect(title()).toBe('Done for today.')
    expect(screen.getByText('Close the app.')).toBeTruthy()
    shot('07-done')
    expect(saved().main).toBe(1)
    click('Undo last step')
    expect(title()).toBe('B1 exam practice: Lesen')
  })
  it('opens the exact page', () => {
    goTo('main', '2027-01-03', { main: 11 }); render(<App />)
    expect(title()).toBe('Lesson 2, second half')
    expect(screen.getByRole('link', { name: 'Open the course' }).getAttribute('href')).toBe('https://b2-beruf.vhs-lernportal.de')
    shot('08-lesson')
  })
  it('keeps yesterday’s item and says nothing about missed days', () => {
    goTo('main', '2027-01-03', { main: 11, ...READY }); render(<App />)
    at(2027, 0, 5); wake()
    expect(title()).toBe('Anki')
    for (let i = 0; i < 3; i++) click('Done')
    expect(title()).toBe('Lesson 2, second half')
    expect(document.body.textContent).not.toMatch(/overdue|missed|streak|late|behind/i)
  })
  it('starts the new day at 04:00 even if the app stays open', () => {
    put({}); at(2027, 0, 4, 3, 58); render(<App />)
    click('Done')
    expect(saved().day!.date).toBe('2027-01-03')
    act(() => void vi.advanceTimersByTime(3 * 60_000))
    expect(saved().day!.date).toBe('2027-01-04')
    expect(title()).toBe('Anki')
  })
})

describe('timer', () => {
  it('keeps counting while the phone sleeps and after a restart', () => {
    put(READY); render(<App />)
    expect(screen.getByRole('timer').textContent).toBe('20:00')
    click('Start')
    act(() => void vi.advanceTimersByTime(65_000))
    expect(screen.getByRole('timer').textContent).toBe('18:55')
    cleanup(); vi.setSystemTime(Date.now() + 5 * 60_000); render(<App />)
    expect(screen.getByRole('timer').textContent).toBe('13:55')
    click('Pause')
    act(() => void vi.advanceTimersByTime(60_000))
    expect(screen.getByRole('timer').textContent).toBe('13:55')
    click('Continue')
    act(() => void vi.advanceTimersByTime(15 * 60_000))
    expect(screen.getByRole('timer').textContent).toBe('+1:05')
    click('Done')
    expect(screen.getByRole('timer').textContent).toBe('25:00')
  })
  it('does nothing in the background', () => {
    put({}); render(<App />)
    click('Start')
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    wake()
    // Only the one alarm for 04:00 is left.
    expect(vi.getTimerCount()).toBe(1)
    hidden.mockReturnValue(false)
  })
})

describe('hard day', () => {
  it('leaves only Anki, counts as completed and blames nobody', () => {
    put(READY); render(<App />)
    click('Hard day'); shot('09-hard')
    expect(title()).toBe('Anki')
    click('Done')
    expect(title()).toBe('Done for today.')
    expect(saved().log['2027-01-03']).toBe('hard')
    click('Undo hard day')
    expect(title()).toBe('Clip 1: listen')
  })
  it('is on every task screen', () => {
    goTo('grammar', '2027-01-08'); render(<App />)
    expect(screen.getByRole('button', { name: 'Hard day' })).toBeTruthy()
  })
})

describe('speaking, writing, grammar', () => {
  it('shows topic, four questions and six phrases', () => {
    goTo('speaking', '2027-01-04', { turn: 1 }); render(<App />)
    expect(title()).toBe('Soll Fleisch teurer werden?')
    const lists = screen.getAllByRole('list')
    expect(within(lists[0]!).getAllByRole('listitem')).toHaveLength(4)
    expect(within(lists[1]!).getAllByRole('listitem')).toHaveLength(6)
    shot('10-speaking')
    expect(screen.getByRole('link', { name: 'Open Discord' }).getAttribute('href')).toBe('https://discord.com/channels/@me')
  })
  it('opens the Discord channel from Settings', () => {
    put({}); location.hash = '#settings'; render(<App />)
    const field = screen.getByLabelText(/Channel link/)
    fireEvent.change(field, { target: { value: 'https://example.org/x' } })
    expect(screen.getByText('This is not a Discord link yet.')).toBeTruthy()
    expect(saved().discord).toBe('')
    fireEvent.change(field, { target: { value: 'https://discord.com/channels/12/34' } })
    expect(saved().discord).toBe('https://discord.com/channels/12/34')
    cleanup(); location.hash = ''
    goTo('speaking', '2027-01-04', { turn: 1, discord: saved().discord }); render(<App />)
    expect(screen.getByRole('link', { name: 'Open Discord' }).getAttribute('href')).toBe('https://discord.com/channels/12/34')
  })
  it('counts words, copies the text with the request and survives a restart', async () => {
    const writeText = vi.fn(async (_: string) => {})
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    goTo('writing', '2027-01-08', { writing: 1 }); render(<App />)
    fireEvent.change(screen.getByLabelText('Your text'), { target: { value: 'Sehr geehrte Frau Berger,\nleider kann ich am Donnerstag nicht kommen.' } })
    expect(screen.getByText('11 of 100 words')).toBeTruthy()
    restart()
    expect((screen.getByLabelText('Your text') as HTMLTextAreaElement).value).toContain('Sehr geehrte Frau Berger')
    await act(async () => click('Copy for correction'))
    expect(writeText).toHaveBeenCalledWith(`Sehr geehrte Frau Berger,\nleider kann ich am Donnerstag nicht kommen.\n\n${CORRECTION}`)
    shot('11-writing')
  })
  it('shows each lesson with rule and six examples, then AnkiForge on the same topic', () => {
    GRAMMAR.forEach((unit, u) => {
      cleanup(); goTo('grammar', '2027-01-08', { grammar: u }); render(<App />)
      expect(title()).toBe(unit.title)
      expect(screen.getByRole('timer').textContent).toBe('15:00')
      expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(6)
      shot(`12-lesson-${String(u + 1).padStart(2, '0')}`)
      click('Done')
      expect(title()).toBe('AnkiForge')
      expect(screen.getByRole('timer').textContent).toBe('25:00')
      expect(document.body.textContent).toContain(unit.title)
    })
  })
  it('gives the AnkiForge steps in order, and a way out without it', () => {
    goTo('forge', '2027-01-08'); render(<App />)
    const steps = within(screen.getByRole('list')).getAllByRole('listitem').map((x) => x.textContent!)
    const at = (t: string) => steps.findIndex((x) => x.includes(t))
    expect([at('start.bat'), at('Create Backup'), at('Start today’s words'), at('10 mistakes'), at('Sync')]).toEqual([0, 0, 1, 2, 3])
    expect(screen.queryByRole('link', { name: /AnkiForge/ })).toBeNull()
    shot('13-ankiforge')
    click('No AnkiForge today?')
    fireEvent.change(screen.getByLabelText('Your text'), { target: { value: 'Weil es regnet, bleibe ich hier. Ich lese.' } })
    expect(screen.getByText('2 of 6 sentences')).toBeTruthy()
    shot('14-no-pc')
    restart()
    expect(screen.getByText('2 of 6 sentences')).toBeTruthy()
  })
})

describe('clips', () => {
  it('goes from main idea to phrases to the faster round', () => {
    put(READY); render(<App />)
    click('Done')
    expect(screen.getByText(/“Set 3, clip 1” and tap Shadowing Mode/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Main idea'), { target: { value: 'Es geht um das Wetter.' } })
    shot('20-listen')
    click('Done')
    at(2027, 0, 4); wake(); click('Done')
    expect(title()).toBe('Clip 1: read along')
    expect(screen.getByText('Es geht um das Wetter.')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('5 useful phrases'), { target: { value: 'im Süden\nam Abend' } })
    shot('21-phrases')
    restart()
    expect((screen.getByLabelText('5 useful phrases') as HTMLTextAreaElement).value).toContain('am Abend')
    click('Done')
    for (const [day, name] of [[5, 'Clip 2: listen'], [6, 'Clip 2: read along'], [7, 'Both clips, faster']] as const) {
      at(2027, 0, day); wake(); click('Done')
      expect(title()).toBe(name)
      shot(`22-${day}`)
      click('Done')
    }
    expect(saved().clips).toEqual({ ready: 3, playing: 3, step: 0 })
  })
  it('names the Shadowing Player and the step on every task that uses it, without a button', () => {
    for (const step of [0, 1, 2, 3, 4]) {
      goTo('listen', '2027-01-03', { clips: { ready: 3, playing: 3, step } }); render(<App />)
      expect(document.body.textContent).toContain('In Shadowing Player, open')
      expect(screen.queryAllByRole('link').map((x) => x.getAttribute('href'))).toEqual(['#progress', '#settings'])
      cleanup()
    }
  })
  it('shows a button for AnkiForge once its address is known', () => {
    goTo('forge', '2027-01-08', { clips: { ready: 3, playing: 3, step: 0 } }); render(<App />)
    expect(screen.queryByRole('link', { name: 'Open AnkiForge' })).toBeNull()
    cleanup(); location.hash = '#settings'; render(<App />)
    expect(screen.queryByLabelText(/Shadowing Player/)).toBeNull()
    const field = screen.getByLabelText(/AnkiForge address/)
    fireEvent.change(field, { target: { value: 'nonsense here' } })
    expect(screen.getByText('This is not a web address yet.')).toBeTruthy()
    expect(saved().ankiforge).toBe('')
    fireEvent.change(field, { target: { value: 'forge.example' } })
    cleanup(); location.hash = ''; render(<App />)
    expect(screen.getByRole('link', { name: 'Open AnkiForge' }).getAttribute('href')).toBe('https://forge.example/')
  })
  it('shows the six steps of the weekly prep last on the study day', () => {
    goTo('prep', '2027-01-08', { clips: { ready: 3, playing: 3, step: 0 } }); render(<App />)
    expect(title()).toBe('Make clip set 4')
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(6)
    shot('23-prep')
    click('Done')
    expect(title()).toBe('Done for today.')
    expect(saved().clips.ready).toBe(4)
  })
  it('hides the prep when someone else makes the clips', () => {
    put({ clips: { ready: 3, playing: 3, step: 0 } }); at(2027, 0, 8); location.hash = '#settings'; render(<App />)
    fireEvent.click(screen.getByRole('switch', { name: /Someone else prepares my clips/ }))
    expect(saved().helper).toBe(true)
    expect(saved().day!.cards.map((c) => c.task.kind)).not.toContain('prep')
  })
  it('opens a phone that still has version 1.0 with everything in place', () => {
    const { clips: _c, helper: _h, ankiforge: _l, ...rest } = emptyState()
    localStorage.setItem('heute', JSON.stringify({ ...rest, version: 1, main: 7, answers: {}, setup: { off: [5, 6], study: 5, b1: null }, day: { date: '2027-01-03', done: 1, hard: false, cards: [{ slot: 'Morning ride', task: { kind: 'anki' } }, { slot: 'Morning ride', task: { kind: 'dw' } }, { slot: 'Evening ride', task: { kind: 'rest' } }, { slot: '21:00', task: { kind: 'main', n: 8, module: 'sprechen', set: 2 }, turns: true }, { slot: 'Before bed', task: { kind: 'download' } }] } }))
    render(<App />)
    expect(title()).toBe('Rest.')
    click('Done'); click('Done')
    expect(title()).toBe('Done for today.')
    expect(saved()).toMatchObject({ version: 2, main: 8 })
  })
})

describe('practice test', () => {
  it('needs a result for each module and names the weakest', () => {
    put({ main: 8 }); at(2027, 0, 8); render(<App />)
    click('Done')
    for (const [name, value] of [['Lesen', '80'], ['Hören', '61'], ['Schreiben', '75'], ['Sprechen', '90']]) {
      expect(title()).toBe(`Test 1: ${name}`)
      shot(`15-test-${name}`)
      const done = () => screen.getByRole('button', { name: 'Done' }) as HTMLButtonElement
      expect(done().disabled).toBe(true)
      fireEvent.change(screen.getByLabelText(/Your result/), { target: { value: '101' } })
      expect(done().disabled).toBe(true)
      fireEvent.change(screen.getByLabelText(/Your result/), { target: { value } })
      click('Done')
    }
    expect(screen.getByText(/Weakest module: Hören, 61%/)).toBeTruthy()
    shot('16-test-done')
  })
  it('says when to book the exam', () => {
    put({ main: 30, mocks: [{ date: '2027-01-02', scores: { lesen: 75, hoeren: 75, schreiben: 80, sprechen: 90 } }] })
    location.hash = '#progress'; render(<App />)
    expect(screen.getByText('Book your B2 exam.')).toBeTruthy()
    expect(screen.getByText(/^\d+ \w+ 2027$/)).toBeTruthy()
    shot('17-progress')
  })
})

describe('settings', () => {
  const open = () => { location.hash = '#settings'; render(<App />) }
  it('restores a backup only after a yes, and refuses other files', async () => {
    put({ main: 3 }); open(); shot('18-settings')
    const input = screen.getByLabelText('Backup file')
    await act(async () => void fireEvent.change(input, { target: { files: [new File(['{"a":1}'], 'x.json')] } }))
    expect(screen.getByText(/not a Heute backup/)).toBeTruthy()
    expect(saved().main).toBe(3)
    const backup = JSON.stringify({ ...emptyState(), main: 40, setup: { off: [0], study: 0, b1: null } })
    await act(async () => void fireEvent.change(input, { target: { files: [new File([backup], 'b.json')] } }))
    expect(saved().main).toBe(3)
    shot('19-restore')
    click('Replace')
    expect(saved().main).toBe(40)
  })
  it('exports everything', async () => {
    let file: Blob | undefined
    URL.createObjectURL = vi.fn((b: Blob) => { file = b; return 'blob:x' })
    URL.revokeObjectURL = vi.fn()
    const press = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    put({ main: 12, texts: { 'writing-1': 'Hallo' } }); open()
    await act(async () => click('Export backup'))
    expect(press).toHaveBeenCalled()
    expect(JSON.parse(await file!.text())).toMatchObject({ main: 12, texts: { 'writing-1': 'Hallo' } })
  })
  it('offers the helper app on Android only', () => {
    put({}); open()
    expect(screen.queryByText('Download the helper')).toBeNull()
    cleanup()
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Linux; Android 12)')
    open()
    expect(screen.getByText('Download the helper').getAttribute('href')).toBe('./heute-opener.apk')
    shot('25-settings-android')
    cleanup(); location.hash = ''; render(<App />)
    expect(screen.getByRole('link', { name: 'Open Anki' }).getAttribute('href')).toMatch(/^intent:\/\/anki#/)
    expect(screen.getByText(/If Google Play opens, tap Open there/)).toBeTruthy()
    shot('26-anki-android')
  })
  it('never saves a week without a day off', () => {
    put({}); open()
    const group = screen.getByRole('group', { name: 'Days off' })
    fireEvent.click(within(group).getByText('Friday')); fireEvent.click(within(group).getByText('Saturday'))
    expect(screen.getByText('Choose at least one day.')).toBeTruthy()
    expect(saved().setup!.off).toEqual([6])
  })
  it('starts over only after a yes', () => {
    put({ main: 9 }); open()
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    click('Start over'); expect(saved().main).toBe(9)
    expect(scroll).toHaveBeenCalled()
    expect(scroll.mock.contexts[0]).toBe(screen.getByRole('alertdialog').parentElement)
    shot('24-start-over')
    click('Delete'); expect(saved().main).toBe(0)
    expect(title()).toBe('Which days are you off?')
  })
})
