import type { PageContext } from '../context'
import type { Optional, PageResolver, ResolvedOptions } from '../types'

import { generateClientCode } from '../stringify'
import {
  isEmptyRoutePath,
  liftDirectoryRoutes,
} from '../utils'
import {
  buildDirectoryRoutePath,
  buildDirectoryRouteTree,
  getSortedPageRoutes,
  prepareRouteTree,
} from './tree'

export interface ReactRouteBase {
  caseSensitive?: boolean
  children?: ReactRouteBase[]
  element?: string
  index?: boolean
  path?: string
  rawRoute: string
}

export interface ReactRoute extends Omit<Optional<ReactRouteBase, 'rawRoute' | 'path'>, 'children'> {
  children?: ReactRoute[]
}

function prepareRoutes(
  routes: ReactRoute[],
  options: ResolvedOptions,
) {
  return prepareRouteTree(routes, options.extendRoute, {
    beforeChildren(route) {
      const pathless = !route.path
      if (!route.children)
        return

      const catchAll = route.children.find(child => child.path === '*')
      if (!pathless && catchAll && !route.children.some(child => isEmptyRoutePath(child.path)))
        route.children.push({ caseSensitive: catchAll.caseSensitive, path: '', element: catchAll.element })
    },
  })
}

async function computeReactRoutes(ctx: PageContext): Promise<ReactRoute[]> {
  const { routeStyle, caseSensitive } = ctx.options
  const routes = buildDirectoryRouteTree(getSortedPageRoutes(ctx), ({ page, rawRoute, isLeaf, node }) => {
    const route: ReactRouteBase = {
      caseSensitive,
      path: buildDirectoryRoutePath(node, routeStyle, caseSensitive),
      rawRoute,
    }

    if (isLeaf)
      route.element = ctx.getImportPath(page.path)

    return route
  })

  let finalRoutes = prepareRoutes(liftDirectoryRoutes(routes), ctx.options)
  finalRoutes = (await ctx.options.onRoutesGenerated?.(finalRoutes)) || finalRoutes
  return finalRoutes
}

async function resolveReactRoutes(ctx: PageContext) {
  const finalRoutes = await computeReactRoutes(ctx)
  let client = generateClientCode(finalRoutes, ctx.options)
  client = (await ctx.options.onClientGenerated?.(client)) || client
  return client
}

export function reactResolver(): PageResolver {
  return {
    resolveModuleIds() {
      return ['~react-pages', 'virtual:generated-pages-react']
    },
    resolveExtensions() {
      return ['tsx', 'jsx', 'ts', 'js']
    },
    async resolveRoutes(ctx) {
      return resolveReactRoutes(ctx)
    },
    async getComputedRoutes(ctx) {
      return computeReactRoutes(ctx)
    },
    stringify: {
      component: path => `React.createElement(${path})`,
      dynamicImport: path => `React.lazy(() => import(${JSON.stringify(path)}))`,
      final: code => `import React from "react";\n${code}`,
    },
  }
}
