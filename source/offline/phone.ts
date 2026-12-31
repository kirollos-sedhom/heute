import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import vm from 'node:vm'

/**
 * A small stand-in for a phone's browser. It runs the real service worker of a finished build under
 * a path as on GitHub Pages, keeps its cache, and can switch the network off.
 */
export const ORIGIN = 'https://name.github.io'
export const BASE = '/heute/'

export const files = (dir: string, root = dir): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path, root) : [relative(root, path)]
  })

const abs = (r: unknown) => new URL(r instanceof Request ? r.url : String(r), `${ORIGIN}${BASE}sw.js`)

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

type Listener = (event: unknown) => void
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

export class Phone {
  online = true
  requests: string[] = []
  private listeners = new Map<string, Listener[]>()
  private stores = new Map<string, FakeCache>()

  /** `site` is the folder that the server has now. */
  constructor(public site: string) {}

  server = async (input: Request | string | URL): Promise<Response> => {
    const url = abs(input)
    this.requests.push(url.href)
    if (!this.online) throw new TypeError('Failed to fetch')
    if (!url.pathname.startsWith(BASE)) return new Response('not found', { status: 404 })
    const path = join(this.site, url.pathname === BASE ? 'index.html' : url.pathname.slice(BASE.length))
    return existsSync(path) ? new Response(readFileSync(path)) : new Response('not found', { status: 404 })
  }

  private async dispatch(event: FakeEvent) {
    for (const listener of this.listeners.get(event.type) ?? []) listener(event)
    const response = await event.answer
    await Promise.all(event.waits)
    return response
  }

  /** What the page gets: from the service worker if it answers, otherwise from the server. */
  async ask(path: string, navigate = false): Promise<Response> {
    const request = new SiteRequest(path)
    if (navigate) Object.defineProperty(request, 'mode', { value: 'navigate' })
    return (await this.dispatch(new FakeEvent('fetch', { request }))) ?? this.server(request)
  }

  /** Installs the service worker that the server has now. The cache of the last one stays, as on a phone. */
  async install() {
    const { stores } = this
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
    const listeners = new Map<string, Listener[]>()
    const scope: Record<string, unknown> = {
      caches, fetch: this.server, Request: SiteRequest, Response, Headers, URL, console, setTimeout, clearTimeout,
      ExtendableEvent: FakeEvent, FetchEvent: FakeEvent,
      location: new URL(`${ORIGIN}${BASE}sw.js`),
      registration: { scope: `${ORIGIN}${BASE}` },
      clients: { claim: async () => {} },
      skipWaiting: async () => {},
      addEventListener: (type: string, listener: Listener) => listeners.set(type, [...(listeners.get(type) ?? []), listener]),
    }
    scope.self = scope
    const context = vm.createContext(scope)
    const run = (file: string) => vm.runInContext(readFileSync(join(this.site, file), 'utf8'), context, { filename: file })
    scope.importScripts = (url: string) => run(abs(url).pathname.slice(BASE.length))
    run('sw.js')
    await new Promise((done) => setTimeout(done, 50))
    this.listeners = listeners
    await this.dispatch(new FakeEvent('install'))
    await this.dispatch(new FakeEvent('activate'))
  }
}
