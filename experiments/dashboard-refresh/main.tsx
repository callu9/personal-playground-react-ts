import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { classes, ThemeProvider } from '../brand-theme/css-modules/theme'
import { Dashboard as OperationsDashboard } from '../brand-theme/shared/dashboard'
import { ExperimentPage, ExperimentWorkbench, useFlash } from '../shared/ExperimentPage'
import {
  apiPath, dashboardPath, feedPath, methodLabels, pollingIntervals, scenarioLabels,
  type Connection, type Feed, type Method, type PollInterval, type Scenario, type Snapshot,
} from './contract'
import { transports } from './transports'
import { methodNames, RefreshCriteria, refreshLimits, RefreshOptions, RefreshResults, refreshSummary } from './Results'
import styles from './dashboard.module.css'

const connectionLabels: Record<Connection, string> = {
  Connecting: '연결 중', Live: '수신 중', Retrying: '재시도 중', Paused: '일시 중지', Unavailable: '연결 불가',
}

function initialSettings() {
  const query = new URLSearchParams(window.location.search)
  const method = query.get('method')
  const scenario = query.get('scenario')
  return {
    method: method && Object.hasOwn(methodLabels, method) ? method as Method : 'fixed' as const,
    scenario: scenario && Object.hasOwn(scenarioLabels, scenario) ? scenario as Scenario : 'normal' as const,
    interval: pollingIntervals.find((value) => value === Number(query.get('interval'))) ?? 3_000,
    feed: query.get('feed'),
  }
}

function feedUrl(id: string, method: Method, interval: PollInterval, scenario: Scenario) {
  const query = new URLSearchParams({ feed: id, method, interval: String(interval), scenario })
  return `${dashboardPath}?${query}`
}

function Monitor({ id, method, interval }: { id: string; method: Method; interval: PollInterval }) {
  const [connection, setConnection] = useState<Connection>('Connecting')
  const [latest, setLatest] = useState<Snapshot | null>(null)
  const flash = useFlash<HTMLDivElement>()
  const lastVersion = useRef(-1)

  useEffect(() => {
    let stop = () => {}
    let closed = false

    function syncVisibility() {
      stop()
      if (document.visibilityState === 'hidden') {
        setConnection('Paused')
        return
      }
      setConnection('Connecting')
      stop = transports[method]({
        url: feedPath(id),
        interval,
        lastVersion: lastVersion.current,
        update(snapshot) {
          if (closed || snapshot.version <= lastVersion.current) return
          lastVersion.current = snapshot.version
          setLatest(snapshot)
        },
        connection(state) {
          if (!closed) setConnection(state)
        },
      })
    }

    document.addEventListener('visibilitychange', syncVisibility)
    syncVisibility()
    return () => {
      closed = true
      document.removeEventListener('visibilitychange', syncVisibility)
      stop()
    }
  }, [id, method, interval])

  return (
    <section aria-label="실시간 대시보드">
      <div ref={flash} className={styles.connectionStrip}>
        <span className={styles.connection} data-testid="connection" role="status">{connectionLabels[connection]}</span>
      </div>
      {latest ? <div lang="en"><OperationsDashboard c={classes} Scope={ThemeProvider} data={latest.data} live={latest} /></div> :
        <p className={styles.empty}>{connection === 'Unavailable' ? '피드가 없습니다. 새 피드 시작을 눌러 다시 연결합니다.' : '첫 스냅샷을 기다리는 중입니다.'}</p>}
    </section>
  )
}

function Dashboard() {
  const [initial] = useState(initialSettings)
  const [method, setMethod] = useState<Method>(initial.method)
  const [scenario, setScenario] = useState<Scenario>(initial.scenario)
  const [interval, setInterval] = useState<PollInterval>(initial.interval)
  const [feed, setFeed] = useState(initial.feed)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const shareUrl = feed ? feedUrl(feed, method, interval, scenario) : null

  useEffect(() => {
    if (shareUrl) window.history.replaceState(null, '', shareUrl + window.location.hash)
  }, [shareUrl])

  useEffect(() => {
    if (feed) return
    const controller = new AbortController()
    setError(false)
    async function connect() {
      try {
        const response = await fetch(`${apiPath}/feeds?scenario=${scenario}`, { method: 'POST', signal: controller.signal })
        if (!response.ok) throw new Error(`Feed returned ${response.status}`)
        const next: Feed = await response.json()
        if (!controller.signal.aborted) setFeed(next.id)
      } catch {
        if (!controller.signal.aborted) setError(true)
      }
    }
    void connect()
    return () => controller.abort()
  }, [feed, scenario, attempt])

  function restart() {
    setFeed(null)
    setAttempt((value) => value + 1)
  }

  return (
    <ExperimentPage
      experiment="dashboard-refresh"
      summary={refreshSummary}
      situation="운영 대시보드를 열어 둔 동안 지표가 계속 바뀝니다. 서버에 얼마나 자주 물어볼지, 연결을 열어 두고 받을지 정해야 합니다."
      options={<RefreshOptions />}
      playground={{
        steps: [
          <><strong>고정 폴링</strong> 3초에서 대시보드의 <span lang="en">Live snapshot</span> 번호를 봅니다. 값이 몰려 바뀔 때는 번호가 몇 개씩 건너뜁니다.</>,
          <>조회 방식을 <strong>SSE</strong>로 바꿉니다. 같은 피드(서버가 갱신하는 데이터 하나)에서 번호가 올라가는 모습을 비교합니다.</>,
          <>서버 조건을 <strong>일시 단절</strong>로 바꿉니다. 대시보드 위의 연결 상태와 결과 차트가 어떻게 바뀌는지 봅니다.</>,
        ],
        children: (
          <ExperimentWorkbench>
            <section className={styles.controls} aria-label="실시간 대시보드 설정">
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
              <label>서버 조건
                <select aria-describedby="delivery-scenario-help" value={scenario} onChange={(event) => {
                  setScenario(event.target.value as Scenario)
                  setFeed(null)
                }}>
                  {Object.entries(scenarioLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <button type="button" onClick={restart}>새 피드 시작</button>
            </section>
            <div className={styles.controlHelp}>
              <p id="update-method-help">조회 방식은 바꿔도 같은 피드를 이어서 봅니다.</p>
              <p id="delivery-scenario-help">서버 조건을 바꾸면 같은 갱신 일정으로 새 피드를 시작합니다.</p>
            </div>
            {shareUrl && <p className={styles.feedLink}><a href={shareUrl + '#playground'} target="_blank" rel="noreferrer">같은 피드를 새 탭에서 열기</a></p>}
            {feed ? <Monitor key={feed} id={feed} method={method} interval={method === 'fixed' ? interval : 1_000} /> :
              <p className={styles.empty} role={error ? 'alert' : 'status'}>{error ? '피드를 열지 못했습니다. 새 피드 시작을 눌러 다시 시도합니다.' : '데이터 피드에 연결 중입니다.'}</p>}
          </ExperimentWorkbench>
        ),
      }}
      results={<RefreshResults scenario={scenario} method={method} interval={interval} />}
      criteria={<RefreshCriteria />}
      limits={refreshLimits}
    />
  )
}

createRoot(document.getElementById('root')!).render(<Dashboard />)
