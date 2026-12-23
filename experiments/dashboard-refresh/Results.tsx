import { summary, targetWindowMs } from '../../docs/experiments/dashboard-refresh/evidence/dashboard-refresh-benchmark.json'
import { ExperimentBars, ExperimentCharts, ExperimentCriteria, ExperimentOptions } from '../shared/ExperimentPage'
import { reportSection } from '../shared/experiment-documents'
import { scenarioLabels, type Method, type PollInterval, type Scenario } from './contract'
import { normalDelayMs, outageEndMs, outageStartMs, slowDelayMs } from './fixture'
import styles from './dashboard.module.css'

// Screen names. `methodLabels` in contract.ts stays as recorded in the evidence.
export const methodNames: Record<Method, string> = { fixed: '고정 폴링', adaptive: '적응형 폴링', sse: 'SSE' }

const candidateName = ({ method, interval }: { method: string; interval: number | null }) =>
  method === 'fixed' && interval ? `고정 ${interval / 1_000}초` : methodNames[method as Method]

const number = new Intl.NumberFormat('ko-KR')
const normal = (id: string) => summary.normal.find(({ candidate }) => candidate.id === id)!
const fixed1 = normal('fixed-1s')
const fixed3 = normal('fixed-3s')
const fixed5 = normal('fixed-5s')
const adaptive = normal('adaptive')
const push = normal('sse')

export const refreshSummary = {
  problem: '지표가 계속 변하는 화면에서 요청을 줄이면 화면이 최신 상태보다 얼마나 뒤처질까?',
  finding: <>고정 3초 폴링은 탭 하나가 분당 <strong>{fixed3.requests.toFixed(1)}건</strong>을 요청했습니다. 값이 몰려 바뀔 때 새 값이 화면에 나타나기까지, 연결을 열어 두는 SSE가 p95(느린 5%를 뺀 최댓값) <strong>{number.format(push.burstP95)} ms</strong>로 가장 짧았습니다.</>,
  decision: '몇 초 늦어도 되는 운영 현황 화면이면 고정 3초 폴링을 고릅니다. 지연이 낮아야 하는 관제 화면이면 SSE를 고릅니다.',
}

export function RefreshOptions() {
  return (
    <>
      <ExperimentOptions items={[
        { label: methodNames.fixed, description: '정해 둔 간격마다 최신 스냅샷(그 시점의 전체 지표)을 GET합니다. 응답이 느려도 요청을 겹치지 않습니다.' },
        { label: methodNames.adaptive, description: '평소에는 4초마다 GET합니다. 새 값을 본 뒤 3초 동안은 1초마다 GET합니다.' },
        { label: methodNames.sse, description: '연결을 열어 두고 서버가 보내는 스냅샷을 받습니다. 끊기면 다시 연결해 최신 값부터 받습니다.' },
      ]} />
      <p className={styles.note}>서버 조건 가운데 {scenarioLabels.normal}은 {normalDelayMs} ms, {scenarioLabels.slow}은 {number.format(slowDelayMs)} ms 늦게 값을 보냅니다. {scenarioLabels.outage}은 시작 후 {outageStartMs / 1_000}~{outageEndMs / 1_000}초에 연결을 끊습니다.</p>
      <p className={styles.note}>값은 평상시에 드문드문 바뀌고, 집중 갱신 구간에는 0.5초 간격으로 여덟 번 바뀝니다.</p>
    </>
  )
}

export function RefreshResults({ scenario, method, interval }: { scenario: Scenario; method: Method; interval: PollInterval }) {
  const rows = summary[scenario]
  const bars = (metric: 'burstP95' | 'requests' | 'behindPct') => rows.map((row) => ({
    label: candidateName(row.candidate),
    value: row[metric],
    current: row.candidate.method === method && (method !== 'fixed' || row.candidate.interval === interval),
  }))

  return (
    <>
      <h3 className={styles.scenario}>{scenarioLabels[scenario]}</h3>
      <ExperimentCharts>
        <ExperimentBars best title="집중 갱신 반영 p95: 서버의 새 값이 화면에 나타나기까지" unit="ms" items={bars('burstP95')} />
        {/* With an outage SSE reconnects and its 15.9 sits beside the 5 s poll's 16.9 over two runs, so no candidate is marked. */}
        <ExperimentBars best={scenario !== 'outage'} title="요청 수: 탭 하나가 1분에 보낸 요청" unit="건" items={bars('requests')} />
        <ExperimentBars best title="뒤처진 시간: 화면이 서버 최신 값보다 오래된 시간의 비율" unit="%" items={bars('behindPct')} />
      </ExperimentCharts>
      <p className={styles.note}>로컬 Chrome에서 후보마다 {rows[0].repeats}회, {targetWindowMs / 1_000}초씩 잰 값이며 전체 표는 <a href={reportSection('dashboard-refresh', '측정-결과')}>결과 보고서의 측정 결과</a>에 있습니다.</p>
    </>
  )
}

export function RefreshCriteria() {
  return (
    <div id="refresh-choice" className={styles.choice}>
      <ExperimentCriteria rows={[
        {
          when: '일상 운영 현황 화면이고 몇 초 지연과 중간 값 생략을 허용한다',
          choose: '고정 3초',
          cost: <>집중 갱신 p95가 <strong>{number.format(fixed3.burstP95)} ms</strong>입니다. 중간 값 {fixed3.versions}개 중 {fixed3.missed}개는 화면에 나타나지 않습니다.</>,
        },
        {
          when: '보고용 화면이라 요청을 아껴야 한다',
          choose: '고정 5초',
          cost: <>집중 갱신 p95가 <strong>{number.format(fixed5.burstP95)} ms</strong>까지 늘어납니다.</>,
        },
        {
          when: '장기 연결 없이 언제나 1초 안팎으로 반영해야 한다',
          choose: '고정 1초',
          cost: <>탭 하나가 분당 <strong>{fixed1.requests.toFixed(1)}건</strong>을 요청합니다.</>,
        },
        {
          when: '장기 연결이 어렵고 값이 몰릴 때만 빠르면 된다',
          choose: methodNames.adaptive,
          cost: <>평상시 반영 p95가 <strong>{number.format(adaptive.steadyP95)} ms</strong>입니다.</>,
        },
        {
          when: '상시 관제 화면이고 탭마다 장기 연결을 운영할 수 있다',
          choose: methodNames.sse,
          cost: <>탭마다 연결 하나를 유지합니다. 응답 본문은 고정 3초의 약 {(push.bodyBytes / fixed3.bodyBytes).toFixed(1)}배입니다.</>,
        },
      ]} />
    </div>
  )
}

export const refreshLimits = [
  '서버 CPU, 대량 연결 처리량, 실제 프록시, 브라우저의 백그라운드 스케줄링은 미측정입니다.',
  '로컬 Vite 미리보기와 PC 한 대의 Chrome에서 잰 값입니다. 운영 환경의 응답 크기와 연결 한도는 따로 확인해야 합니다.',
  '정상 전달은 후보별 3회, 느린 전달과 일시 단절은 2회만 쟀습니다. 표본이 작아 p95가 최댓값인 경우가 있습니다.',
  '반영 p95는 화면에 나타난 값만 셉니다. 건너뛴 중간 값의 지연은 들어가지 않습니다.',
  '선택 기준의 지연·요청 조건은 정상 전달 값으로 만든 예시입니다. 실제 화면의 지연 목표와 요청 예산은 따로 정해야 합니다.',
]
