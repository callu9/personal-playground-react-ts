import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { documentsFor, experimentGroups, experimentNames, projectDocuments, siteName, type Experiment } from './experiment-documents'
import './tokens.css'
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

const order = experimentGroups.flatMap((group) => group.experiments)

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
  const group = experimentGroups.find(({ experiments }) => experiments.includes(experiment))!
  const position = order.indexOf(experiment)
  const previous = order[position - 1]
  const next = order[position + 1]
  useLayoutEffect(() => {
    document.title = `${name} · ${siteName}`
    // A direct fragment can be resolved only after React has mounted its target.
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }, [name])
  const [reading, pageEnd] = useReadingSection()
  const sectionList = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const list = sectionList.current!
    const current = list.querySelector<HTMLElement>('[aria-current]')
    // On a phone the strip scrolls sideways; this moves only the strip, where scrollIntoView would also interrupt the page's scroll.
    if (current) list.scrollTo({ left: current.offsetLeft - list.offsetLeft - (list.clientWidth - current.offsetWidth) / 2 })
  }, [reading])

  return (
    <div className={styles.page} lang="ko">
      <nav className={styles.experiments} aria-label="실험 이동">
        <a href="/" className={styles.home}>{siteName}</a>
        <ul>
          {previous && <li><a href={`/experiments/${previous}/`} rel="prev"><span aria-hidden="true">←</span>이전: {experimentNames[previous]}</a></li>}
          {next && <li><a href={`/experiments/${next}/`} rel="next">다음: {experimentNames[next]}<span aria-hidden="true">→</span></a></li>}
        </ul>
      </nav>
      <main className={styles.content}>
        <header className={styles.header}>
          <p className={styles.group}>{group.title}</p>
          <h1>{name}</h1>
          <section className={styles.summary} aria-labelledby="experiment-summary-title">
            <h2 id="experiment-summary-title">실험 요약</h2>
            <dl>
              <div><dt>문제</dt><dd>{summary.problem}</dd></div>
              <div><dt>확인한 결과</dt><dd>{summary.finding}</dd></div>
              <div><dt>판단</dt><dd>{summary.decision}</dd></div>
            </dl>
          </section>
        </header>
        <nav className={styles.sections} aria-label="이 페이지에서">
          <ul ref={sectionList}>
            {Object.entries(sections).map(([id, label]) => <li key={id}><a href={`#${id}`} aria-current={id === reading || undefined}>{label}</a></li>)}
          </ul>
        </nav>
        <ExperimentSection id="situation">
          <p className={styles.lead}>{situation}</p>
          {/* Documents link to this id, so it stays while the analysis sits inside 상황. */}
          {sourceAnalysis && <div id="source-analysis" className={styles.anchor}>{sourceAnalysis}</div>}
        </ExperimentSection>
        <ExperimentSection id="options">{options}</ExperimentSection>
        <ExperimentSection id="playground">
          {/* role keeps the list semantics that list-style: none removes in Safari. */}
          <ol className={styles.steps} role="list" aria-label="조작 순서">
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
      <nav className={styles.allExperiments} aria-labelledby="all-experiments-title">
        <h2 id="all-experiments-title">모든 실험</h2>
        <ul>
          {experimentGroups.map(({ title, experiments }) => (
            <li key={title}>
              <h3>{title}</h3>
              <ul>
                {experiments.map((id) => (
                  <li key={id}><a href={`/experiments/${id}/`} aria-current={id === experiment ? 'page' : undefined}>{experimentNames[id]}</a></li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </nav>
      <div ref={pageEnd} className={styles.pageEnd} />
    </div>
  )
}

/** The section the reader is in, for the sticky section links. */
function useReadingSection() {
  const [reading, setReading] = useState<Section>()
  const pageEnd = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const ids = Object.keys(sections) as Section[]
    const showing = new Set<Element>()
    const isShowing = (id: Section) => showing.has(document.getElementById(id)!)
    // The section being read is the first one showing below the sticky strip. At the page end the last sections
    // cannot reach the top, so the one the reader jumped to counts while its heading is on screen, or else the last one.
    const update = () => setReading(showing.has(pageEnd.current!)
      ? ids.find((id) => `#${id}` === location.hash && isShowing(id) && document.getElementById(id)!.getBoundingClientRect().top >= 0) ?? ids.at(-1)
      : ids.find(isShowing))
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) showing[isIntersecting ? 'add' : 'delete'](target)
      update()
    }, { rootMargin: '-64px 0px 0px' })
    for (const id of ids) observer.observe(document.getElementById(id)!)
    observer.observe(pageEnd.current!)
    // A jump between two sections that both show at the page end moves nothing the observer sees.
    addEventListener('hashchange', update)
    return () => { observer.disconnect(); removeEventListener('hashchange', update) }
  }, [])
  return [reading, pageEnd] as const
}

/** Briefly tints a value inside the returned ref's element when its text changes, so the reader sees what an action changed. */
export function useFlash<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new MutationObserver((mutations) => {
      const changed = new Set(mutations.map(({ target }) => (target instanceof Element ? target : target.parentElement)))
      for (const element of changed) {
        // Only an element that holds text alone is a value; a container that gained children is not.
        if (element?.childElementCount === 0) element.animate([{ backgroundColor: 'var(--experiment-flash)' }, { backgroundColor: 'transparent' }], { duration: 700, easing: 'ease-out' })
      }
    })
    observer.observe(ref.current!, { subtree: true, childList: true, characterData: true })
    return () => observer.disconnect()
  }, [])
  return ref
}

function ExperimentSection({ id, children }: { id: Section; children: ReactNode }) {
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-section-title`}>
      <h2 id={`${id}-section-title`}>{sections[id]}</h2>
      {children}
    </section>
  )
}

/** The candidates, or with a `title` one axis of them, each with what sets it apart. */
export function ExperimentOptions({ title, items }: { title?: string; items: readonly { label: ReactNode; description: ReactNode }[] }) {
  return (
    <>
      {title && <h3 className={styles.optionsTitle}>{title}</h3>}
      <dl className={styles.options}>
        {items.map(({ label, description }, index) => (
          <div key={index}>
            <dt>{label}</dt>
            <dd>{description}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}

/** Under 선택지: the code that differs between candidates, closed until asked for so the Playground stays near the top. */
export function ExperimentCode({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className={styles.code}>
      <summary>{summary}</summary>
      {children}
    </details>
  )
}

/** Excerpts to read against each other: side by side on a wide screen, stacked on a phone. A child that wraps several excerpts keeps them in one column. */
export function CodeGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={styles.codeGroup} role="group" aria-label={title}>
      <h3>{title}</h3>
      <div className={styles.codeGrid}>{children}</div>
    </div>
  )
}

/** `href` points at the lines the code was taken from, and `file` is the link's text. An elided part is written as `…`. */
export function CodeExcerpt({ label, href, file, code }: { label: ReactNode; href: string; file: string; code: string }) {
  return (
    <figure className={styles.excerpt}>
      <figcaption>{label} <a href={href}>{file}</a></figcaption>
      <pre><code>{code}</code></pre>
    </figure>
  )
}

export function ExperimentWorkbench({ children }: { children: ReactNode }) {
  return <div className={styles.workbench}>{children}</div>
}

/** A table that stays a table on a wide screen and turns each row into a labelled block on a phone. `head` is the column that names the row. */
export function ExperimentTable({ title, label = title, columns, rows, head = 0 }: {
  /** Shown as a heading; `label` alone names the table without one. */
  title?: string
  label?: string
  columns: readonly string[]
  rows: readonly (readonly ReactNode[])[]
  head?: number
}) {
  // Explicit roles keep the table semantics when the phone layout changes `display`.
  return (
    <>
      {title && <h3 className={styles.tableTitle}>{title}</h3>}
      <table role="table" className={styles.table} aria-label={label}>
        <thead role="rowgroup"><tr role="row">{columns.map((column) => <th key={column} role="columnheader" scope="col">{column}</th>)}</tr></thead>
        <tbody role="rowgroup">
          {rows.map((cells, index) => (
            <tr key={index} role="row">
              {cells.map((cell, column) => column === head
                ? <th key={column} role="rowheader" scope="row">{cell}</th>
                : <td key={column} role="cell" data-label={columns[column]}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

/**
 * The result of an experiment in one table: a candidate per row, a metric or a condition per column, and above it what every cell was measured under.
 * A number gets a bar on its column's scale, where lower is better; anything else is shown as it is.
 */
export function ExperimentComparison({ title, label = title, conditions, columns, rows, source }: {
  /** Shown as a heading where a screen has more than one comparison; `label` alone names the table without one. */
  title?: string
  label?: string
  /** What was held the same for every cell. */
  conditions: readonly ReactNode[]
  columns: readonly {
    title: string
    /** The definition of the metric, or the condition this column was measured under. */
    detail?: ReactNode
    unit?: string
    /** Colours the lowest value: set it only where the measurement separates that candidate from the rest. */
    best?: boolean
    /** Drops the bars, for counts small enough to read as numbers. */
    plain?: boolean
    /** The reason behind the numbers, where they do not show it themselves. */
    note?: ReactNode
    /** Set where a column is a condition the Playground can be set to: the current row's cell in it is marked. */
    current?: boolean
  }[]
  /** `current` marks the candidate the Playground is set to. */
  rows: readonly { label: ReactNode; current?: boolean; values: readonly ReactNode[] }[]
  /** Where the full table is. */
  source?: ReactNode
}) {
  const numbers = (column: number) => rows.map((row) => row.values[column]).filter((value) => typeof value === 'number')
  const table = useRef<HTMLTableElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setSeen(true); observer.disconnect() } }, { threshold: .2 })
    observer.observe(table.current!)
    return () => observer.disconnect()
  }, [])
  return (
    <div className={styles.comparison}>
      {title && <h3 className={styles.tableTitle}>{title}</h3>}
      <dl className={styles.conditions}>
        <dt>측정 조건</dt>
        {conditions.map((condition, index) => <dd key={index}>{condition}</dd>)}
        <dd className={styles.lower}>숫자는 낮을수록 좋음</dd>
      </dl>
      {/* Four values do not fit side by side on a phone: there they wrap two to a line, each under its column's name. */}
      <table ref={table} role="table" aria-label={label} data-seen={seen || undefined} data-wrapped={columns.length > 3 || undefined} style={{ '--columns': columns.length > 3 ? 2 : columns.length } as CSSProperties}>
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">후보</th>
            {columns.map(({ title, detail }) => <th key={title} role="columnheader" scope="col">{title}{detail && <small>{detail}</small>}</th>)}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map(({ label, current, values }, index) => (
            <tr key={index} role="row" aria-current={current || undefined}>
              <th role="rowheader" scope="row">{label}{current && <span className={styles.chosen}>Playground에 띄운 후보</span>}</th>
              {columns.map(({ title, unit, best, plain, current: chosen }, column) => {
                const value = values[column]
                const cell = { role: 'cell', 'data-label': title, 'aria-current': (current && chosen) || undefined } as const
                if (typeof value !== 'number') return <td key={title} {...cell}>{value}</td>
                const all = numbers(column)
                const max = Math.max(...all, 0)
                return (
                  <td key={title} {...cell} data-best={(best && value === Math.min(...all)) || undefined}>
                    <span className={styles.value}>{number.format(value)}{unit && <small> {unit}</small>}</span>
                    {/* The number carries the value; the bar itself is decoration. */}
                    {!plain && <span className={styles.bar} aria-hidden="true"><span style={{ inlineSize: max ? `${(value / max) * 100}%` : 0 }} /></span>}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
        {columns.some(({ note }) => note) && (
          <tfoot role="rowgroup">
            <tr role="row">
              <th role="rowheader" scope="row">이유</th>
              {columns.map(({ title, note }) => <td key={title} role="cell" data-label={title}>{note}</td>)}
            </tr>
          </tfoot>
        )}
      </table>
      {source && <p className={styles.source}>{source}</p>}
    </div>
  )
}

const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 })

export function ExperimentCriteria({ rows }: { rows: readonly { when: ReactNode; choose: ReactNode; cost: ReactNode }[] }) {
  return <ExperimentTable label="선택 기준" columns={['조건', '고를 것', '감수할 것']} head={1} rows={rows.map(({ when, choose, cost }) => [when, choose, cost])} />
}

export function ExperimentFrame({ href, title }: { href: string; title: string }) {
  return (
    <div className={styles.frame}>
      <div><a href={href}>Playground 전체 화면 열기 <span aria-hidden="true">↗</span></a></div>
      <iframe src={href} title={title} />
    </div>
  )
}
