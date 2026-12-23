const repository = 'https://github.com/callu9/personal-playground-react-ts'
const documentRef = 'main'

export function repositoryPath(path: string, view: 'blob' | 'tree' = 'blob') {
  return `${repository}/${view}/${documentRef}/${path}`
}

export const projectDocuments = {
  contents: repositoryPath('README.md'),
  guide: repositoryPath('AGENTS.md'),
}

export const siteName = '프론트엔드 트레이드오프 실험실'

// The one place an experiment is named: the screen title, the tab title, the experiment list and the README table use these.
export const experimentNames = {
  'brand-theme': '브랜드 테마 스타일링',
  'chart-loading': '차트 지연 로딩',
  'dashboard-refresh': '대시보드 실시간 갱신',
  'design-system-packages': '모노레포와 멀티레포의 UI 패키지',
  'framework-tickets': 'React 습관과 Vue·Angular',
  'job-status': '작업 상태 조회',
  'jonbeo-msw': 'MSW 준비와 첫 화면',
  'state-subscription': '전역 상태 구독과 INP',
} as const

export type Experiment = keyof typeof experimentNames

// The start screen (index.html) labels each card with the same group title, and the experiment list follows this order.
export const experimentGroups: readonly { title: string; experiments: readonly Experiment[] }[] = [
  { title: '스타일과 디자인시스템', experiments: ['brand-theme', 'design-system-packages'] },
  { title: '로딩과 렌더링 성능', experiments: ['chart-loading', 'jonbeo-msw', 'state-subscription'] },
  { title: '서버 데이터 갱신', experiments: ['dashboard-refresh', 'job-status'] },
  { title: '프레임워크', experiments: ['framework-tickets'] },
]

export function documentsFor(experiment: Experiment) {
  const directory = `docs/experiments/${experiment}`
  return {
    guide: repositoryPath(`${directory}/README.md`),
    report: repositoryPath(`${directory}/results.md`),
    evidence: repositoryPath(`${directory}/evidence`, 'tree'),
  }
}

/** A link to the section of results.md that holds the full table behind a number shown on screen. */
export function reportSection(experiment: Experiment, anchor: string) {
  return `${documentsFor(experiment).report}#${anchor}`
}
