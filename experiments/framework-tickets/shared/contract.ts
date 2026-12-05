// Experiment-level constants. No relative imports, so the Node measurement script can load it directly.
export const experimentPath = '/experiments/framework-tickets/'
export const apiPrefix = '/api/framework-tickets'
export const listDelayMs = 150
export const saveDelayMs = 400
// A reply containing this token makes the mock API reject the save, to exercise the rollback.
export const failToken = '#fail'

export const frameworks = ['react', 'vue', 'angular'] as const
export type Framework = (typeof frameworks)[number]
export const frameworkLabels: Record<Framework, string> = { react: 'React', vue: 'Vue', angular: 'Angular' }

// `habit` reproduces a React habit that misbehaves in that framework; `alternative` is a comparison build.
export const variants: Record<Framework, Record<string, { kind: 'habit' | 'alternative'; label: string }>> = {
  react: {
    memo: { kind: 'alternative', label: '행을 memo로 감싸고 콜백을 고정' },
  },
  vue: {
    'store-destructure': { kind: 'habit', label: 'Pinia store를 구조분해해서 읽기' },
    'string-href': { kind: 'alternative', label: '행 링크 대상을 href 문자열로 계산' },
  },
  angular: {
    'mutate-signal': { kind: 'habit', label: 'signal 안의 배열·객체를 제자리에서 수정' },
    'double-subscribe': { kind: 'habit', label: 'HttpClient Observable을 두 곳에서 구독' },
    'track-index': { kind: 'habit', label: '@for를 $index로 추적' },
    'linked-source': { kind: 'habit', label: 'linkedSignal을 id getter에 연결해 key처럼 쓰기' },
    'reuse-detail': { kind: 'habit', label: '@if로 상세를 그려 key 없이 재사용' },
  },
}

export const rowOptions = [100, 1000] as const
export const pageSizeOptions = [20, 1000] as const

export interface Conditions { rows: number; pageSize: number; variant: string | null }

export function readConditions(search: string, framework: Framework): Conditions {
  const params = new URLSearchParams(search)
  const rows = Number(params.get('rows'))
  const pageSize = Number(params.get('pageSize'))
  const variant = params.get('variant')
  return {
    rows: rowOptions.find((value) => value === rows) ?? rowOptions[0],
    pageSize: pageSizeOptions.find((value) => value === pageSize) ?? pageSizeOptions[0],
    variant: variant && variant in variants[framework] ? variant : null,
  }
}

export const appPath = (framework: Framework, conditions: Partial<Record<keyof Conditions, string | number | null>> = {}) => {
  const params = new URLSearchParams(Object.entries(conditions).flatMap(([key, value]) => value == null ? [] : [[key, String(value)]]))
  return `${experimentPath}${framework}/${params.size ? `?${params}` : ''}`
}
