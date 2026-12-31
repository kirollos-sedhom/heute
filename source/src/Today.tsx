import { useEffect, useState } from 'react'
import { SPEAKING } from './content/speaking'
import { MIN_WORDS, WRITING } from './content/writing'
import { describe } from './describe'
import { cardId, complete, currentCard, latestMock, passed, setHard, undo, visibleCards, weakest } from './engine'
import { Lesson } from './Grammar'
import { CLAUDE } from './links'
import { MODULE_NAME } from './types'
import { CORRECTION, sentenceCount, wordCount } from './text'
import type { Card, Mock, State, Timer } from './types'
import { copy, CopyButton, Icon } from './ui'
import type { Update } from './ui'

export function Today({ state, update }: { state: State; update: Update }) {
  const day = state.day!
  const card = currentCard(day)
  return (
    <div className="page">
      <header className="top">
        <p className="slot">{card ? (day.hard ? 'Hard day' : card.slot) : 'Today'}</p>
        <nav>
          <a className="icon" href="#progress" aria-label="Progress"><Icon name="progress" /></a>
          <a className="icon" href="#settings" aria-label="Settings"><Icon name="settings" /></a>
        </nav>
      </header>
      {card ? <Current key={`${day.date}-${day.done}-${day.hard}`} card={card} state={state} update={update} /> : <Finished state={state} update={update} />}
    </div>
  )
}

export function verdict(m: Mock): string {
  if (passed(m)) return 'Book your B2 exam.'
  const low = weakest(m)
  return `Weakest module: ${MODULE_NAME[low]}, ${m.scores[low]}%. It gets extra turns in items 49 to 64.`
}

function Finished({ state, update }: { state: State; update: Update }) {
  const day = state.day!
  const mock = latestMock(state)
  return (
    <main className="scroll center">
      <h1 className="title">Done for today.</h1>
      <p className="lead">Close the app.</p>
      {mock?.date === day.date && visibleCards(day).at(-1)?.task.kind === 'mock' && <p className="note">{verdict(mock)}</p>}
      <div className="small">
        {day.hard ? (
          <button type="button" className="quiet" onClick={() => update((s) => setHard(s, false))}>Undo hard day</button>
        ) : (
          <button type="button" className="quiet" onClick={() => update(undo)}>Undo last step</button>
        )}
      </div>
    </main>
  )
}

function Current({ card, state, update }: { card: Card; state: State; update: Update }) {
  const day = state.day!
  const { task } = card
  const id = cardId(card)
  const about = describe(task, state)
  const [score, setScore] = useState('')
  const needsScore = task.kind === 'mock'
  const percent = /^\d{1,3}$/.test(score) && Number(score) <= 100 ? Number(score) : undefined
  const german = task.kind === 'speaking' || task.kind === 'writing' || task.kind === 'grammar'
  const examWriting = 'module' in task && task.module === 'schreiben'
  const b1 = task.kind === 'b1' || (task.kind === 'main' && task.n <= 8)
  const long = german || needsScore || examWriting || task.kind === 'listen' || about.steps !== undefined

  return (
    <>
      <main className={long ? 'scroll' : 'scroll center'}>
        <h1 className={long ? 'title compact' : 'title'} lang={german ? 'de' : 'en'}>{about.title}</h1>
        {about.text && <p className="lead">{about.text}</p>}
        {task.kind === 'speaking' && <Speaking n={task.n} />}
        {task.kind === 'writing' && <Writing n={task.n} id={id} state={state} update={update} />}
        {examWriting && <Pad id={id} min={b1 ? 200 : 250} ask={b1 ? CORRECTION.replace('B2', 'B1') : needsScore ? `${CORRECTION} Also give me a percentage for the whole text.` : CORRECTION} state={state} update={update} />}
        {task.kind === 'grammar' && <Lesson n={task.n} />}
        {task.kind === 'listen' && task.step < 5 && <Notes date={day.date} phrases={task.step % 2 === 0} state={state} update={update} />}
        {about.steps && <ol className="lines steps">{about.steps.map((x) => <li key={x}>{x}</li>)}</ol>}
        {task.kind === 'forge' && <OwnSentences id={id} state={state} update={update} />}
        {needsScore && (
          <label className="score">
            <span>Your result in percent</span>
            <input className="field" inputMode="numeric" value={score} onChange={(e) => setScore(e.target.value.trim())} placeholder="0 to 100" />
            <span className="muted">
              {task.module === 'lesen' || task.module === 'hoeren' ? '20 of 30 points is 67 percent.' : 'Judge strictly by task, structure, vocabulary and grammar.'}
            </span>
          </label>
        )}
      </main>
      <footer className="bottom">
        {about.minutes > 0 && <Clock id={id} minutes={about.minutes} timer={state.timer} update={update} />}
        <div className="actions">
          {about.open && <OpenLink {...about.open} />}
          <button type="button" className="button primary" disabled={needsScore && percent === undefined} onClick={() => update((s) => complete(s, percent))}>
            Done
          </button>
        </div>
        <div className="small">
          {day.hard ? (
            <button type="button" className="quiet" onClick={() => update((s) => setHard(s, false))}>Undo hard day</button>
          ) : (
            <button type="button" className="quiet" onClick={() => update((s) => setHard(s, true))}>Hard day</button>
          )}
          {!day.hard && day.done > 0 && (
            <button type="button" className="quiet" onClick={() => update(undo)}>Undo last step</button>
          )}
        </div>
      </footer>
    </>
  )
}

/** App links stay in this window, web pages open beside the app. */
function OpenLink({ label, url }: { label: string; url: string }) {
  const web = url.startsWith('https:')
  return (
    <a className="button" href={url} {...(web ? { target: '_blank', rel: 'noreferrer' } : {})}>
      {label}
    </a>
  )
}

const elapsed = (t: Timer | null, id: string, now: number) =>
  t?.card === id ? t.banked + (t.startedAt === null ? 0 : Math.max(0, now - t.startedAt)) : 0

export const clockText = (minutes: number, ms: number) => {
  const left = minutes * 60 - Math.floor(ms / 1000)
  const abs = Math.abs(left)
  return `${left < 0 ? '+' : ''}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, '0')}`
}

function Clock({ id, minutes, timer, update }: { id: string; minutes: number; timer: Timer | null; update: Update }) {
  const running = timer?.card === id && timer.startedAt !== null
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!running) return
    // It counts from the start time, so nothing needs to run while the screen is off.
    let tick: ReturnType<typeof setInterval> | undefined
    const wake = () => {
      clearInterval(tick)
      setNow(Date.now())
      if (!document.hidden) tick = setInterval(() => setNow(Date.now()), 1000)
    }
    wake()
    document.addEventListener('visibilitychange', wake)
    return () => {
      clearInterval(tick)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [running])

  const ms = elapsed(timer, id, now)
  const toggle = () => {
    const at = Date.now()
    setNow(at)
    update((s) => ({ ...s, timer: { card: id, banked: elapsed(s.timer, id, at), startedAt: running ? null : at } }))
  }
  return (
    <div className="clock">
      <p>
        <span className="time" role="timer">{clockText(minutes, ms)}</span>
        <span className="muted">{ms >= minutes * 60_000 ? 'time is up' : `${minutes} min`}</span>
      </p>
      <button type="button" className="button" onClick={toggle}>{running ? 'Pause' : ms > 0 ? 'Continue' : 'Start'}</button>
    </div>
  )
}

function Speaking({ n }: { n: number }) {
  const item = SPEAKING[n - 1]!
  const prompt = `Be my German speaking partner in voice mode. Speak only German at B2 level and keep your turns short. Topic: „${item.topic}“. ${
    item.format === 'discussion'
      ? 'Discuss it with me and argue against my opinion.'
      : 'First let me give a talk of about 4 minutes. Then ask me questions about it.'
  } Use these questions: ${item.questions.join(' ')} At the end, tell me my 3 most important mistakes.`
  return (
    <>
      <h2 className="label">Questions</h2>
      <ol className="lines" lang="de">{item.questions.map((q) => <li key={q}>{q}</li>)}</ol>
      <h2 className="label">Useful phrases</h2>
      <ul className="lines" lang="de">{item.phrases.map((q) => <li key={q}>{q}</li>)}</ul>
      <p className="muted">
        Nobody to talk to today?{' '}
        <a href={CLAUDE} target="_blank" rel="noreferrer" onClick={() => void copy(prompt)}>Copy the task and open Claude</a>, paste it, then start voice mode.
      </p>
    </>
  )
}

function Writing({ n, id, state, update }: { n: number; id: string; state: State; update: Update }) {
  const item = WRITING[n - 1]!
  return (
    <>
      <section lang="de" className="prose">
        <p>{item.situation}</p>
        <ul>{item.points.map((q) => <li key={q}>{q}</li>)}</ul>
      </section>
      <Pad id={id} min={MIN_WORDS[item.format]} state={state} update={update} />
    </>
  )
}

const setText = (update: Update, id: string, value: string) => update((s) => ({ ...s, texts: { ...s.texts, [id]: value } }))

/** The main idea on one day, five phrases on the next. Kept by date, so a repeated set starts empty. */
function Notes({ date, phrases, state, update }: { date: string; phrases: boolean; state: State; update: Update }) {
  const id = `${phrases ? 'phrases' : 'idea'}-${date}`
  const text = state.texts[id] ?? ''
  const last = phrases ? Object.keys(state.texts).filter((k) => k.startsWith('idea-') && k < `idea-${date}` && state.texts[k]!.trim()).sort().at(-1) : undefined
  return (
    <div className="pad">
      {last && <p className="note">Your main idea was: <span lang="de">{state.texts[last]}</span></p>}
      <textarea lang="de" className="field" aria-label={phrases ? '5 useful phrases' : 'Main idea'} placeholder={phrases ? 'One phrase per line' : 'One or two sentences in German'} rows={phrases ? 5 : 3} value={text} onChange={(e) => setText(update, id, e.target.value)} />
      {phrases && <CopyButton text={text.trim()} label="Copy the phrases" done="Copied." disabled={!text.trim()} />}
    </div>
  )
}

/** The way out when AnkiForge is not there. */
function OwnSentences({ id, state, update }: { id: string; state: State; update: Update }) {
  const [open, setOpen] = useState(!!state.texts[id])
  if (!open)
    return <button type="button" className="quiet" onClick={() => setOpen(true)}>No AnkiForge today?</button>
  return (
    <>
      <h2 className="label">Without AnkiForge</h2>
      <p>Write 6 sentences of your own with today’s topic.</p>
      <Pad id={id} min={6} unit="sentences" state={state} update={update} />
    </>
  )
}

function Pad({ id, min, unit = 'words', state, update, ask = CORRECTION }: { id: string; min: number; unit?: 'words' | 'sentences'; state: State; update: Update; ask?: string }) {
  const text = state.texts[id] ?? ''
  const words = unit === 'words' ? wordCount(text) : sentenceCount(text)
  return (
    <div className="pad">
      <textarea lang="de" aria-label="Your text" className="field" rows={10} value={text} spellCheck={false} onChange={(e) => setText(update, id, e.target.value)} />
      <p className="muted">{words} of {min} {unit}</p>
      <CopyButton text={`${text.trim()}\n\n${ask}`} label="Copy for correction" done="Copied. Paste it into Claude." disabled={!words} />
    </div>
  )
}
