import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ExperimentPage, ExperimentWorkbench, useFlash } from '../shared/ExperimentPage'
import {
  apiPath, experimentPath, isTerminal, methodLabels, pollingIntervals, retryPolicyLabels, runPath, scenarioLabels,
  type Connection, type Method, type PollInterval, type RetryPolicy, type Run, type Scenario, type Snapshot,
} from './contract'
import { transports } from './transports'
import {
  connectionNames, JobStatusCriteria, JobStatusFinding, JobStatusOptions, jobStatusLimits, methodNames, Results, retryPolicyNames, RunSettingsHelp, scenarioNames,
} from './Results'
import styles from './job-status.module.css'

function initialSettings() {
  const query = new URLSearchParams(window.location.search)
  const method = query.get('method')
  const scenario = query.get('scenario')
  const retry = query.get('retry')
  return {
    method: method && Object.hasOwn(methodLabels, method) ? method as Method : 'fixed' as const,
    scenario: scenario && Object.hasOwn(scenarioLabels, scenario) ? scenario as Scenario : 'normal' as const,
    retryPolicy: retry && Object.hasOwn(retryPolicyLabels, retry) ? retry as RetryPolicy : 'honor' as const,
    interval: pollingIntervals.find((value) => value === Number(query.get('interval'))) ?? 3_000,
    run: query.get('run'),
  }
}

function monitorUrl(run: string, method: Method, interval: PollInterval, scenario: Scenario, retry: RetryPolicy) {
  const query = new URLSearchParams({ run, method, interval: String(interval), scenario, retry })
  return `${experimentPath}?${query}`
}

function RunMonitor({ run, method, interval, retryPolicy }: { run: string; method: Method; interval: PollInterval; retryPolicy: RetryPolicy }) {
  const [connection, setConnection] = useState<Connection>('Connecting')
  const [history, setHistory] = useState<Snapshot[]>([])
  const [rateLimited, setRateLimited] = useState(0)
  const [cancelState, setCancelState] = useState<'idle' | 'sending' | 'requested' | 'failed'>('idle')
  const flash = useFlash<HTMLDivElement>()
  const latest = history.at(-1)
  const canCancel = cancelState === 'idle' && !isTerminal(latest?.status) && latest?.status !== 'Cancelling'

  useEffect(() => {
    let stop = () => {}
    let last: Snapshot | undefined
    let closed = false

    function onVisibilityChange() {
      stop()
      if (closed || isTerminal(last?.status)) return
      if (document.visibilityState === 'hidden') {
        setConnection('Paused')
        return
      }
      setConnection('Connecting')
      stop = transports[method]({
        url: runPath(run),
        interval,
        retryPolicy,
        lastVersion: last?.version ?? -1,
        lastStatus: last?.status,
        update(snapshot) {
          if (closed || snapshot.version <= (last?.version ?? -1)) return
          last = snapshot
          setHistory((previous) => [...previous, snapshot])
          if (isTerminal(snapshot.status)) {
            stop()
            setConnection('Complete')
          } else {
            setConnection('Live')
          }
        },
        connection(state) {
          if (!closed && !isTerminal(last?.status)) setConnection(state)
        },
        rateLimited() {
          if (!closed) setRateLimited((count) => count + 1)
        },
      })
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    onVisibilityChange()
    return () => {
      closed = true
      document.removeEventListener('visibilitychange', onVisibilityChange)
      stop()
    }
  }, [run, method, interval, retryPolicy])

  async function cancel() {
    setCancelState('sending')
    try {
      const response = await fetch(`${runPath(run)}/cancel`, { method: 'POST' })
      setCancelState(response.ok ? 'requested' : 'failed')
    } catch {
      setCancelState('failed')
    }
  }

  return (
    <>
      <div ref={flash} className={styles.summary} aria-label="현재 상태">
        <div><span>작업 상태</span><strong data-testid="job-status" aria-live="polite">{latest?.status ?? '응답 대기'}</strong></div>
        <div><span>진행률</span><strong data-testid="job-progress">{latest ? `${latest.progress}%` : '—'}</strong></div>
        <div><span>연결</span><strong data-testid="connection" aria-live="polite">{connectionNames[connection]}</strong></div>
        <div><span>받은 버전 수</span><strong>{history.filter(({ version }) => version > 0).length}</strong></div>
        <div><span>429 응답</span><strong data-testid="rate-limited">{rateLimited}</strong></div>
      </div>
      <div className={styles.cancel}>
        <button type="button" data-testid="cancel" disabled={!canCancel} onClick={cancel}>작업 취소</button>
        {cancelState === 'sending' && <span role="status">취소 요청을 보내는 중입니다…</span>}
        {cancelState === 'requested' && !isTerminal(latest?.status) && <span role="status">취소를 요청했습니다. 서버가 Cancelled를 보낼 때까지 기다립니다.</span>}
        {cancelState === 'failed' && <span role="alert">취소 요청이 실패했습니다.</span>}
      </div>
      <section className={styles.history}>
        <h3>받은 버전</h3>
        {history.length === 0 && <p>첫 응답을 기다립니다.</p>}
        <ol aria-label="받은 버전">
          {history.slice().reverse().map(({ version, status, progress, recordedAt }) => (
            <li key={version} data-version={version} data-status={status} data-recorded-at={recordedAt}>
              <span>버전 {version}</span>
              <strong>{status}</strong>
              <span>{progress}%</span>
              <time dateTime={new Date(recordedAt).toISOString()}>{new Date(recordedAt).toLocaleTimeString()}</time>
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}

function JobStatusLab() {
  const [initial] = useState(initialSettings)
  const [method, setMethod] = useState<Method>(initial.method)
  const [scenario, setScenario] = useState<Scenario>(initial.scenario)
  const [interval, setInterval] = useState<PollInterval>(initial.interval)
  const [retryPolicy, setRetryPolicy] = useState<RetryPolicy>(initial.retryPolicy)
  const [run, setRun] = useState(initial.run ? { id: initial.run, scenario: initial.scenario } : null)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState(false)
  const joinUrl = run ? monitorUrl(run.id, method, interval, run.scenario, retryPolicy) : null
  const monitorKey = run ? `${run.id}:${method}:${method === 'fixed' ? interval : ''}:${method === 'sse' ? '' : retryPolicy}` : ''

  useEffect(() => {
    if (joinUrl) window.history.replaceState(null, '', joinUrl)
  }, [joinUrl])

  async function start() {
    setStarting(true)
    setError(false)
    try {
      const response = await fetch(`${apiPath}/runs?scenario=${scenario}`, { method: 'POST' })
      if (!response.ok) throw new Error(`Start failed with status ${response.status}`)
      const next: Run = await response.json()
      setRun({ id: next.id, scenario })
    } catch {
      setError(true)
    } finally {
      setStarting(false)
    }
  }

  return (
    <ExperimentPage
      experiment="job-status"
      summary={{
        problem: '오래 걸리는 작업의 상태를 폴링으로 보여 줘도 요청 제한과 취소 반영을 감당할 수 있을까?',
        finding: <JobStatusFinding />,
        decision: '완료·취소 표시가 3초 안팎 늦어도 되고 탭 수가 요청 한도 안이면 폴링을 고릅니다. 취소를 1초 안에 보여야 하면 SSE를 고릅니다.',
      }}
      situation="분석 작업처럼 끝날 때까지 수 초에서 수 분 걸리는 작업을 시작하면, 화면은 대기·진행·완료를 따라 보여 줘야 합니다. 사용자는 도중에 취소하거나 같은 작업을 여러 탭에서 열기도 합니다."
      options={<JobStatusOptions />}
      playground={{
        steps: [
          <><strong>조회 방식</strong>을 고정 폴링 3초로 두고 <strong>작업 시작</strong> 뒤 진행 중에 <strong>작업 취소</strong>를 누릅니다. SSE로도 반복해 Cancelled가 뜨기까지의 시간을 비교합니다.</>,
          <><strong>서버 조건</strong>을 요청 제한으로, 간격을 1초로 두고 새 작업을 시작해 <strong>429 응답</strong> 수를 봅니다. <strong>429 처리</strong>를 backoff만으로 바꾼 새 작업과 비교합니다.</>,
          <><strong>같은 작업을 새 탭에서 열기</strong> 링크를 Shift+클릭해 새 창으로 열고 두 창을 나란히 둡니다. 한도를 함께 쓰는 두 창의 <strong>429 응답</strong> 수를 봅니다.</>,
        ],
        children: (
          <ExperimentWorkbench>
            <section className={styles.controls} aria-label="실행 설정">
              <label>조회 방식
                <select aria-describedby="update-method-help" value={method} onChange={(event) => setMethod(event.target.value as Method)}>
                  {Object.entries(methodNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              {method === 'fixed' && <label>조회 간격
                <select value={interval} onChange={(event) => setInterval(Number(event.target.value) as PollInterval)}>
                  {pollingIntervals.map((value) => <option key={value} value={value}>{value / 1_000}초</option>)}
                </select>
              </label>}
              {method !== 'sse' && <label>429 처리
                <select value={retryPolicy} onChange={(event) => setRetryPolicy(event.target.value as RetryPolicy)}>
                  {Object.entries(retryPolicyNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>}
              <label>서버 조건
                <select aria-describedby="run-scenario-help" value={scenario} onChange={(event) => setScenario(event.target.value as Scenario)}>
                  {Object.entries(scenarioNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <button type="button" disabled={starting} onClick={start}>{starting ? '시작하는 중…' : '작업 시작'}</button>
            </section>
            <RunSettingsHelp />
            {error && <p role="alert">작업을 시작하지 못했습니다. 다시 시도해 주세요.</p>}
            {run && joinUrl ? (
              <div>
                <div className={styles.runInfo}><span>작업 {run.id.slice(0, 8)} · {scenarioNames[run.scenario]}</span><a href={joinUrl} target="_blank" rel="noreferrer">같은 작업을 새 탭에서 열기</a></div>
                <RunMonitor key={monitorKey} run={run.id} method={method} interval={interval} retryPolicy={retryPolicy} />
              </div>
            ) : <p className={styles.empty}>조회 방식을 고르고 작업 시작을 누르면 상태, 진행률, 받은 버전이 여기에 나타납니다.</p>}
          </ExperimentWorkbench>
        ),
      }}
      results={<Results method={method} interval={interval} retryPolicy={retryPolicy} />}
      criteria={<JobStatusCriteria />}
      limits={jobStatusLimits}
    />
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('Missing job status mount')
createRoot(root).render(<JobStatusLab />)
