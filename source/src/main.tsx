import { createRoot } from 'react-dom/client'
import { App } from './App'
import './style.css'

// Offline copy. A new version waits until the app is opened the next time, so it never interrupts.
if ('serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register('./sw.js').catch(() => {})

// Opened straight on a side page: put Today underneath, so that Close and Back lead there.
if (location.hash) {
  const hash = location.hash
  history.replaceState(null, '', location.pathname + location.search)
  history.pushState(null, '', hash)
}

createRoot(document.getElementById('root')!).render(<App />)
