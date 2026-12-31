import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import vm from 'node:vm'
import { JSDOM } from 'jsdom'
import { beforeAll, describe, expect, it } from 'vitest'

/**
 * Runs the real service worker from site/ in a small stand-in for a browser, under a path as on
 * GitHub Pages. It installs while the "server" is up. Then the server is switched off, and every
 * request must still be answered.
 */
const ORIGIN = 'https://name.github.io'
const BASE = '/heute/'
const DIST = resolve('site')

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : [relative(DIST, path)]
  })

let online = true
const requests: string[] = []
const abs = (r: unknown) => new URL(r instanceof Request ? r.url : String(r), `${ORIGIN}${BASE}sw.js`)

async function server(input: Request | string | URL): Promise<Response> {
  const url = abs(input)
  requests.push(url.href)
  if (!online) throw new TypeError('Failed to fetch')
  if (!url.pathname.startsWith(BASE)) return new Response('not found', { status: 404 })
  const path = join(DIST, url.pathname === BASE ? 'index.html' : url.pathname.slice(BASE.length))
  return existsSync(path) ? new Response(readFileSync(path)) : new Response('not found', { status: 404 })
}

/** Inside a page or worker, relative addresses resolve against the site. */
class SiteRequest extends Request {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    super(input instanceof Request ? input : abs(input), init)
  }
}

class FakeCache {
  entries = new Map<string, Response>()
  match = async (r: Request | string) => this.entries.get(abs(r).href)?.clone()
  put = async (r: Request | string, response: Response) => void this.entries.set(abs(r).href, response)
  delete = async (r: Request | string) => this.entries.delete(abs(r).href)
  keys = async () => [...this.entries.keys()].map((url) => new SiteRequest(url))
}
const stores = new Map<string, FakeCache>()
const caches = {
  open: async (name: string) => stores.get(name) ?? (stores.set(name, new FakeCache()), stores.get(name)!),
  match: async (r: Request | string) => {
    for (const store of stores.values()) {
      const hit = await store.match(r)
      if (hit) return hit
    }
    return undefined
  },
  keys: async () => [...stores.keys()],
  has: async (name: string) => stores.has(name),
  delete: async (name: string) => stores.delete(name),
}

type Listener = (event: unknown) => void
const listeners = new Map<string, Listener[]>()
class FakeEvent {
  waits: Promise<unknown>[] = []
  answer: Promise<Response> | undefined
  request: Request | undefined
  constructor(public type: string, init: { request?: Request } = {}) {
    this.request = init.request
  }
  waitUntil(p: Promise<unknown>) { this.waits.push(Promise.resolve(p)) }
  respondWith(r: Promise<Response>) { this.answer = Promise.resolve(r) }
}
async function dispatch(event: FakeEvent) {
  for (const listener of listeners.get(event.type) ?? []) listener(event)
  const response = await event.answer
  await Promise.all(event.waits)
  return response
}
function ask(path: string, navigate = false) {
  const request = new SiteRequest(path)
  if (navigate) Object.defineProperty(request, 'mode', { value: 'navigate' })
  return dispatch(new FakeEvent('fetch', { request }))
}

beforeAll(async () => {
  const scope: Record<string, unknown> = {
    caches, fetch: server, Request: SiteRequest, Response, Headers, URL, console, setTimeout, clearTimeout,
    ExtendableEvent: FakeEvent, FetchEvent: FakeEvent,
    location: new URL(`${ORIGIN}${BASE}sw.js`),
    registration: { scope: `${ORIGIN}${BASE}` },
    clients: { claim: async () => {} },
    skipWaiting: async () => {},
    addEventListener: (type: string, listener: Listener) => listeners.set(type, [...(listeners.get(type) ?? []), listener]),
  }
  scope.self = scope
  const context = vm.createContext(scope)
  const run = (file: string) => vm.runInContext(readFileSync(join(DIST, file), 'utf8'), context, { filename: file })
  scope.importScripts = (url: string) => run(abs(url).pathname.slice(BASE.length))
  run('sw.js')
  await new Promise((done) => setTimeout(done, 50))
  await dispatch(new FakeEvent('install'))
  await dispatch(new FakeEvent('activate'))
  online = false
  requests.length = 0
})

describe('the built app under /heute/ with the network off', () => {
  it('serves every file of the build from the phone', async () => {
    const needed = files(DIST).filter((f) => f !== 'sw.js' && f !== 'font-license.txt' && !/^workbox-/.test(f))
    expect(needed.length).toBeGreaterThan(8)
    for (const file of needed) {
      const response = await ask(BASE + file)
      expect(response, file).toBeDefined()
      expect(Buffer.from(await response!.arrayBuffer()).equals(readFileSync(join(DIST, file))), file).toBe(true)
    }
    expect(requests).toEqual([])
  })
  it('opens from the home screen and after a reload', async () => {
    for (const path of [BASE, `${BASE}index.html`, `${BASE}?x=1`]) expect(await (await ask(path, true))!.text(), path).toContain('<div id="root">')
    expect(requests).toEqual([])
  })
  it('can be installed and loads nothing from other servers', () => {
    const html = readFileSync(join(DIST, 'index.html'), 'utf8')
    const css = files(DIST).filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(DIST, f), 'utf8')).join('')
    expect(html).not.toMatch(/(?:src|href)="(?:https?:)?\//)
    expect(css).not.toMatch(/url\(["']?(?:https?:)?\//)
    const m = JSON.parse(readFileSync(join(DIST, 'manifest.webmanifest'), 'utf8'))
    expect(m).toMatchObject({ start_url: './', scope: './', display: 'standalone' })
    for (const icon of m.icons) expect(existsSync(join(DIST, icon.src))).toBe(true)
    expect(m.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']))
  })
  it('starts offline, saves a step, and is still there after a restart', async () => {
    const html = await (await ask(BASE, true))!.text()
    const script = /src="\.\/([^"]+\.js)"/.exec(html)![1]!
    const start = async (seed: Record<string, string>) => {
      // Write out what the service worker returned, and run exactly that.
      const dir = mkdtempSync(join(tmpdir(), 'heute-'))
      cpSync('package.json', join(dir, 'package.json'))
      for (const file of files(DIST).filter((f) => f.endsWith('.js') && f !== 'sw.js' && !/^workbox-[0-9a-f]{8}\.js$/.test(f)))
        writeFileSync(join(dir, file), Buffer.from(await (await ask(BASE + file))!.arrayBuffer()))
      const { window } = new JSDOM(html, { url: ORIGIN + BASE, pretendToBeVisual: true })
      for (const [k, v] of Object.entries(seed)) window.localStorage.setItem(k, v)
      const g = globalThis as Record<string, unknown>
      for (const name of ['document', 'localStorage', 'location', 'history', 'HTMLElement', 'HTMLIFrameElement', 'Node', 'MutationObserver'] as const) g[name] = window[name]
      g.window = window
      g.fetch = server
      await import(/* @vite-ignore */ pathToFileURL(join(dir, script)).href)
      const h1 = () => window.document.querySelector('h1')?.textContent
      for (let i = 0; i < 100 && !h1(); i++) await new Promise((r) => setTimeout(r, 20))
      const press = async (name: string) => {
        ;[...window.document.querySelectorAll('button')].find((b) => b.textContent === name)!.click()
        await new Promise((r) => setTimeout(r, 60))
      }
      return { h1, press, storage: () => ({ ...window.localStorage }) as Record<string, string> }
    }
    const first = await start({})
    expect(first.h1()).toBe('Which days are you off?')
    for (const name of ['Friday', 'Next', 'Skip', 'Start', 'Done']) await first.press(name)
    const stored = first.storage()
    const title = first.h1()
    expect(title).toBeTruthy()
    const second = await start(stored)
    expect(second.h1()).toBe(title)
    expect(requests).toEqual([])
  })
})
