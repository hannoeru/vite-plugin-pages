import type { PageContext, PageRoute } from '../context'
import type { ResolvedOptions } from '../types'
import {
  buildReactRemixRoutePath,
  buildReactRoutePath,
  countSlash,
  isCatchAllRoute,
  isDynamicRoute,
  normalizeCase,
  normalizeName,
} from '../utils'

export interface RawRouteRecord {
  rawRoute?: string
  path?: string
  children?: RawRouteRecord[]
}

export function getSortedPageRoutes(ctx: PageContext): PageRoute[] {
  return [
    ...ctx.pageRouteMap.values(),
  ]
    .sort((a, b) => countSlash(a.route) - countSlash(b.route))
}

export function findRawRoute<T extends RawRouteRecord>(routes: T[], rawRoute: string) {
  return routes.find(route => route.rawRoute === rawRoute)
}

export function childRoutes<T extends RawRouteRecord>(parent: T): T[] {
  parent.children = parent.children || []
  return parent.children as T[]
}

export function buildDirectoryRouteTree<T extends RawRouteRecord>(
  pages: PageRoute[],
  createSegment: (input: {
    page: PageRoute
    pathNodes: string[]
    index: number
    rawRoute: string
    isLeaf: boolean
    node: string
  }) => T,
): T[] {
  const routes: T[] = []

  for (const page of pages) {
    const pathNodes = page.route.split('/')
    let parentRoutes = routes

    for (let i = 0; i < pathNodes.length; i++) {
      const rawRoute = pathNodes.slice(0, i + 1).join('/')
      const parent = findRawRoute(parentRoutes, pathNodes.slice(0, i).join('/'))
      if (parent)
        parentRoutes = childRoutes(parent)

      if (findRawRoute(parentRoutes, rawRoute))
        continue

      parentRoutes.push(createSegment({
        page,
        pathNodes,
        index: i,
        rawRoute,
        isLeaf: i === pathNodes.length - 1,
        node: pathNodes[i],
      }))
    }
  }

  return routes
}

export function buildDirectoryRoutePath(
  node: string,
  routeStyle: ResolvedOptions['routeStyle'],
  caseSensitive: boolean,
) {
  if (normalizeCase(node, caseSensitive) === 'index')
    return '/'

  if (routeStyle === 'remix')
    return buildReactRemixRoutePath(node, caseSensitive)

  return buildReactRoutePath(node, caseSensitive, routeStyle === 'nuxt')
}

export function prepareRouteTree<T extends RawRouteRecord>(
  routes: T[],
  extendRoute: ResolvedOptions['extendRoute'],
  hooks: {
    beforeChildren?: (route: T, parent: T | undefined) => void
    afterChildren?: (route: T, parent: T | undefined) => void
  } = {},
  parent?: T,
): T[] {
  for (const route of routes) {
    if (parent)
      route.path = route.path?.replace(/^\//, '')

    hooks.beforeChildren?.(route, parent)

    if (route.children)
      route.children = prepareRouteTree(route.children as T[], extendRoute, hooks, route)

    hooks.afterChildren?.(route, parent)
    delete (route as { rawRoute?: string }).rawRoute
    Object.assign(route, extendRoute?.(route, parent) || {})
  }

  return routes
}

export function appendVueRouteName(
  routeName: string,
  input: {
    index: number
    pathNodes: string[]
    isDynamic: boolean
    normalizedName: string
    isIndex: boolean
    routeNameSeparator: string
  },
) {
  const nameNode = input.isIndex ? 'index' : input.normalizedName

  if (!routeName) {
    return input.isDynamic && input.normalizedName === 'index'
      ? `${input.routeNameSeparator}index`
      : nameNode
  }

  if (!input.isIndex || input.index < input.pathNodes.length - 1)
    return `${routeName}${input.routeNameSeparator}${nameNode}`

  return routeName
}

export function inspectVuePathNode(
  node: string,
  routeStyle: ResolvedOptions['routeStyle'],
  caseSensitive: boolean,
) {
  const nuxtStyle = routeStyle === 'nuxt'
  const isDynamic = isDynamicRoute(node, nuxtStyle)
  const isCatchAll = isCatchAllRoute(node, nuxtStyle)
  const normalizedName = normalizeName(node, isDynamic, nuxtStyle)
  const normalizedPath = normalizeCase(normalizedName, caseSensitive)

  return {
    nuxtStyle,
    isDynamic,
    isCatchAll,
    normalizedName,
    normalizedPath,
    isIndex: !isDynamic && normalizedPath === 'index',
  }
}
