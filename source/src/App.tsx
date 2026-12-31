import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { msToNextDay, studyDate } from './dates'
import { openDay } from './engine'
import { Progress, Settings } from './Pages'
import { FirstRun } from './Setup'
import { load, save } from './store'
import { Today } from './Today'
import type { State } from './types'

const today = () => studyDate(new Date())
const onHash = (f: () => void) => {
  window.addEventListener('hashchange', f)
  return () => window.removeEventListener('hashchange', f)
}

export function App() {
  const [state, setState] = useState<State>(() => openDay(load(), today()))
  const [saved, setSaved] = useState(true)
  const hash = useSyncExternalStore(onHash, () => location.hash)

  useEffect(() => {
    try {
      save(state)
      setSaved(true)
    } catch {
      setSaved(false)
    }
  }, [state])

  const update = useCallback((change: (s: State) => State) => setState(change), [])

  // A new day starts at 04:00, also when the app was left open.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const check = () => {
      clearTimeout(timer)
      timer = setTimeout(check, msToNextDay(new Date()))
      setState((s) => openDay(s, today()))
    }
    const wake = () => { if (!document.hidden) check() }
    check()
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('pageshow', wake)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('pageshow', wake)
    }
  }, [])

  return (
    <>
      {!saved && <p className="note" role="alert">This phone refuses to save your progress. Free some space or leave private mode.</p>}
      {!state.setup ? (
        <FirstRun onReady={(setup) => {
          void navigator.storage?.persist?.()
          setState((s) => openDay({ ...s, setup }, today()))
        }} />
      ) : hash === '#progress' ? (
        <Progress state={state} />
      ) : hash === '#settings' ? (
        <Settings state={state} update={update} />
      ) : (
        <Today state={state} update={update} />
      )}
    </>
  )
}
