import { aggregate } from '../../docs/experiments/chart-loading/evidence/chart-loading-benchmark.json'
import { reportSection } from '../shared/experiment-documents'
import { ExperimentComparison, ExperimentCriteria, ExperimentOptions } from '../shared/ExperimentPage'
import { strategyLabels, type Strategy } from './contract'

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
  split: '차트 라이브러리를 별도 청크로 나누고, 화면이 뜨자마자 받아 열두 개를 모두 그립니다.',
  observer: '별도 청크로 나누고, 카드가 뷰포트 200px 안에 들어오면 청크를 받아 그 차트만 그립니다.',
  idle: 'Viewport와 같되 청크를 idle(브라우저가 처리할 일이 없는 시점)에 미리 받습니다. 그리는 시점은 같습니다.',
}

export function ChartOptions() {
  return <ExperimentOptions items={strategies.map((id) => ({ label: strategyLabels[id], description: strategyDescription[id] }))} />
}

export function ChartResults({ selected }: { selected: Strategy }) {
  return (
    <ExperimentComparison
      label="로딩 전략별 측정값"
      conditions={['차트 열두 개가 모두 첫 화면 아래', 'CPU 4배 감속', '10 Mbps · 왕복 60 ms', `${rows[0]?.paintLoads ?? 0}회 로드의 중앙값`]}
      columns={[
        { title: 'LCP', detail: '가장 큰 요소가 그려진 시각', unit: 'ms', note: '청크를 나누기만 해도(Split) Viewport와 같아집니다.' },
        { title: '차단 시간', detail: '로드 뒤 5초 동안 롱태스크가 50 ms를 넘긴 시간의 합 (TBT 방식)', unit: 'ms', best: true, note: 'Split은 열두 개를 한꺼번에 그리는 롱태스크가 남습니다.' },
        { title: '빈 카드 시간', detail: '첫 차트 카드가 화면에 들어온 뒤 그려지기까지', unit: 'ms', best: true, note: 'Eager와 Split은 미리 그려 0입니다.' },
      ]}
      rows={strategies.map((id) => ({
        label: strategyLabels[id],
        current: id === selected,
        values: [median(id, 'lcpMs'), median(id, 'blockingMs'), median(id, 'firstBlankMs')],
      }))}
      source={<>번들 크기, 감속 없는 조건, 스크롤 중 INP와 JS 힙은 <a href={reportSection('chart-loading', '측정-결과')}>결과 보고서의 측정 결과</a>에 있습니다.</>}
    />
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
        when: '위 조건에서 빈 카드를 줄여야 한다',
        choose: strategyLabels.idle,
        cost: `idle에 청크 70.25 kB(gzip)를 미리 받습니다. 빈 카드는 ${number.format(median('idle', 'firstBlankMs'))} ms로 줄 뿐 없어지지 않습니다.`,
      },
      {
        when: '구현은 그대로 두고 첫 화면만 빠르게 한다',
        choose: strategyLabels.split,
        cost: `열두 개를 한꺼번에 그리는 롱태스크가 남습니다. JS 힙은 ${number.format(median('split', 'heapAfterLoadMb'))} MB로, Viewport의 ${number.format(median('observer', 'heapAfterLoadMb'))} MB보다 큽니다.`,
      },
    ]} />
  )
}

export const chartLimits = [
  '차트가 모두 첫 화면 아래인 구성만 쟀습니다. 첫 화면 안에 차트가 있는 화면은 재지 않았습니다.',
  <><code>chart.js/auto</code>로 전체를 등록한 차트 열두 개가 기준입니다. 청크가 작아지면 전략 사이의 차이도 줄어듭니다.</>,
  'Mac 한 대의 헤드리스 Chrome에서 CPU 4배 감속으로 쟀습니다. 실제 기기와 네트워크에서는 재지 않았습니다.',
  '스크롤 중 INP는 전략 사이에 차이가 없었습니다. 차트가 더 많거나 무거운 화면은 재지 않았습니다.',
]
