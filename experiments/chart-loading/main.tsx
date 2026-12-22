import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ExperimentFrame, ExperimentPage, ExperimentWorkbench } from '../shared/ExperimentPage'
import { strategyLabels, type Strategy } from './contract'
import { ChartCriteria, ChartOptions, ChartResults, chartLimits } from './Results'
import styles from './chart-loading.module.css'

function Lab() {
  const [strategy, setStrategy] = useState<Strategy>('observer')
  return (
    <ExperimentPage
      experiment="chart-loading"
      summary={{
        problem: '차트가 열두 개인 화면에서 차트 라이브러리를 언제 받고 언제 그려야 첫 화면이 빨라질까?',
        finding: <>CPU 4배 감속에서 차트를 보일 때 그리면 LCP(가장 큰 요소가 그려진 시각)가 <strong>404 → 304 ms</strong>로 줄었습니다. 대신 스크롤해서 처음 만나는 차트는 <strong>202 ms</strong> 동안 빈 카드였습니다.</>,
        decision: '차트가 모두 첫 화면 아래에 있으면 보일 때 그리는 Viewport를 고릅니다. 빈 카드가 거슬리면 idle(브라우저가 처리할 일이 없는 시점)에 청크를 미리 받는 Viewport + idle preload를 고릅니다.',
      }}
      situation="운영 대시보드에 차트가 열두 개 있고 모두 첫 화면 아래에 있습니다. 차트 라이브러리는 gzip 70 kB쯤이라, 첫 번들에 넣을지 나눠 두었다가 필요할 때 받을지 정해야 합니다."
      options={<ChartOptions />}
      playground={{
        steps: [
          <>로딩 전략을 <strong>Eager</strong>로 바꾸고 아래로 스크롤합니다. 차트 열두 개가 이미 그려져 있습니다.</>,
          <><strong>Viewport</strong>로 바꾸고 다시 스크롤합니다. 카드가 화면에 들어온 뒤에 차트가 그려져 빈 카드가 잠깐 보입니다.</>,
          <>개발자 도구의 Network 탭을 열고 <strong>Viewport</strong>와 <strong>Viewport + idle preload</strong>를 번갈아 고릅니다. <code>chart-runtime</code> 청크를 스크롤한 뒤에 받는지, 스크롤하기 전에 받는지 비교합니다.</>,
        ],
        children: (
          <ExperimentWorkbench>
            <div className={styles.controls}>
              <label>로딩 전략
                <select value={strategy} onChange={(event) => setStrategy(event.target.value as Strategy)}>
                  {Object.entries(strategyLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </div>
            <ExperimentFrame key={strategy} href={`./${strategy}/`} title={`${strategyLabels[strategy]} 로딩 화면`} />
          </ExperimentWorkbench>
        ),
      }}
      results={<ChartResults selected={strategy} />}
      criteria={<ChartCriteria />}
      limits={chartLimits}
    />
  )
}

createRoot(document.getElementById('root')!).render(<Lab />)
