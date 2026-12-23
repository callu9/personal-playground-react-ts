import { aggregate } from '../../docs/experiments/job-status/evidence/job-status-benchmark.json'
import { reportSection } from '../shared/experiment-documents'
import { ExperimentBars, ExperimentCharts, ExperimentCriteria, ExperimentOptions } from '../shared/ExperimentPage'
import {
  cancelSettleMs, requestLimit,
  type Connection, type Method, type PollInterval, type RetryPolicy, type Scenario,
} from './contract'
import styles from './job-status.module.css'

interface TabRow {
  group: string; scenario: Scenario | 'cancel'; candidate: string; tabs: number
  requestsPerRun: number; rejectedPerRun: number; missed: number; versions: number
}
interface CancelRow { scenario: 'cancel'; candidate: string; clickerCancelledMs: { median: number } }
const rows = aggregate as unknown as (TabRow | CancelRow)[]
const cancelRows = rows.filter((row): row is CancelRow => row.scenario === 'cancel')
const measured = rows.filter((row): row is TabRow => row.scenario !== 'cancel')
const fiveTabs = measured.filter((row) => row.group === 'tabs' && row.scenario === 'limited' && row.tabs === 5)

const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
const cancelMs = (candidate: string) => cancelRows.find((row) => row.candidate === candidate)?.clickerCancelledMs.median ?? 0
const ms = (candidate: string) => `${number.format(cancelMs(candidate))} ms`
const fixed3Tabs = fiveTabs.find((row) => row.candidate === 'fixed-3s')
const fixed3Normal = measured.find((row) => row.group === 'normal' && row.candidate === 'fixed-3s')

export const methodNames: Record<Method, string> = { fixed: '고정 폴링', adaptive: '적응형 폴링', sse: 'SSE' }
const candidateLabels: Record<string, string> = {
  'fixed-1s': '고정 폴링 · 1초', 'fixed-3s': '고정 폴링 · 3초', 'fixed-5s': '고정 폴링 · 5초',
  'fixed-3s-ignore': '고정 폴링 · 3초 · backoff만', adaptive: methodNames.adaptive, sse: methodNames.sse,
}

export const scenarioNames: Record<Scenario, string> = {
  normal: '정상 전달',
  slow: '느린 응답',
  outage: '일시 단절',
  limited: '요청 제한',
}

export const connectionNames: Record<Connection, string> = {
  Connecting: '연결 중', Live: '수신 중', Retrying: '재시도 중', 'Rate limited': '요청 제한됨', Paused: '일시 중지', Complete: '완료', Unavailable: '연결 불가',
}
export const retryPolicyNames: Record<RetryPolicy, string> = {
  honor: 'Retry-After 지키기',
  ignore: 'backoff만',
}

const methodDescription: Record<Method, string> = {
  fixed: '정한 간격마다 최신 상태를 요청합니다(폴링).',
  adaptive: '대기 중에는 4초마다, 진행·취소 중에는 1초마다 요청합니다.',
  sse: 'Server-sent events입니다. 연결을 열어 두고, 상태가 바뀌면 서버가 보냅니다.',
}

export function JobStatusFinding() {
  return (
    <>
      취소가 화면에 보이기까지 SSE(서버가 연결을 열어 두고 상태를 보내는 방식)는 <strong>{ms('sse')}</strong>, 3초 폴링은 <strong>{ms('fixed-3s')}</strong>였습니다.{' '}
      요청 한도를 건 서버에서 탭 5개가 3초마다 폴링하자 일부 요청이 429(요청이 너무 많다는 응답)를 받았습니다. {fixed3Tabs?.requestsPerRun}건 중 <strong>{fixed3Tabs?.rejectedPerRun}건</strong>이었습니다.
    </>
  )
}

export function JobStatusOptions() {
  return (
    <>
      <h3 className={styles.groupTitle}>조회 방식</h3>
      <ExperimentOptions items={Object.entries(methodNames).map(([id, label]) => ({ label, description: methodDescription[id as Method] }))} />
      <h3 className={styles.groupTitle}>429 처리</h3>
      <ExperimentOptions items={[
        { label: retryPolicyNames.honor, description: '서버가 Retry-After 헤더로 알려 준 시간만큼 기다린 뒤 다시 요청합니다.' },
        { label: retryPolicyNames.ignore, description: '헤더를 읽지 않고, 실패할 때마다 대기를 두 배로 늘리는 backoff만 씁니다. SSE는 이 방식만 가능합니다.' },
      ]} />
    </>
  )
}

export function RunSettingsHelp() {
  return (
    <div className={styles.controlHelp}>
      <p id="update-method-help"><strong>조회 방식</strong>을 바꾸면 현재 작업을 새 방식으로 다시 구독하고 받은 버전을 비웁니다.</p>
      <p id="run-scenario-help"><strong>서버 조건</strong>은 새로 시작하는 작업에 적용됩니다. 서버는 취소 요청을 받고 {cancelSettleMs} ms 뒤 Cancelled를 보고합니다.</p>
    </div>
  )
}

export function Results({ method, interval, retryPolicy }: { method: Method; interval: PollInterval; retryPolicy: RetryPolicy }) {
  const selected = method === 'fixed' ? `fixed-${interval / 1_000}s` : method
  const selectedFive = method === 'fixed' && retryPolicy === 'ignore' ? `${selected}-ignore` : selected
  return (
    <>
      <ExperimentCharts>
        <ExperimentBars best title="취소 버튼을 누른 뒤 Cancelled가 보이기까지" unit="ms" items={cancelRows.map((row) => ({
          label: candidateLabels[row.candidate], value: row.clickerCancelledMs.median, current: row.candidate === selected,
        }))} />
        <ExperimentBars best title={`다섯 탭이 ${requestLimit.windowMs / 1_000}초당 ${requestLimit.requests}건 한도를 함께 쓸 때 작업 하나의 429 응답`} unit="건" items={fiveTabs.map((row) => ({
          label: candidateLabels[row.candidate], value: row.rejectedPerRun, current: row.candidate === selectedFive,
        }))} />
      </ExperimentCharts>
      <p className={styles.note}>로컬 모의 서버에서 취소 시간은 5회의 중앙값, 429 응답은 2회의 평균이며, 전체 표는 <a href={reportSection('job-status', '측정-결과')}>결과 보고서의 측정 결과</a>에 있습니다.</p>
    </>
  )
}

export function JobStatusCriteria() {
  return (
    <>
      <p className={styles.note}>폴링은 탭 수 ÷ 조회 간격(초)이 서버가 초당 허용하는 요청 수를 넘지 않아야 합니다.</p>
      <ExperimentCriteria rows={[
        {
          when: '완료·취소 표시가 3초 안팎 늦어도 되고, 한두 탭에서 보며 한도에 여유가 있다',
          choose: candidateLabels['fixed-3s'],
          cost: `정상 전달에서 중간 버전 ${fixed3Normal?.versions}개 중 ${fixed3Normal?.missed}개를 건너뛰었습니다.`,
        },
        {
          when: '취소·완료를 1.5초 안팎에 보여야 하고 탭이 하나다',
          choose: `적응형 폴링 또는 고정 폴링 · 1초, ${retryPolicyNames.honor}`,
          cost: '1초 간격은 작업 막바지에 한도에 걸려 429를 약 1건 받았습니다.',
        },
        {
          when: '한 작업을 5개 이상의 탭에서 열거나, 탭이 요청 한도를 넘는다',
          choose: methodNames.sse,
          cost: '탭마다 연결을 유지합니다. HTTP/1.1에서 한 브라우저 프로필의 탭 20개를 열자 연결은 6개에서 멈췄습니다.',
        },
        {
          when: '취소를 1초 안에 보여야 한다',
          choose: methodNames.sse,
          cost: 'EventSource는 429의 Retry-After를 읽지 못해 재연결 간격을 짐작해야 합니다.',
        },
        {
          when: '중간 상태를 하나도 놓치면 안 된다',
          choose: `${methodNames.sse}의 재생`,
          cost: '서버가 마지막으로 받은 버전 이후의 기록을 다시 보내야 합니다.',
        },
      ]} />
    </>
  )
}

export const jobStatusLimits = [
  'Mac 한 대의 로컬 모의 서버와 프로덕션 빌드 미리보기에서 쟀습니다. 운영 관측이 아닙니다.',
  '취소는 후보별 5회, 여러 탭은 조합별 1~2회만 쟀습니다. 20개 탭의 요청 제한 결과는 재현성을 확인하지 못했습니다.',
  '요청 한도는 작업 하나에만 걸었습니다. 실제 서비스에서는 같은 사용자의 다른 요청이 한도를 나눠 씁니다.',
  'HTTP/2, fetch 스트림, SharedWorker·BroadcastChannel을 이용한 탭 간 연결 공유는 측정하지 않았습니다.',
]
