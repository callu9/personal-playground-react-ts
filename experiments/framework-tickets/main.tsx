import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ExperimentFrame, ExperimentPage, ExperimentSection, ExperimentWorkbench } from '../shared/ExperimentPage'
import { appPath, frameworkLabels, frameworks, pageSizeOptions, rowOptions, variants, type Framework } from './shared/contract'
import { FrameworkConclusion, FrameworkDecision, FrameworkFinding, FrameworkOptions, FrameworkResults, ReactPatterns } from './Results'
import styles from './framework-tickets.module.css'

function Lab() {
  const [framework, setFramework] = useState<Framework>('react')
  const [rows, setRows] = useState<number>(rowOptions[0])
  const [pageSize, setPageSize] = useState<number>(pageSizeOptions[0])
  const [variant, setVariant] = useState('')
  const href = appPath(framework, { rows, pageSize, variant: variant || null })
  return (
    <ExperimentPage
      experiment="framework-tickets"
      summary={{
        problem: 'React로 익힌 습관을 Vue와 Angular로 옮기면 무엇이 그대로 되고 무엇이 조용히 틀어지며, 런타임은 얼마나 달라질까?',
        finding: <FrameworkFinding />,
        decision: <FrameworkDecision />,
      }}
      sourceAnalysis={<ReactPatterns />}
    >
      <ExperimentSection id="options">
        <FrameworkOptions />
      </ExperimentSection>
      <ExperimentSection id="playground" description="같은 티켓 처리 화면을 세 프레임워크로 열 수 있습니다. Variant를 고르면 React 습관을 그대로 옮긴 코드가 열립니다. 답변에 #fail을 넣고 저장하면 모의 서버가 실패를 돌려줘 되돌리기를 확인할 수 있습니다.">
        <ExperimentWorkbench>
          <section className={styles.controls} aria-label="Screen settings" lang="en">
            <label>Framework
              <select value={framework} onChange={(event) => { setFramework(event.target.value as Framework); setVariant('') }}>
                {frameworks.map((value) => <option key={value} value={value}>{frameworkLabels[value]}</option>)}
              </select>
            </label>
            <label>Variant
              <select value={variant} onChange={(event) => setVariant(event.target.value)}>
                <option value="">Idiomatic</option>
                {Object.entries(variants[framework]).map(([value, { label }]) => <option key={value} value={value} lang="ko">{label}</option>)}
              </select>
            </label>
            <label>Rows
              <select value={rows} onChange={(event) => setRows(Number(event.target.value))}>
                {rowOptions.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label>Page size
              <select value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>
                {pageSizeOptions.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
          </section>
          <ExperimentFrame key={href} href={href} title={`${frameworkLabels[framework]} 티켓 처리 화면`} />
        </ExperimentWorkbench>
      </ExperimentSection>
      <ExperimentSection id="conclusion">
        <FrameworkConclusion />
      </ExperimentSection>
      <ExperimentSection id="verification">
        <FrameworkResults selected={framework} />
      </ExperimentSection>
    </ExperimentPage>
  )
}

createRoot(document.getElementById('root')!).render(<Lab />)
