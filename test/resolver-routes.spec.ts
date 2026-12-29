import type { RouteDefinition } from '@solidjs/router'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { slash } from '@antfu/utils'
import { matchRoutes } from 'react-router'
import { createMemoryHistory, createRouter } from 'vue-router'
// eslint-disable-next-line antfu/no-import-dist, antfu/no-import-node-modules-by-path -- @solidjs/router does not export its route matcher
import { createBranches, getRouteMatches } from '../node_modules/@solidjs/router/dist/routing.js'
import { PageContext } from '../src'

const vuePage = '<template><div /></template>'

function extensionFor(resolver: 'vue' | 'react' | 'solid') {
  if (resolver === 'vue')
    return 'vue'
  return 'tsx'
}

async function getRoutes(files: string[], resolver: 'vue' | 'react' | 'solid') {
  const root = slash(realpathSync.native(mkdtempSync(join(tmpdir(), 'vite-plugin-pages-'))))
  onTestFinished(() => rmSync(root, { recursive: true, force: true }))
  for (const file of files) {
    mkdirSync(dirname(join(root, 'src/pages', file)), { recursive: true })
    writeFileSync(join(root, 'src/pages', file), file.endsWith('.vue')
      ? vuePage
      : 'export default () => null')
  }
  const ctx = new PageContext({ dirs: 'src/pages', resolver }, root)
  await ctx.searchGlob()
  return await ctx.options.resolver.getComputedRoutes(ctx) as any[]
}

function pageFiles(resolver: 'vue' | 'react' | 'solid', files: string[]) {
  return files.map(file => `${file}.${extensionFor(resolver)}`)
}

function matchedPages(resolver: 'vue' | 'react' | 'solid', routes: any[], path: string) {
  if (resolver === 'react')
    return matchRoutes(routes, path)?.map(match => match.route.element).filter(Boolean)

  if (resolver === 'solid')
    return getRouteMatches(createBranches(routes), path)?.map(match => (match.route.key as RouteDefinition).component).filter(Boolean)

  const toRecords = (records: any[]): any[] => records.map(record => ({
    ...record,
    component: { name: record.component },
    children: record.children && toRecords(record.children),
  }))
  return createRouter({
    history: createMemoryHistory(),
    routes: toRecords(routes),
  }).resolve(path).matched.map(record => (record.components!.default as any).name)
}

describe.each(['vue', 'react', 'solid'] as const)('%s shared route tree', (resolver) => {
  const extension = extensionFor(resolver)

  it('nests a child page under its layout page', async () => {
    const routes = await getRoutes(pageFiles(resolver, ['users', 'users/profile']), resolver)

    expect(matchedPages(resolver, routes, '/users/profile')).toEqual([
      `/src/pages/users.${extension}`,
      `/src/pages/users/profile.${extension}`,
    ])
  })

  it('renders a layout page that has no index child', async () => {
    const routes = await getRoutes(pageFiles(resolver, ['users', 'users/profile']), resolver)

    expect(matchedPages(resolver, routes, '/users')?.[0]).toBe(`/src/pages/users.${extension}`)
  })

  it('keeps an index page at the layout path', async () => {
    const routes = await getRoutes(pageFiles(resolver, ['docs', 'docs/index', 'docs/guide']), resolver)

    expect(matchedPages(resolver, routes, '/docs')).toEqual([
      `/src/pages/docs.${extension}`,
      `/src/pages/docs/index.${extension}`,
    ])
    expect(matchedPages(resolver, routes, '/docs/guide')).toEqual([
      `/src/pages/docs.${extension}`,
      `/src/pages/docs/guide.${extension}`,
    ])
  })

  it('matches a nested catch-all under its layout page', async () => {
    const routes = await getRoutes(pageFiles(resolver, ['docs', 'docs/[...all]', 'docs/guide']), resolver)

    expect(matchedPages(resolver, routes, '/docs/a/b')).toEqual([
      `/src/pages/docs.${extension}`,
      `/src/pages/docs/[...all].${extension}`,
    ])
    expect(matchedPages(resolver, routes, '/docs/guide')).toEqual([
      `/src/pages/docs.${extension}`,
      `/src/pages/docs/guide.${extension}`,
    ])
  })

  it('keeps an index page that has a child page at the layout path', async () => {
    const routes = await getRoutes(pageFiles(resolver, ['docs', 'docs/index', 'docs/index/guide']), resolver)

    expect(matchedPages(resolver, routes, '/docs')).toEqual([
      `/src/pages/docs.${extension}`,
      `/src/pages/docs/index.${extension}`,
    ])
  })

  it('renders the catch-all page of an index page at the layout path', async () => {
    const routes = await getRoutes(pageFiles(resolver, ['docs', 'docs/index', 'docs/index/[...all]']), resolver)

    expect(matchedPages(resolver, routes, '/docs')).toEqual([
      `/src/pages/docs.${extension}`,
      `/src/pages/docs/index.${extension}`,
      `/src/pages/docs/index/[...all].${extension}`,
    ])
  })

  it('lowercases static path segments when case is ignored', async () => {
    const routes = await getRoutes(pageFiles(resolver, ['About']), resolver)

    const expectedPath = resolver === 'vue'
      ? '/about'
      : 'about'
    expect(routes[0].path).toBe(expectedPath)
    expect(matchedPages(resolver, routes, '/about')?.at(-1)).toBe(`/src/pages/About.${extension}`)
    expect(matchedPages(resolver, routes, '/About')?.at(-1)).toBe(`/src/pages/About.${extension}`)
  })
})
