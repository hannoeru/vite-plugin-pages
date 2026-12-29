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

export interface SolidRouteBase {
  rawRoute: string
  path: string
  children?: SolidRouteBase[]
  component?: string
  element?: string
}

export interface SolidRoute extends Omit<Optional<SolidRouteBase, 'rawRoute' | 'path'>, 'children'> {
  children?: SolidRoute[]
}

function prepareRoutes(
  options: ResolvedOptions,
  routes: SolidRoute[],
) {
  return prepareRouteTree(routes, options.extendRoute, {
    beforeChildren(route) {
      const pathless = !route.path
      if (!route.children)
        return

      if (!pathless && !route.children.some(child => isEmptyRoutePath(child.path) || child.path === '*'))
        route.children.push({ path: '' })
    },
  })
}

async function computeSolidRoutes(ctx: PageContext): Promise<SolidRoute[]> {
  const { routeStyle, caseSensitive } = ctx.options
  const routes = buildDirectoryRouteTree(getSortedPageRoutes(ctx), ({ page, rawRoute, isLeaf, node }) => {
    const route: SolidRouteBase = {
      path: buildDirectoryRoutePath(node, routeStyle, caseSensitive) || '',
      rawRoute,
    }

    if (isLeaf) {
      const component = ctx.getImportPath(page.path)
      route.element = component
      route.component = component
    }

    return route
  })

  let finalRoutes = prepareRoutes(ctx.options, liftDirectoryRoutes(routes))
  finalRoutes = (await ctx.options.onRoutesGenerated?.(finalRoutes)) || finalRoutes
  return finalRoutes
}

async function resolveSolidRoutes(ctx: PageContext) {
  const finalRoutes = await computeSolidRoutes(ctx)
  let client = generateClientCode(finalRoutes, ctx.options)
  client = (await ctx.options.onClientGenerated?.(client)) || client
  return client
}

export function solidResolver(): PageResolver {
  return {
    resolveModuleIds() {
      return ['~solid-pages']
    },
    resolveExtensions() {
      return ['tsx', 'jsx', 'ts', 'js']
    },
    async resolveRoutes(ctx) {
      return resolveSolidRoutes(ctx)
    },
    async getComputedRoutes(ctx) {
      return computeSolidRoutes(ctx)
    },
    stringify: {
      dynamicImport: path => `Solid.lazy(() => import(${JSON.stringify(path)}))`,
      final: code => `import * as Solid from "solid-js";\n${code}`,
    },
  }
}
