import { useLayoutEffect, type ReactNode } from 'react'
import { documentsFor, experimentNames, projectDocuments, siteName, type Experiment } from './experiment-documents'
import styles from './experiment-page.module.css'

// The order of this map is the order every experiment screen follows (AGENTS.md, "독자와 페이지 틀").
const sections = {
  situation: '상황',
  options: '선택지',
  playground: '직접 해보기',
  verification: '결과',
  conclusion: '선택 기준',
  limits: '한계와 문서',
} as const

type Section = keyof typeof sections

export function ExperimentPage({ experiment, summary, situation, sourceAnalysis, options, playground, results, criteria, limits }: {
  experiment: Experiment
  summary: { problem: ReactNode; finding: ReactNode; decision: ReactNode }
  situation: ReactNode
  /** Analysis of the existing code an experiment started from. */
  sourceAnalysis?: ReactNode
  options: ReactNode
  /** `steps` tells the reader what to operate and what to watch: three at most. */
  playground: { steps: readonly ReactNode[]; children: ReactNode }
  results: ReactNode
  criteria: ReactNode
  limits: readonly ReactNode[]
}) {
  const documents = documentsFor(experiment)
  const name = experimentNames[experiment]
  useLayoutEffect(() => {
    document.title = `${name} · ${siteName}`
    // The experiment list is one scrollable row on a phone, so the current entry can start off screen.
    document.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
    // A direct fragment can be resolved only after React has mounted its target.
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }, [name])

  return (
    <div className={styles.page} lang="ko">
      <nav className={styles.experiments} aria-label="실험 이동">
        <a href="/" className={styles.home}>{siteName}</a>
        <ul>
          {Object.entries(experimentNames).map(([id, label]) => (
            <li key={id}>
              <a href={`/experiments/${id}/`} aria-current={id === experiment ? 'page' : undefined}>{label}</a>
            </li>
          ))}
        </ul>
      </nav>
      <main className={styles.content}>
        <header className={styles.header}>
          <h1>{name}</h1>
          <section className={styles.summary} aria-labelledby="experiment-summary-title">
            <h2 id="experiment-summary-title">실험 요약</h2>
            <dl>
              <div><dt>문제</dt><dd>{summary.problem}</dd></div>
              <div><dt>확인한 결과</dt><dd>{summary.finding}</dd></div>
              <div><dt>판단</dt><dd>{summary.decision}</dd></div>
            </dl>
          </section>
          <nav className={styles.sections} aria-label="이 페이지에서">
            <ul>
              {Object.entries(sections).map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}
            </ul>
          </nav>
        </header>
        <ExperimentSection id="situation">
          <p className={styles.lead}>{situation}</p>
          {/* Documents link to this id, so it stays while the analysis sits inside 상황. */}
          {sourceAnalysis && <div id="source-analysis" className={styles.anchor}>{sourceAnalysis}</div>}
        </ExperimentSection>
        <ExperimentSection id="options">{options}</ExperimentSection>
        <ExperimentSection id="playground">
          <ol className={styles.steps}>
            {playground.steps.map((step, index) => <li key={index}>{step}</li>)}
          </ol>
          {playground.children}
        </ExperimentSection>
        <ExperimentSection id="verification">{results}</ExperimentSection>
        <ExperimentSection id="conclusion">{criteria}</ExperimentSection>
        <ExperimentSection id="limits">
          <ul className={styles.limits}>
            {limits.map((limit, index) => <li key={index}>{limit}</li>)}
          </ul>
          <nav className={styles.documents} aria-label="실험 문서">
            <ul>
              <li><a href={documents.guide}>실험 지침</a></li>
              <li><a href={documents.report}>결과 보고서</a></li>
              <li><a href={documents.evidence}>측정 원본</a></li>
              <li><a href={projectDocuments.guide}>프로젝트 공통 지침</a></li>
            </ul>
          </nav>
        </ExperimentSection>
      </main>
    </div>
  )
}

function ExperimentSection({ id, children }: { id: Section; children: ReactNode }) {
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-section-title`}>
      <h2 id={`${id}-section-title`}>{sections[id]}</h2>
      {children}
    </section>
  )
}

export function ExperimentOptions({ items }: { items: readonly { label: ReactNode; description: ReactNode }[] }) {
  return (
    <dl className={styles.options}>
      {items.map(({ label, description }, index) => (
        <div key={index}>
          <dt>{label}</dt>
          <dd>{description}</dd>
        </div>
      ))}
    </dl>
  )
}

export function ExperimentWorkbench({ children }: { children: ReactNode }) {
  return <div className={styles.workbench}>{children}</div>
}

export function ExperimentTable({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className={styles.tableHint}>좁은 화면에서는 표를 가로로 스크롤할 수 있습니다.</p>
      <div className={styles.tableViewport} role="region" aria-label={`${label} 스크롤 영역`} tabIndex={0}>
        <table className={styles.table} aria-label={label}>{children}</table>
      </div>
    </div>
  )
}

/** One metric across the candidates. Bars share one scale, so `value` must be in `unit` for every item. */
export function ExperimentBars({ title, unit, note, items }: {
  title: string
  unit: string
  note?: ReactNode
  items: readonly { label: ReactNode; value: number; current?: boolean }[]
}) {
  const max = Math.max(...items.map((item) => item.value), 0)
  return (
    <figure className={styles.bars}>
      <figcaption>{title}</figcaption>
      <ul>
        {items.map(({ label, value, current }, index) => (
          <li key={index} aria-current={current || undefined}>
            <span>{label}</span>
            {/* The number beside the bar carries the value; the bar itself is decoration. */}
            <span className={styles.bar} aria-hidden="true"><span style={{ inlineSize: max ? `${(value / max) * 100}%` : 0 }} /></span>
            <span className={styles.barValue}>{barNumber.format(value)} {unit}</span>
          </li>
        ))}
      </ul>
      {note && <p>{note}</p>}
    </figure>
  )
}

const barNumber = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 })

export function ExperimentCriteria({ rows }: { rows: readonly { when: ReactNode; choose: ReactNode; cost: ReactNode }[] }) {
  return (
    <ExperimentTable label="선택 기준">
      <thead><tr><th scope="col">조건</th><th scope="col">고를 것</th><th scope="col">감수할 것</th></tr></thead>
      <tbody>
        {rows.map(({ when, choose, cost }, index) => (
          <tr key={index}><td>{when}</td><th scope="row">{choose}</th><td>{cost}</td></tr>
        ))}
      </tbody>
    </ExperimentTable>
  )
}

export function ExperimentFrame({ href, title }: { href: string; title: string }) {
  return (
    <div className={styles.frame}>
      <div><a href={href}>Playground 전체 화면 열기 <span aria-hidden="true">↗</span></a></div>
      <iframe src={href} title={title} />
    </div>
  )
}
