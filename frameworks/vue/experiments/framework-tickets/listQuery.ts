import { changeQuery, parseQuery, queryParams, type ListQuery } from '@shared/tickets'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

export function useListQuery() {
  const route = useRoute()
  const router = useRouter()
  const query = computed(() => parseQuery((name) => {
    const value = route.query[name]
    return typeof value === 'string' ? value : null
  }))
  // vue-router keeps a bare `?key` for null, so a default becomes undefined to drop it.
  const locationFor = (change: Partial<ListQuery>) => ({
    query: {
      ...route.query,
      ...Object.fromEntries(Object.entries(queryParams(changeQuery(query.value, change))).map(([key, value]) => [key, value ?? undefined])),
    },
  })
  const navigate = (change: Partial<ListQuery>, mode: 'push' | 'replace' = 'push') => router[mode](locationFor(change))
  // v-model target bound to one URL parameter.
  const field = <K extends keyof ListQuery>(key: K, mode: 'push' | 'replace' = 'push') => computed<ListQuery[K]>({
    get: () => query.value[key],
    set: (value) => { navigate({ [key]: value }, mode) },
  })
  return { query, locationFor, navigate, field }
}
