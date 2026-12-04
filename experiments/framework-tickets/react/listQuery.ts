import { useSyncExternalStore } from 'react'
import { changeQuery, parseQuery, queryParams, type ListQuery } from '../shared/tickets'

const subscribe = (onChange: () => void) => {
  window.addEventListener('popstate', onChange)
  return () => window.removeEventListener('popstate', onChange)
}

const readQuery = (search: string) => {
  const params = new URLSearchParams(search)
  return parseQuery((name) => params.get(name))
}

// Keeps parameters this screen does not own (rows, pageSize, variant).
export function hrefFor(query: ListQuery) {
  const params = new URLSearchParams(window.location.search)
  for (const [key, value] of Object.entries(queryParams(query))) {
    if (value === null) params.delete(key)
    else params.set(key, value)
  }
  return `?${params}`
}

export function navigate(change: Partial<ListQuery>, mode: 'push' | 'replace' = 'push') {
  const next = hrefFor(changeQuery(readQuery(window.location.search), change))
  // Routers skip a navigation to the current URL; without this, clicking the open ticket again adds a history entry.
  if (next === (window.location.search || '?')) return
  if (mode === 'push') history.pushState(null, '', next)
  else history.replaceState(null, '', next)
  dispatchEvent(new PopStateEvent('popstate'))
}

export function useListQuery() {
  return readQuery(useSyncExternalStore(subscribe, () => window.location.search))
}
