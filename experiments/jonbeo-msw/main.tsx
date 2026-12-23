import { memo, useEffect, useLayoutEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ExperimentBars, ExperimentCharts, ExperimentCriteria, ExperimentOptions, ExperimentPage, ExperimentWorkbench } from '../shared/ExperimentPage'
import { reportSection } from '../shared/experiment-documents'
import { labPath, portfolioPath, responseDelayMs, workerScope, type Holding, type Portfolio, type RequestPath, type Variant } from './contract'
import { mark, metrics } from './metrics'
import { OriginalAnalysis } from './OriginalAnalysis'
import { coldResults, originalResults } from './recorded'
import styles from './lab.module.css'

const params = new URLSearchParams(location.search)
const inWorkerScope = location.pathname.startsWith(workerScope)
const mode: RequestPath = inWorkerScope ? (params.get('mode') === 'mock' ? 'mock' : 'passthrough') : 'off'
const variant: Variant = params.get('variant') === 'gated' ? 'gated' : 'shell'
const labels = { off: 'MSW off', passthrough: 'MSW passthrough', mock: 'MSW mock' }
const renderingLabels = { gated: 'Wait for worker', shell: 'Render shell first' }
const paths = ['off', 'passthrough', 'mock'] as const
const number = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

function Controls() {
  const [path, setPath] = useState(mode)
  const action = (path === 'off' ? labPath : workerScope) + '#playground'
  return (
    <form className={styles.controls} action={action}>
      <label>요청 경로
        <select name="mode" value={path} onChange={(event) => setPath(event.target.value as RequestPath)}>
          {paths.map((key) => <option value={key} key={key}>{labels[key]}</option>)}
        </select>
      </label>
      <label>초기 렌더링
        <select name="variant" defaultValue={variant}>
          <option value="gated">{renderingLabels.gated}</option>
          <option value="shell">{renderingLabels.shell}</option>
        </select>
      </label>
      <button type="submit">적용</button>
    </form>
  )
}

const PortfolioChart = memo(function PortfolioChart({ holdings }: { holdings: Holding[] }) {
  const positions = holdings.map(({ code, name, shares, price }) => ({ code, name, value: shares * price }))
    .sort((a, b) => b.value - a.value)
  const maxValue = positions[0]?.value ?? 0
  const total = positions.reduce((sum, position) => sum + position.value, 0)

  return (
    <figure className={styles.chart} aria-labelledby="portfolio-chart-title" aria-describedby="portfolio-chart-note">
      <figcaption className={styles.chartCaption}>
        <div>
          <h4 id="portfolio-chart-title">보유 종목 평가액</h4>
          <strong>{number.format(total)}</strong>
        </div>
        <p id="portfolio-chart-note">수량 × 단가 · 평가액 순</p>
      </figcaption>
      <ul className={styles.chartList}>
        {positions.map(({ code, name, value }) => (
          <li key={code}>
            <span className={styles.chartCode} title={name}>{code}</span>
            <span className={styles.chartTrack} aria-hidden="true">
              <span style={{ width: maxValue > 0 ? `${value / maxValue * 100}%` : 0 }} />
            </span>
            <span className={styles.chartValue}>{number.format(value)}</span>
          </li>
        ))}
      </ul>
    </figure>
  )
})

function Holdings({ portfolio }: { portfolio: Portfolio | null }) {
  const [sorted, setSorted] = useState(false)
  useLayoutEffect(() => mark('shell'), [])
  useLayoutEffect(() => {
    if (portfolio) mark('data')
  }, [portfolio])

  const records = portfolio?.holdings ?? []
  const rows = sorted ? [...records].sort((a, b) => a.name.localeCompare(b.name)) : records
  return (
    <section className={styles.panel} aria-labelledby="holdings-title">
      <header className={styles.panelHeader}>
        <div>
          <h3 id="holdings-title">Holdings</h3>
          <p role="status">{portfolio ? rows.length + ' positions' : 'Loading portfolio…'}</p>
        </div>
        <button aria-pressed={sorted} onClick={() => setSorted(!sorted)}>
          Sort by name
        </button>
      </header>
      {portfolio && (
        <div className={styles.portfolioGrid}>
          <PortfolioChart holdings={portfolio.holdings} />
          <div className={styles.tableScroll} role="region" aria-label="종목 표 스크롤 영역" tabIndex={0}>
            <table aria-labelledby="holdings-title">
              <thead><tr><th scope="col">Symbol</th><th scope="col">Name</th><th scope="col">Shares</th><th scope="col">Price</th></tr></thead>
              <tbody>
                {rows.map(({ code, name, shares, price }) => (
                  <tr key={code}><th scope="row">{code}</th><td>{name}</td><td>{shares}</td><td>{number.format(price)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}

// Static page content stays outside App so data arriving does not re-render it inside the measured commit.
const seconds = (ms: number) => (ms / 1_000).toFixed(2)
const summary = {
  problem: '개발 서버에서 MSW(요청을 가로채 모의 응답을 주는 라이브러리) 워커가 준비될 때까지 화면 렌더링을 기다리게 해도 될까?',
  finding: <>원본 프로젝트(Jonbeo)의 개발 서버에서 워커 대기를 없애자 제목이 <strong>{seconds(originalResults.titleMs[0])}초 → {seconds(originalResults.titleMs[1])}초</strong>에 나타났습니다. 화면이 뜬 뒤의 클릭 반응은 나아지지 않았습니다.</>,
  decision: '워커 없이 그릴 수 있는 UI가 있으면 Render shell first를 고릅니다. 워커가 필요한 요청만 기다리게 합니다.',
}

const situation = <>개발 서버에서 MSW를 켜면, 워커가 준비되기 전에 화면을 그릴지 정해야 합니다. 개인 프로젝트 Jonbeo는 워커가 준비될 때까지 첫 화면 전체를 비워 두었습니다.</>

const options = (
  <>
    <ExperimentOptions items={[
      { label: renderingLabels.gated, description: '워커가 준비된 뒤에 보유 종목 영역과 정렬 버튼을 그립니다.' },
      { label: renderingLabels.shell, description: '빈 보유 종목 영역과 정렬 버튼을 먼저 그립니다. 데이터 요청은 똑같이 워커를 기다립니다.' },
    ]} />
    <p className={styles.note}>Playground의 요청 경로는 셋이며, 같은 7종목을 {responseDelayMs} ms 지연 설정으로 응답합니다.</p>
    <ExperimentOptions items={[
      { label: labels.off, description: '워커 없이 로컬 API를 호출합니다. 두 방식 모두 기다리지 않습니다.' },
      { label: labels.passthrough, description: '워커가 요청을 가로챈 뒤 같은 로컬 API로 그대로 보냅니다.' },
      { label: labels.mock, description: 'MSW 핸들러가 같은 본문으로 응답합니다.' },
    ]} />
  </>
)

const steps = [
  <><strong>{labels.mock}</strong>와 <strong>{renderingLabels.gated}</strong>를 고르고 적용을 누릅니다. 대기 문구가 사라진 뒤에야 <strong>Sort by name</strong> 버튼이 나타납니다.</>,
  <><strong>{renderingLabels.shell}</strong>로 바꾸고 적용합니다. 버튼과 빈 영역이 먼저 보이고 종목은 나중에 채워집니다.</>,
  <><strong>{labels.off}</strong>로 바꾸고 두 방식을 다시 비교합니다. 워커를 기다리지 않아 버튼이 처음부터 그려집니다.</>,
]

const results = (
  <>
    <ExperimentCharts>
      <ExperimentBars
        title="Playground: 첫 방문에 정렬 버튼이 준비된 시각"
        unit="ms"
        items={paths.flatMap((path) => (['gated', 'shell'] as const).map((rendering) => ({
          label: `${labels[path]} · ${renderingLabels[rendering]}`,
          value: coldResults[path].button[rendering === 'gated' ? 0 : 1],
          current: path === mode && rendering === variant,
        })))}
        note={<>프로덕션 빌드, CPU 4배 감속에서 조건마다 7회 잰 중앙값입니다. <a href={reportSection('jonbeo-msw', 'chrome-측정')}>Playground 전체 측정표</a></>}
      />
      <ExperimentBars
        best
        title="원본 Jonbeo: 제목이 DOM에 처음 나타난 시각"
        unit="ms"
        items={[
          { label: '변경 전 (워커 대기)', value: originalResults.titleMs[0] },
          { label: '변경 후 (대기 제거)', value: originalResults.titleMs[1] },
        ]}
        note={<>Playground와 따로, 원본 Next.js 개발 서버에서 커밋마다 7회 잰 중앙값입니다. <a href={reportSection('jonbeo-msw', 'jonbeo-원본-클론-재측정')}>원본 전체 측정표</a></>}
      />
    </ExperimentCharts>
    <p className={styles.note}>
      클릭 반응은 INP(클릭 뒤 화면이 반응하기까지의 시간)로 쟀습니다.
      Playground의 {labels.mock} 첫 방문은 두 방식 모두 {coldResults.mock.inp[1]} ms였습니다.
      원본의 통화 전환은 {originalResults.inpMs[0]} → {originalResults.inpMs[1]} ms였습니다.
    </p>
  </>
)

const criteria = (
  <ExperimentCriteria rows={[
    {
      when: '개발·QA에 MSW가 필요하고, 워커 없이 그릴 수 있는 UI가 있다',
      choose: renderingLabels.shell,
      cost: '빈 상태가 먼저 보이고 요청은 여전히 워커를 기다립니다. 데이터가 더 빨리 표시된다는 보장은 없습니다. 워커 등록이 실패하면 오류를 표시해야 합니다.',
    },
    {
      when: '서버 fixture나 Route Handler로 화면 데이터를 만들 수 있다',
      choose: '워커 대기 제거',
      cost: '브라우저에서 API 오류나 지연을 재현할 요청에만 MSW를 따로 켭니다.',
    },
  ]} />
)

const sourceAnalysis = <OriginalAnalysis />

const limits = [
  '원본은 개발 서버만 쟀습니다. 프로덕션 성능은 재지 않았습니다.',
  '원본의 시각은 DOM에 처음 나타난 때입니다. 스켈레톤이 끝난 때나 실제 방문자의 FID(첫 입력이 처리되기 시작할 때까지의 대기)는 판단하지 못합니다.',
  '원본 클릭 처리 안에서 컴포넌트별 비용은 나눠 재지 않았습니다.',
  'Playground 첫 측정에서는 워커 경로의 데이터 표시가 화면을 먼저 그린 쪽에서 더 늦었습니다. 같은 조건의 재측정에서는 반복되지 않았습니다.',
  'Playground는 PC 한 대의 헤드리스 Chrome에서 localhost로 잰 값입니다. 실제 기기와 네트워크에서는 달라질 수 있습니다.',
]

function App() {
  const [workerReady, setWorkerReady] = useState(mode === 'off')
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null)
  const [error, setError] = useState('')

  useLayoutEffect(() => mark('appCommit'), [])

  useEffect(() => {
    mark('effect')
    const request = new AbortController()

    async function load() {
      try {
        if (mode !== 'off') {
          mark('workerStart')
          const { startWorker } = await import('./worker-client')
          mark('workerModuleReady')
          await startWorker(mode)
        }
        mark('workerReady')
        if (request.signal.aborted) return
        setWorkerReady(true)

        mark('request')
        const response = await fetch(portfolioPath, { signal: request.signal })
        mark('headers')
        if (!response.ok) throw new Error('The portfolio request returned ' + response.status + '.')
        const body = await response.text()
        mark('body')
        metrics.body = body
        metrics.source = response.headers.get('X-Jonbeo-Source')
        const parsed = JSON.parse(body) as Portfolio
        mark('stateUpdate')
        setPortfolio(parsed)
      } catch (cause) {
        if (request.signal.aborted) return
        const message = cause instanceof Error ? cause.message : String(cause)
        metrics.error = message
        setError(message)
      }
    }
    void load()
    return () => request.abort()
  }, [])

  return (
    <ExperimentPage
      experiment="jonbeo-msw"
      summary={summary}
      situation={situation}
      sourceAnalysis={sourceAnalysis}
      options={options}
      playground={{
        steps,
        children: (
          <ExperimentWorkbench>
            <Controls />
            <p className={styles.condition}>현재 실행 조건 · <span lang="en">{labels[mode]} · {renderingLabels[variant]}</span></p>
            {error && <p role="alert">{error}</p>}
            {(variant === 'shell' || workerReady) ? <Holdings portfolio={portfolio} /> : <p role="status">워커를 시작하는 중입니다…</p>}
          </ExperimentWorkbench>
        ),
      }}
      results={results}
      criteria={criteria}
      limits={limits}
    />
  )
}

mark('boot')
createRoot(document.getElementById('root')!).render(<App />)
