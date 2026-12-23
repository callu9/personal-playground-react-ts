import { aggregate } from '../../docs/experiments/chart-loading/evidence/chart-loading-benchmark.json'
import { reportSection } from '../shared/experiment-documents'
import { ExperimentBars, ExperimentCharts, ExperimentCriteria, ExperimentOptions } from '../shared/ExperimentPage'
import { strategyLabels, type Strategy } from './contract'
import styles from './chart-loading.module.css'

interface Range { median: number }
interface Row {
  condition: 'throttled' | 'plain'; strategy: Strategy; paintLoads: number
  lcpMs: Range; blockingMs: Range; firstBlankMs: Range; heapAfterLoadMb: Range
}
// The screen shows the throttled condition only; results.md holds both conditions and every metric.
const rows = (aggregate as unknown as Row[]).filter((row) => row.condition === 'throttled')
const strategies = Object.keys(strategyLabels) as Strategy[]
const median = (strategy: Strategy, metric: 'lcpMs' | 'blockingMs' | 'firstBlankMs' | 'heapAfterLoadMb') =>
  rows.find((row) => row.strategy === strategy)?.[metric].median ?? 0
const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 })

const strategyDescription: Record<Strategy, string> = {
  eager: '차트 라이브러리를 첫 번들에 넣고, 화면이 뜨자마자 열두 개를 모두 그립니다.',
  split: '차트 라이브러리를 별도 청크로 나눕니다. 화면이 뜨자마자 청크를 받아 열두 개를 모두 그립니다.',
  observer: '별도 청크로 나누고, 카드가 뷰포트 200px 안에 들어올 때 청크를 받아 그 차트만 그립니다.',
  idle: 'Viewport와 같되 idle에 청크를 미리 받아 둡니다. 그리는 시점은 그대로입니다.',
}

export function ChartOptions() {
  return (
    <>
      <ExperimentOptions items={strategies.map((id) => ({ label: strategyLabels[id], description: strategyDescription[id] }))} />
      <p className={styles.note}>네 전략은 같은 화면을 씁니다. 제목, Ping 버튼, 지표 카드, 서비스 표가 먼저 보이고 차트 열두 개는 그 아래에 2열로 놓입니다. 차트는 <code>chart.js/auto</code>로 그립니다.</p>
    </>
  )
}

export function ChartResults({ selected }: { selected: Strategy }) {
  const bars = (metric: Parameters<typeof median>[1]) => strategies.map((id) => ({ label: strategyLabels[id], value: median(id, metric), current: id === selected }))
  return (
    <>
      <ExperimentCharts>
        <ExperimentBars title="LCP: 가장 큰 요소가 그려진 시각" unit="ms" items={bars('lcpMs')} note="청크를 나누기만 해도(Split) Viewport와 같은 수준으로 줄었습니다." />
        <ExperimentBars best title="TBT 방식 차단 시간: 로드 뒤 5초 동안 롱태스크(50 ms 넘게 걸린 작업)가 50 ms를 넘긴 시간의 합" unit="ms" items={bars('blockingMs')} note="Split은 열두 개를 한꺼번에 그리는 롱태스크가 남습니다." />
        <ExperimentBars best title="첫 차트의 빈 카드 시간: 카드가 화면에 들어온 뒤 차트가 그려지기까지" unit="ms" items={bars('firstBlankMs')} note="미리 그려 둔 Eager와 Split은 0입니다. Viewport는 첫 화면이 빨라진 대신 빈 카드가 보입니다." />
      </ExperimentCharts>
      <p className={styles.note}>CPU 4배 감속 · 10 Mbps · 왕복 60 ms에서 전략마다 {rows[0]?.paintLoads ?? 0}회 로드한 중앙값입니다. 번들 크기, 감속 없는 조건, 스크롤 중 INP와 JS 힙은 <a href={reportSection('chart-loading', '측정-결과')}>결과 보고서의 측정 결과</a>에 있습니다.</p>
    </>
  )
}

export function ChartCriteria() {
  return (
    <ExperimentCriteria rows={[
      {
        when: '차트가 모두 첫 화면 아래에 있다',
        choose: strategyLabels.observer,
        cost: `스크롤해서 처음 만나는 차트가 ${number.format(median('observer', 'firstBlankMs'))} ms 동안 빈 카드입니다.`,
      },
      {
        when: '위 조건에서 빈 카드가 거슬린다',
        choose: strategyLabels.idle,
        cost: `idle 시점에 청크 70.25 kB(gzip)를 미리 받습니다. 빈 카드는 ${number.format(median('idle', 'firstBlankMs'))} ms로 줄 뿐 없어지지 않습니다.`,
      },
      {
        when: '구현을 단순하게 두고 첫 화면만 빠르게 하고 싶다',
        choose: strategyLabels.split,
        cost: `열두 개를 한꺼번에 그리는 롱태스크와 JS 힙 ${number.format(median('split', 'heapAfterLoadMb'))} MB가 남습니다. Viewport는 ${number.format(median('observer', 'heapAfterLoadMb'))} MB입니다.`,
      },
    ]} />
  )
}

export const chartLimits = [
  '차트가 모두 첫 화면 아래인 구성만 쟀습니다. 첫 화면 안에 차트가 있는 화면은 이 결과로 판단할 수 없습니다.',
  <><code>chart.js/auto</code>로 전체를 등록한 차트 열두 개가 기준입니다. 청크가 작아지면 전략 사이의 차이도 줄어듭니다.</>,
  'Mac 한 대의 헤드리스 Chrome에서 CPU 4배 감속으로 잰 값입니다. 실제 기기와 네트워크에서는 달라질 수 있습니다.',
  '스크롤 중 INP는 전략 사이에 차이가 없었습니다. 차트가 더 많거나 무거우면 다시 재야 합니다.',
]
