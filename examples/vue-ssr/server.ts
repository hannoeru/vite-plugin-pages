import type { ViteDevServer } from 'vite'
import type { EntryServerModule, SsrManifestModule } from './dist-modules'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import express from 'express'
import { importDistModule } from './dist-modules'

const isTest = process.env.NODE_ENV === 'test' || !!process.env.VITE_TEST_BUILD

async function createServer(
  root = process.cwd(),
  isProd = process.env.NODE_ENV === 'production',
) {
  const resolve = (p: string) => path.resolve(__dirname, p)

  const indexProd = isProd
    ? fs.readFileSync(resolve('dist/client/index.html'), 'utf-8')
    : ''

  const manifest = isProd
    ? await importDistModule<SsrManifestModule>('./dist/client/ssr-manifest.json')
    : {}

  const app = express()

  let vite: ViteDevServer | undefined
  if (!isProd) {
    vite = await import('vite').then(i => i.createServer({
      root,
      logLevel: isTest ? 'error' : 'info',
      server: {
        middlewareMode: true,
      },
    }))
    // use vite's connect instance as middleware
    app.use(vite.middlewares)
  }
  else {
    app.use(await import('compression').then(i => i.default()))
    app.use(await import('serve-static')
      .then(i => i.default(resolve('dist/client'), {
        index: false,
      })),
    )
  }

  app.use('*', async (req, res) => {
    try {
      const url = req.originalUrl

      let template, render
      if (!isProd) {
        if (!vite)
          throw new Error('Vite server is not available')
        // always read fresh template in dev
        template = fs.readFileSync(resolve('index.html'), 'utf-8')
        template = await vite.transformIndexHtml(url, template)
        render = (await vite.ssrLoadModule('/src/entry-server.ts')).render
      }
      else {
        template = indexProd
        render = await importDistModule<EntryServerModule>('./dist/server/entry-server.js').then(i => i.render)
      }

      const [appHtml, preloadLinks] = await render(url, manifest)

      const html = template
        .replace('<!--preload-links-->', preloadLinks)
        .replace('<!--app-html-->', appHtml)

      res.status(200).set({ 'Content-Type': 'text/html' }).end(html)
    }
    catch (e: any) {
      vite?.ssrFixStacktrace(e)
      console.log(e.stack)
      res.status(500).end(e.stack)
    }
  })

  return { app, vite }
}

if (!isTest) {
  createServer().then(({ app }) =>
    app.listen(3000, () => {
      console.log('🚀  Server listening on http://localhost:3000')
    }),
  )
}

// for test use
export default createServer
