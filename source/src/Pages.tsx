import { useEffect, useRef, useState } from 'react'
import { longDate, studyDate } from './dates'
import { changeSetup, emptyState, estimateFinish, latestMock, mockComplete, openDay, refreshDay, TOTAL } from './engine'
import { discordAddress, OPENER, platform, webAddress } from './links'
import { ALARM, DaysOff, StudyDay } from './Setup'
import { backupFile, parseState } from './store'
import { verdict } from './Today'
import { MODULES, MODULE_NAME } from './types'
import type { State } from './types'
import { Page } from './ui'
import type { Update } from './ui'

export function Progress({ state }: { state: State }) {
  const finish = estimateFinish(state, studyDate(new Date()))
  const tests = state.mocks.filter(mockComplete)
  const last = latestMock(state)
  return (
    <Page title="Progress">
      <p className="big">{state.main}<span> of {TOTAL.main}</span></p>
      <p className="muted">main items done</p>
      <div className="bar" aria-hidden="true"><span style={{ width: `${(state.main / TOTAL.main) * 100}%` }} /></div>
      <h2 className="label">Practice tests</h2>
      {tests.length === 0 && <p className="muted">None yet.</p>}
      {tests.map((m, i) => (
        <div className="test" key={i}>
          <p>Test {i + 1}</p>
          <dl>{MODULES.map((x) => <div key={x}><dt lang="de">{MODULE_NAME[x]}</dt><dd>{m.scores[x]}%</dd></div>)}</dl>
        </div>
      ))}
      {last && <p className="note">{verdict(last)}</p>}
      <h2 className="label">Estimated finish</h2>
      <p className="lead">{finish ? longDate(finish) : 'All 64 items are done.'}</p>
    </Page>
  )
}

function Address({ name, value, onChange, check = webAddress, wrong = 'This is not a web address yet.' }: { name: string; value: string; onChange: (url: string) => void; check?: (text: string) => string | null; wrong?: string }) {
  const [text, setText] = useState(value)
  const url = check(text)
  return (
    <label className="address">
      <span>{name}</span>
      <input className="field" type="url" inputMode="url" autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder="https://" value={text} onChange={(e) => {
        setText(e.target.value)
        const next = check(e.target.value)
        if (next !== null) onChange(next)
      }} />
      {url === null && <span className="muted">{wrong}</span>}
    </label>
  )
}

export function Settings({ state, update }: { state: State; update: Update }) {
  const setup = state.setup!
  const [off, setOff] = useState(setup.off)
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<State | 'reset' | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const answer = useRef<HTMLDivElement>(null)
  // The question appears below the buttons, which can be the end of the screen.
  useEffect(() => {
    if (message || pending) answer.current?.scrollIntoView?.({ block: 'nearest' })
  }, [message, pending])
  const today = () => studyDate(new Date())
  const change = (part: Partial<typeof setup>) => update((s) => changeSetup(s, { ...s.setup!, ...part }, today()))

  const pickDays = (next: number[]) => {
    setOff(next)
    // The study day has to be a day off. Without one, nothing is saved yet.
    if (next.length) change({ off: next, study: next.includes(setup.study) ? setup.study : next[0]! })
  }
  const exportBackup = async () => {
    const f = backupFile(state, today())
    if (navigator.canShare?.({ files: [f] })) {
      try {
        await navigator.share({ files: [f] })
        return
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return
      }
    }
    const url = URL.createObjectURL(f)
    const a = document.createElement('a')
    a.href = url
    a.download = f.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    setMessage(`Saved as ${f.name}.`)
  }
  const importBackup = async (f: File | undefined) => {
    if (!f) return
    const s = parseState(await f.text())
    setPending(s?.setup ? s : null)
    setMessage(s?.setup ? '' : 'This file is not a Heute backup. Nothing was changed.')
  }

  return (
    <Page title="Settings">
      <h2 className="label">Days off</h2>
      <DaysOff off={off} onChange={pickDays} />
      {!off.length && <p className="note">Choose at least one day.</p>}
      {off.length > 1 && <>
        <h2 className="label">Study day</h2>
        <StudyDay off={off} study={setup.study} onChange={(study) => change({ study })} />
      </>}
      <h2 className="label">B1 exam</h2>
      <input type="date" className="field" aria-label="B1 exam date" value={setup.b1 ?? ''} onChange={(e) => change({ b1: e.target.value || null })} />
      <h2 className="label">Speaking on Discord</h2>
      <p>Paste the link of your German voice channel. Without one, the button just opens Discord. Invite links often stop working after 7 days.</p>
      <Address name="Channel link" value={state.discord} check={discordAddress} wrong="This is not a Discord link yet." onChange={(discord) => update((s) => ({ ...s, discord }))} />
      <h2 className="label">Shadowing clips</h2>
      <button type="button" className="option wide" role="switch" aria-checked={state.helper} onClick={() => update((s) => refreshDay({ ...s, helper: !s.helper }, today()))}>
        Someone else prepares my clips<span>{state.helper ? 'On' : 'Off'}</span>
      </button>
      {platform() === 'android' && <>
        <h2 className="label">Open Anki in one tap</h2>
        <p>With this small helper app, the Anki button opens your decks directly. Without it, the button goes through Google Play. Android will warn you, because the helper is not from Google Play.</p>
        <div className="stack"><a className="button" href={OPENER} download="heute-opener.apk">Download the helper</a></div>
      </>}
      <h2 className="label">AnkiForge</h2>
      <p>With an address, the AnkiForge task gets a button. An address with “localhost” works only on the PC.</p>
      <Address name="AnkiForge address" value={state.ankiforge} onChange={(ankiforge) => update((s) => ({ ...s, ankiforge }))} />
      <h2 className="label">Reminder</h2>
      <p>{ALARM}</p>
      <h2 className="label">Backup</h2>
      <p>Your progress is saved only on this device. Export it once a month, and before you change phones.</p>
      <div className="stack">
        <button type="button" className="button" onClick={exportBackup}>Export backup</button>
        <button type="button" className="button" onClick={() => file.current?.click()}>Import backup</button>
        <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Backup file" onChange={(e) => { void importBackup(e.target.files?.[0]); e.target.value = '' }} />
        <button type="button" className="quiet" onClick={() => { setPending('reset'); setMessage('') }}>Start over</button>
      </div>
      <div ref={answer}>
      {message && <p className="note" role="status">{message}</p>}
      {pending && (
        <div className="note" role="alertdialog" aria-label="Are you sure?">
          <p>{pending === 'reset' ? 'This deletes all your progress on this device.' : `This replaces your progress with the backup: ${pending.main} of 64 main items.`}</p>
          <div className="row">
            <button type="button" className="button" onClick={() => setPending(null)}>Cancel</button>
            <button type="button" className="button" onClick={() => {
              const next = pending
              setPending(null)
              update(() => (next === 'reset' ? emptyState() : openDay(next, today())))
              history.back()
            }}>{pending === 'reset' ? 'Delete' : 'Replace'}</button>
          </div>
        </div>
      )}
      </div>
    </Page>
  )
}
