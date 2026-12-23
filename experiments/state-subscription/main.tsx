import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ExperimentPage, ExperimentWorkbench, useFlash } from '../shared/ExperimentPage'
import { approachLabels, countedComponents, experimentPath, placementLabels, rowCounts } from './contract'
import { StateCriteria, stateLimits, StateOptions, StateResults } from './Results'
import { renders, settings, StockScreen } from './screen'
import './inp'
import styles from './state-subscription.module.css'

function setSetting(name: string, value: string) {
  const query = new URLSearchParams(window.location.search)
  query.set(name, value)
  window.location.assign(`${experimentPath}?${query}#playground`)
}

function RenderCounts() {
  const [counts, setCounts] = useState<typeof renders | null>(null)
  const flash = useFlash<HTMLDivElement>()
  return (
    <div ref={flash} className={styles.counter}>
      <button type="button" onClick={() => setCounts({ ...renders })}>렌더 횟수 보기</button>
      <button type="button" onClick={() => { for (const name of countedComponents) renders[name] = 0; setCounts({ ...renders }) }}>횟수 초기화</button>
      {counts && <dl data-testid="render-counts">{countedComponents.map((name) => <div key={name}><dt>{name}</dt><dd data-testid={`count-${name}`}>{counts[name]}</dd></div>)}</dl>}
    </div>
  )
}

function Lab() {
  return (
    <ExperimentPage
      experiment="state-subscription"
      summary={{
        problem: '행 1,000개가 같은 전역 상태를 읽을 때, 구독 방식을 바꾸면 INP(입력부터 다음 화면이 그려지기까지의 시간)가 얼마나 줄어들까?',
        finding: <>행 전체가 구독하면, 모든 행이 바뀌는 단위 전환은 네 방식 모두 <strong>192~208 ms</strong>였습니다. 행 하나만 바뀌는 선택은 Zustand selector(필요한 값만 골라 구독하는 방식)만 <strong>64 ms</strong>로 줄었습니다.</>,
        decision: '일부 행만 바뀌고 행이 100개 이상이면 Zustand selector를 고릅니다. 모든 행이 바뀌면 구독 방식은 그대로 두고, 구독 위치를 금액 셀로 내리는 쪽을 고릅니다.',
      }}
      situation="종목 목록에서 통화 단위를 바꾸거나 행을 선택하면 화면이 늦게 반응합니다. 전역 상태를 Context와 Zustand 중 어디에 두고 어느 컴포넌트가 구독할지 정해야 합니다."
      options={<StateOptions />}
      playground={{
        steps: [
          <><strong>횟수 초기화</strong>, <strong>₩ → $</strong>, <strong>렌더 횟수 보기</strong>를 차례로 누릅니다. 어느 방식이든 <code>row</code>나 <code>amount</code>가 행 수 이상으로 늘어납니다.</>,
          <>횟수를 초기화하고 한 행의 <strong>Select</strong>를 누른 뒤 다시 횟수를 봅니다. 처음 설정에서는 모든 행이 다시 렌더링됩니다.</>,
          <><strong>구독 방식</strong>을 <strong>{approachLabels['zustand-selector']}</strong>로 바꾸고 똑같이 선택합니다. <code>row</code>가 선택이 바뀐 행만큼만 늘어납니다.</>,
        ],
        children: (
          <ExperimentWorkbench>
            <section className={styles.controls} aria-label="화면 설정">
              <label>구독 방식
                <select value={settings.approach} onChange={(event) => setSetting('approach', event.target.value)}>
                  {Object.entries(approachLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label>구독 위치
                <select value={settings.placement} onChange={(event) => setSetting('placement', event.target.value)}>
                  {Object.entries(placementLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label>행 수
                <select value={settings.rows} onChange={(event) => setSetting('rows', event.target.value)}>
                  {rowCounts.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
            </section>
            <div className={styles.screen}><StockScreen /></div>
            <RenderCounts />
          </ExperimentWorkbench>
        ),
      }}
      results={<StateResults {...settings} />}
      criteria={<StateCriteria />}
      limits={stateLimits}
    />
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('Missing state subscription mount')
createRoot(root).render(<Lab />)
