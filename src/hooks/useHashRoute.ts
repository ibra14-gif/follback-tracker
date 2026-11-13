import { useMemo, useSyncExternalStore } from 'react'

/**
 * Minimal hash router. Hash URLs (#/accounts?tab=mutual) work on any static
 * host without server rewrites and need no extra dependency.
 */
export const ROUTE_IDS = ['dashboard', 'accounts', 'history', 'compare', 'settings'] as const
export type RouteId = (typeof ROUTE_IDS)[number]

export interface Route {
  id: RouteId
  params: URLSearchParams
}

export type RouteParams = Record<string, string>

function isRouteId(value: string): value is RouteId {
  return (ROUTE_IDS as readonly string[]).includes(value)
}

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '')
  const [path = '', query = ''] = raw.split('?')
  const id = isRouteId(path) ? path : 'dashboard'
  return { id, params: new URLSearchParams(query) }
}

export function buildHref(id: RouteId, params?: RouteParams): string {
  const query = params ? new URLSearchParams(params).toString() : ''
  return `#/${id}${query ? `?${query}` : ''}`
}

export function navigate(id: RouteId, params?: RouteParams): void {
  window.location.hash = buildHref(id, params)
}

function subscribe(callback: () => void): () => void {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}

const getHash = () => window.location.hash
const getServerHash = () => ''

export function useHashRoute(): Route {
  const hash = useSyncExternalStore(subscribe, getHash, getServerHash)
  return useMemo(() => parseHash(hash), [hash])
}
