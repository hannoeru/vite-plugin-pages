import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { createServer as createHttpServer } from 'node:http'
import { resolve } from 'node:path'
import process from 'node:process'
import { promisify } from 'node:util'
import { build } from 'vite'
import createServer from '../examples/vue-ssr/server'
import { getViteConfig } from './utils'

const root = resolve('./examples/vue-ssr')
const buildPath = resolve(root, 'dist')
const newsPage = '<div id="app"><p>/news/index.vue</p></div>'
const newsPreload = /<link rel="modulepreload" crossorigin href="\/assets\/news-[^"]+\.js">/

async function buildExample(outDir: string, ssr?: string) {
  const config = getViteConfig(root)
  await build({
    ...config,
    build: {
      ...config.build,
      outDir,
      ssr,
      ssrManifest: !ssr,
    },
  })
}

describe('vue ssr e2e test', () => {
  let server: Server | undefined

  beforeAll(async () => {
    await buildExample('dist/client')
    await buildExample('dist/static')
    await buildExample('dist/server', 'src/entry-server.ts')
  }, 60_000)

  afterAll(async () => {
    server?.close()
    await rm(buildPath, { recursive: true, force: true })
  })

  it('serves a rendered page with its preload links in production', async () => {
    const { app } = await createServer(root, true)
    server = createHttpServer(app)
    await new Promise<void>(done => server!.listen(0, done))

    const response = await fetch(`http://localhost:${(server.address() as AddressInfo).port}/news`)
    const html = await response.text()

    expect(response.status).toBe(200)
    expect(html).toContain(newsPage)
    expect(html).toMatch(newsPreload)
  })

  it('prerenders a page with its preload links', async () => {
    await promisify(execFile)(process.execPath, ['--import', 'tsx', 'prerender.ts'], { cwd: root })

    const html = readFileSync(resolve(buildPath, 'static/news.html'), 'utf8')
    expect(html).toContain(newsPage)
    expect(html).toMatch(newsPreload)
  }, 30_000)
})
