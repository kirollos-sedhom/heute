import { useState } from 'react'
import type { Setup } from './types'

const DAYS = [[1, 'Monday'], [2, 'Tuesday'], [3, 'Wednesday'], [4, 'Thursday'], [5, 'Friday'], [6, 'Saturday'], [0, 'Sunday']] as const

export function DaysOff({ off, onChange }: { off: number[]; onChange: (off: number[]) => void }) {
  return (
    <div className="days" role="group" aria-label="Days off">
      {DAYS.map(([n, name]) => (
        <button type="button" key={n} className="option" aria-pressed={off.includes(n)} onClick={() => onChange(off.includes(n) ? off.filter((x) => x !== n) : [...off, n])}>
          {name}
        </button>
      ))}
    </div>
  )
}

export function StudyDay({ off, study, onChange }: { off: number[]; study: number | null; onChange: (n: number) => void }) {
  return (
    <div className="days" role="group" aria-label="Study day">
      {DAYS.filter(([n]) => off.includes(n)).map(([n, name]) => (
        <button type="button" key={n} className="option" aria-pressed={study === n} onClick={() => onChange(n)}>
          {name}
        </button>
      ))}
    </div>
  )
}

export const ALARM = 'Set one alarm on your phone for 21:00. This app cannot remind you reliably, your alarm can.'

export function FirstRun({ onReady }: { onReady: (s: Setup) => void }) {
  const [step, setStep] = useState(1)
  const [off, setOff] = useState<number[]>([])
  const [study, setStudy] = useState<number | null>(null)
  const [b1, setB1] = useState('')
  const chosen = study !== null && off.includes(study) ? study : null
  const title = ['', 'Which days are you off?', 'Which one is your study day off?', 'When is your B1 exam?', 'One last thing.'][step]!

  return (
    <div className="page">
      <header className="top"><p className="slot">Heute</p></header>
      <main className={step < 3 ? 'scroll' : 'scroll center'}>
        <h1 className="title">{title}</h1>
        {step === 1 && <DaysOff off={off} onChange={setOff} />}
        {step === 2 && <StudyDay off={off} study={chosen} onChange={setStudy} />}
        {step === 3 && <input type="date" className="field" aria-label="B1 exam date" value={b1} onChange={(e) => setB1(e.target.value)} />}
        {step === 4 && <p className="lead">{ALARM}</p>}
      </main>
      <footer className="bottom">
        <div className="actions">
          {step === 1 && <button type="button" className="button primary" disabled={!off.length} onClick={() => {
            // With a single day off there is nothing to choose.
            if (off.length === 1) setStudy(off[0]!)
            setStep(off.length === 1 ? 3 : 2)
          }}>Next</button>}
          {step === 2 && <button type="button" className="button primary" disabled={chosen === null} onClick={() => setStep(3)}>Next</button>}
          {step === 3 && <>
            <button type="button" className="button" onClick={() => { setB1(''); setStep(4) }}>Skip</button>
            <button type="button" className="button primary" disabled={!b1} onClick={() => setStep(4)}>Next</button>
          </>}
          {step === 4 && <button type="button" className="button primary" onClick={() => onReady({ off, study: chosen!, b1: b1 || null })}>Start</button>}
        </div>
      </footer>
    </div>
  )
}
