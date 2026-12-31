import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { State } from './types'

export type Update = (change: (s: State) => State) => void

/** Shows **bold** and *example* text. The two can be nested. */
export function Rich({ text }: { text: string }) {
  const out: ReactNode[] = []
  let bold = false
  let italic = false
  text.split(/(\*\*|\*)/).forEach((part, i) => {
    if (part === '**') bold = !bold
    else if (part === '*') italic = !italic
    else if (part) out.push(bold ? <strong key={i}>{part}</strong> : italic ? <em key={i}>{part}</em> : part)
  })
  return <>{out}</>
}

const PATHS = {
  progress: 'M4 20V10M12 20V4M20 20v-7',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4.5v5M8 14.5v5',
  close: 'M6 6l12 12M18 6L6 18',
}
export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

export async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Older phones, or a page without clipboard permission.
    const box = document.createElement('textarea')
    box.value = text
    box.style.position = 'fixed'
    box.style.opacity = '0'
    document.body.append(box)
    box.select()
    const ok = typeof document.execCommand === 'function' && document.execCommand('copy')
    box.remove()
    return ok
  }
}

export function CopyButton({ text, label, done, disabled }: { text: string; label: string; done: string; disabled?: boolean }) {
  const [state, setState] = useState<'idle' | 'ok' | 'failed'>('idle')
  useEffect(() => setState('idle'), [text])
  return (
    <button type="button" className="button" disabled={disabled} onClick={async () => setState((await copy(text)) ? 'ok' : 'failed')}>
      <span aria-live="polite">{state === 'ok' ? done : state === 'failed' ? 'Could not copy. Select the text by hand.' : label}</span>
    </button>
  )
}

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="page">
      <header className="top">
        <h1 className="slot">{title}</h1>
        <button type="button" className="icon" aria-label="Close" onClick={() => history.back()}>
          <Icon name="close" />
        </button>
      </header>
      <main className="scroll">{children}</main>
    </div>
  )
}
