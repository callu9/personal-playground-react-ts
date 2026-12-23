import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ExperimentFrame, ExperimentPage, ExperimentWorkbench } from '../shared/ExperimentPage'
import { appPath, frameworkLabels, frameworks, pageSizeOptions, rowOptions, saveDelayMs, variants, type Framework } from './shared/contract'
import { FrameworkCriteria, FrameworkOptions, FrameworkResults, frameworkLimits, ReactPatterns } from './Results'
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
        problem: 'React로 익힌 습관을 Vue와 Angular로 옮기면 무엇이 그대로 되고 무엇이 에러 없이 잘못 동작할까?',
        finding: <>페이지를 나눈 화면에서는 세 프레임워크 모두 입력 반응이 <strong>64 ms</strong> 이하였습니다. React 습관을 그대로 옮긴 변형 여섯 개는 에러 없이 잘못 동작했습니다.</>,
        decision: <>라우터·폼·HTTP까지 프레임워크가 정해 주길 원하면 <strong>Angular</strong>를, 컴포넌트를 React와 비슷한 코드 양으로 옮기려면 <strong>Vue</strong>를 고릅니다. 둘 다 필요 없으면 React를 그대로 씁니다.</>,
      }}
      situation="React만 써 온 개발자가 티켓 처리 화면을 Vue나 Angular로 다시 만듭니다. 손에 익은 패턴을 그대로 옮겨도 되는 곳과, idiomatic(그 프레임워크에서 흔히 권하는 방식을 따른) 코드로 바꿔야 하는 곳을 가려야 합니다."
      sourceAnalysis={<ReactPatterns />}
      options={<FrameworkOptions />}
      playground={{
        steps: [
          <><strong>Vue</strong>에서 변형 <strong>{variants.vue['store-destructure'].label}</strong>를 고르고 화면의 <strong>촘촘하게 보기</strong>를 누릅니다. 버튼은 눌렸다고 표시되지만 표 간격은 그대로입니다.</>,
          <><strong>Angular</strong>를 ‘변형 없음’으로 두고 티켓을 열어 상태를 바꾼 뒤, 답변에 <code>#fail</code>을 넣고 저장합니다. 목록이 먼저 바뀌었다가 {saveDelayMs} ms 뒤 되돌아가고 답변은 남습니다.</>,
          <>변형 <strong>{variants.angular['mutate-signal'].label}</strong>을 고르고 같은 저장을 반복합니다. 저장 중에는 목록이 바뀌지 않고, 실패한 뒤에 바뀐 값이 남습니다.</>,
        ],
        children: (
          <ExperimentWorkbench>
            <section className={styles.controls} aria-label="화면 설정">
              <label>프레임워크
                <select value={framework} onChange={(event) => { setFramework(event.target.value as Framework); setVariant('') }}>
                  {frameworks.map((value) => <option key={value} value={value}>{frameworkLabels[value]}</option>)}
                </select>
              </label>
              <label>변형
                <select value={variant} onChange={(event) => setVariant(event.target.value)}>
                  <option value="">변형 없음</option>
                  {Object.entries(variants[framework]).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label>티켓 수
                <select value={rows} onChange={(event) => setRows(Number(event.target.value))}>
                  {rowOptions.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <label>페이지 크기
                <select value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>
                  {pageSizeOptions.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
            </section>
            <ExperimentFrame key={href} href={href} title={`${frameworkLabels[framework]} 티켓 처리 화면`} />
          </ExperimentWorkbench>
        ),
      }}
      results={<FrameworkResults selected={framework} />}
      criteria={<FrameworkCriteria />}
      limits={frameworkLimits}
    />
  )
}

createRoot(document.getElementById('root')!).render(<Lab />)
