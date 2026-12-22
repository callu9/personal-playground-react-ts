const repository = 'https://github.com/callu9/personal-playground-react-ts'
const documentRef = 'main'

export function repositoryPath(path: string, view: 'blob' | 'tree' = 'blob') {
  return `${repository}/${view}/${documentRef}/${path}`
}

export const projectDocuments = {
  contents: repositoryPath('README.md'),
  guide: repositoryPath('AGENTS.md'),
}

export const experimentTitles = {
  'brand-theme': { label: 'Brand style runtime', title: 'Brand style runtime' },
  'chart-loading': { label: 'Chart loading', title: 'Chart loading strategies' },
  'dashboard-refresh': { label: 'Dashboard auto refresh', title: 'Dashboard auto refresh' },
  'design-system-packages': { label: 'Design system', title: 'Design system packages: monorepo and multirepo' },
  'framework-tickets': { label: 'Vue and Angular', title: 'React habits in Vue and Angular' },
  'job-status': { label: 'Job status polling', title: 'Job status polling' },
  'jonbeo-msw': { label: 'Jonbeo MSW performance', title: 'Jonbeo MSW performance lab' },
  'state-subscription': { label: 'State subscription and INP', title: 'State subscription and INP' },
} as const

export type Experiment = keyof typeof experimentTitles

export function documentsFor(experiment: Experiment) {
  const directory = `docs/experiments/${experiment}`
  return {
    guide: repositoryPath(`${directory}/README.md`),
    report: repositoryPath(`${directory}/results.md`),
    evidence: repositoryPath(`${directory}/evidence`, 'tree'),
  }
}

export const brandBuildReport = repositoryPath('docs/experiments/brand-theme/build-runtime.md')
