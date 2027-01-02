import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { JSDOM } from 'jsdom'
import { beforeAll, describe, expect, it } from 'vitest'
import { BASE, files, ORIGIN, Phone } from './phone'

/** The service worker installs while the server is up. Then the network goes off, and every request must still be answered. */
const DIST = resolve('site')
const phone = new Phone(DIST)
const { requests, server } = phone
const ask = (path: string, navigate = false) => phone.ask(path, navigate)

beforeAll(async () => {
  await phone.install()
  phone.online = false
  requests.length = 0
})

describe('the built app under /heute/ with the network off', () => {
  it('serves every file of the build from the phone', async () => {
    const needed = files(DIST).filter((f) => f !== 'sw.js' && f !== 'font-license.txt' && f !== 'heute-opener.apk' && !/^workbox-/.test(f))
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
  it('leaves the helper app to the server instead of answering with the page', async () => {
    await expect(ask(`${BASE}heute-opener.apk`, true)).rejects.toThrow('Failed to fetch')
    requests.length = 0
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

/** The page that opens, and whether the script it asks for can be loaded. */
async function opens(p: Phone) {
  const html = await (await p.ask(BASE, true)).text()
  const script = /src="\.\/([^"]+\.js)"/.exec(html)![1]!
  return { script, works: (await p.ask(BASE + script)).ok }
}

describe('an update on a phone that already has the app', () => {
  // The last version: the same build with another name for its script, or a real one from OLD_SITE.
  const last = () => {
    if (process.env.OLD_SITE) return resolve(process.env.OLD_SITE)
    const dir = mkdtempSync(join(tmpdir(), 'heute-old-'))
    cpSync(DIST, dir, { recursive: true })
    const script = files(DIST).find((f) => /^index-.*\.js$/.test(f))!
    cpSync(join(DIST, script), join(dir, 'index-LASTTIME.js'))
    rmSync(join(dir, script))
    for (const file of ['index.html', 'sw.js']) {
      const text = readFileSync(join(dir, file), 'utf8').replaceAll(script, 'index-LASTTIME.js')
      writeFileSync(join(dir, file), text.replace(/(url:"index\.html",revision:)"[^"]*"/, '$1"last"'))
    }
    return dir
  }
  it('opens the new version, not an old page without its script', async () => {
    const old = last()
    const p = new Phone(old)
    await p.install()
    const before = await opens(p)
    expect(before.works).toBe(true)
    p.site = DIST
    await p.install()
    const after = await opens(p)
    expect(after.works).toBe(true)
    expect(after.script).not.toBe(before.script)
    p.online = false
    expect(await opens(p)).toEqual(after)
  })
})
