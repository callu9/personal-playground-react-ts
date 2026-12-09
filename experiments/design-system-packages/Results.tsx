import report from '../../docs/experiments/design-system-packages/evidence/design-system-packages.json'
import { ExperimentOptions, ExperimentTable } from '../shared/ExperimentPage'
import { modeDescriptions, modeLabels, modes, resolvedPaths, type Mode } from './contract'
import styles from './design-system-packages.module.css'

interface Range { median: number; min: number; max: number; runs: number }
interface Observation {
  typecheck: { ok: boolean; errors: number }
  build: { ok: boolean; error?: string | null; ms?: Range }
  cssHasToken?: boolean
  page?: { rendered: boolean; styled: boolean; errors: string[] }
}
type Triple = Record<'source' | 'dist' | 'packed', Observation>
interface Report {
  environment: Record<string, string | number>
  protocol: { runs: number; flows: number }
  consumption: { uiDistIndexJsBytes: number; tarball: { fileCount: number }; premises: Record<'monorepo' | 'multirepo', { type: string; resolvesTo: string; visibleEntries: string[] }>; rows: (Observation & { mode: Mode; bundle?: { jsGzipBytes: number; cssHasToken: boolean } })[] }
  propagation: { mode: Mode; flows: number; reflected: number; steps: { name: string; ms: Range }[]; totalMs: Range }[]
  breaking: {
    baseline: Record<'monorepoSource' | 'monorepoDist' | 'packed', number>
    afterRename: Record<'monorepoSource' | 'monorepoDistBeforeRebuild' | 'packedStillOnV1' | 'monorepoDistAfterRebuild' | 'packedAfterUpgrade', number>
    fixed: Record<'monorepoSource' | 'monorepoDist' | 'packed', number>
    changedFiles: Record<'ui' | 'monorepoApp' | 'packedApp', string[]>
  }
  defects: {
    files: Triple & { tarballHasStyles: boolean }
    bundledReact: Triple & { uiDistIndexJsBytes: number }
    sideEffects: Triple
    deepImport: Record<'withExports' | 'withoutExports', { ok: boolean; error: string | null }>
  }
  workspace: {
    specs: { spec: string; install: { ok: boolean; error: string | null }; linked: boolean }[]
    buildOrder: { workspaces: string[]; ok: boolean; error: string | null; built: string[] }[]
  }
}
const data = report as unknown as Report

const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 })
const ms = (range: Range) => `${number.format(range.median)} ms (${number.format(range.min)}–${number.format(range.max)})`
const row = (mode: Mode) => data.consumption.rows.find((item) => item.mode === mode)!
const flow = (mode: Mode) => data.propagation.find((item) => item.mode === mode)!

function verdict(observation: Observation) {
  if (!observation.build.ok) return { bad: true, text: `빌드 실패: ${observation.build.error?.match(/failed to resolve import "[^"]+"/)?.[0] ?? observation.build.error?.slice(0, 80)}` }
  if (observation.page && !observation.page.rendered) return { bad: true, text: `빌드 통과, 화면 오류: ${observation.page.errors.find((message) => !message.startsWith('Failed to load')) ?? '렌더 실패'}` }
  if (observation.page && !observation.page.styled) return { bad: true, text: '빌드 통과, 스타일 적용 안 됨' }
  return { bad: false, text: '통과' }
}

export function DsOptions() {
  return (
    <>
      <h3 className={styles.groupTitle}>환경 <span lang="en">Environment</span></h3>
      <ExperimentOptions items={[
        {
          label: '모노레포',
          description: <>UI 패키지와 소비 앱이 한 저장소에 있습니다. 루트 <code>package.json</code>의 <code>workspaces</code>에 폴더를 등록하면 <code>npm install</code>이 <code>node_modules/@playground/ds-ui</code>를 패키지 폴더로 가는 심볼릭 링크로 만듭니다. 소비 앱은 이 링크를 따라 패키지 폴더를 그대로 읽으므로, 설치한 버전이 아니라 지금 체크아웃된 코드를 씁니다.</>,
        },
        {
          label: '멀티레포',
          description: <>UI 패키지가 소비 앱과 다른 저장소에 있습니다. 소비 앱은 <code>npm pack</code>으로 묶은 패키지 파일을 설치해 <code>node_modules</code>에 복사본을 두고, 그 복사본에는 패키지 <code>package.json</code>의 <code>files</code>에 든 파일만 있습니다. 새 코드를 받으려면 새 버전을 만들어 다시 설치합니다.</>,
        },
      ]} />
      <p className={styles.note}>멀티레포는 저장소를 실제로 나누지 않고, 루트 workspace 밖에 둔 소비 앱에 tarball을 설치해 흉내 냈습니다. 레지스트리, 버전 범위 해석, 피어 의존성 설치, 다른 React 버전은 이 모의에 없습니다.</p>
      <h3 className={styles.groupTitle}>읽는 방식 <span lang="en">Delivery</span></h3>
      <ExperimentOptions items={modes.map((mode) => ({ label: modeLabels[mode], description: modeDescriptions[mode] }))} />
      <p className={styles.note}>모노레포 안에서 소스를 읽을지 dist를 읽을지는 환경이 아니라 패키지 설정의 선택입니다. 그래서 결과에서 두 가지를 구분합니다.</p>
      <h3 className={styles.groupTitle}>결함 변형 <span lang="en">Defect probes</span></h3>
      <ExperimentOptions items={[
        { label: <code>files</code>, description: '패키지 package.json의 files에서 dist/styles.css를 뺍니다. 배포 파일에서만 빠집니다.' },
        { label: 'React 포함', description: 'UI 패키지를 React까지 번들에 넣어 빌드합니다(peer로 두지 않음).' },
        { label: <code>sideEffects: false</code>, description: 'CSS import가 부수효과 없는 모듈로 취급되는 설정입니다.' },
        { label: 'exports 없음', description: 'exports를 지우고 내부 파일(@playground/ds-ui/src/Button)을 직접 import합니다.' },
      ]} />
      <p className={styles.note}>같은 UI 패키지(Button·Badge·Card와 CSS 토큰)와 같은 소비 앱 코드를 쓰고, UI가 소비 앱에 닿는 경로만 바꿉니다. 측정은 저장소 안의 복사본에서 npm을 오프라인으로 실행합니다.</p>
    </>
  )
}

export function DsSteps({ mode }: { mode: Mode }) {
  const item = flow(mode)
  return (
    <>
      <p className={styles.path}>소비 앱이 UI 패키지를 읽는 경로: <code>{resolvedPaths[mode]}</code></p>
      <p>UI를 고친 뒤 소비 앱 빌드에 반영되기까지 {item.steps.length}단계, 합계 {ms(item.totalMs)}입니다.</p>
      <ol className={styles.steps}>{item.steps.map((step) => <li key={step.name}>{step.name} · {ms(step.ms)}</li>)}</ol>
    </>
  )
}

export function DsConclusion() {
  const { breaking } = data
  const changed = breaking.changedFiles
  const total = (mode: Mode) => `${flow(mode).steps.length}단계 ${number.format(flow(mode).totalMs.median)} ms`
  const options: { mode: Mode; use: string; evidence: string; avoid: string; unknown: string }[] = [
    {
      mode: 'source',
      use: '소비자가 같은 저장소의 앱뿐이고, 소비 앱의 번들러와 tsc가 패키지 소스를 직접 읽도록 설정할 수 있을 때. UI와 소비 앱을 함께 고치는 일이 잦을수록 맞습니다.',
      evidence: `반영 ${total('source')}, UI 빌드 없음. 호환을 깨는 변경 직후 타입 오류 ${breaking.afterRename.monorepoSource}건. 바뀐 파일은 한 저장소의 UI ${changed.ui.length}개와 소비 앱 ${changed.monorepoApp.length}개.`,
      avoid: '패키지를 저장소 밖에 배포하거나 배포 파일을 검증해야 할 때. files 누락과 React 번들 결함이 모두 통과했습니다.',
      unknown: 'webpack·Next.js에서 같은 조건 설정, 개발 서버 반영 속도.',
    },
    {
      mode: 'dist',
      use: '소비 앱의 번들러가 소스를 직접 읽도록 설정하기 어렵거나, 같은 저장소에서도 배포본과 같은 모양의 파일로 개발 중에 확인하고 싶을 때. React가 번들에 들어간 결함이 화면 오류로 드러납니다.',
      evidence: `반영 ${total('dist')}(UI 빌드 + 소비 앱 빌드). React 번들 결함은 빌드와 타입 검사를 통과하고 화면에서 실패.`,
      avoid: `UI를 고친 직후 타입 오류를 바로 봐야 할 때(다시 빌드하기 전까지 ${breaking.afterRename.monorepoDistBeforeRebuild}건으로 통과). files 누락도 잡지 못했고, workspaces를 패키지·앱 순서로 선언하지 않으면 전체 빌드가 실패했습니다.`,
      unknown: 'watch 빌드로 재빌드를 자동화했을 때의 비용.',
    },
    {
      mode: 'packed',
      use: '소비자가 다른 저장소나 다른 팀이고 새 버전을 받는 시점을 소비자가 고르게 해야 할 때. 모노레포 안에서도 릴리스 직전에 배포 파일을 소비자와 같은 조건으로 확인할 때.',
      evidence: `files 누락은 이 방식에서만 빌드 실패로 드러났고 React 번들 결함도 화면 오류로 드러남. 호환을 깨는 변경 직후 타입 오류 ${breaking.afterRename.packedStillOnV1}건(설치 후 ${breaking.afterRename.packedAfterUpgrade}건).`,
      avoid: `같은 사람이 UI와 소비 앱을 매일 함께 고치는 개발 루프에 상시로 쓰는 것. 반영 ${total('packed')}, 바뀐 파일이 UI 저장소 ${changed.ui.length}개와 소비 앱 저장소 ${changed.packedApp.length}개로 나뉩니다.`,
      unknown: '모의라서 레지스트리, 버전 범위, 잠금 파일, 소비 앱의 다른 React 버전이 없습니다. 멀티레포 자체의 위험은 이 실험으로 판단할 수 없습니다.',
    },
  ]
  return (
    <>
      <p className={styles.finding}>아래 판단은 이 화면의 측정을 근거로 하고, 근거 줄의 범위 안에서만 적용됩니다. 팀 구조, 릴리스 승인, CI 비용은 재지 않았습니다. 전체 근거는 <a href="https://github.com/callu9/personal-playground-react-ts/blob/main/docs/experiments/design-system-packages/results.md#무엇을-고르나">결과 보고서</a>에 있습니다.</p>
      <h3 className={styles.groupTitle}>선택지별로 언제 고르나</h3>
      <dl className={styles.tradeoffs}>
        {options.map((item) => (
          <div key={item.mode}>
            <dt>{modeLabels[item.mode]}</dt>
            <dd><strong>고르는 경우</strong> {item.use}</dd>
            <dd><strong>근거</strong> {item.evidence}</dd>
            <dd><strong>피하는 경우</strong> {item.avoid}</dd>
            <dd><strong>확인하지 못한 것</strong> {item.unknown}</dd>
          </div>
        ))}
      </dl>
      <h3 className={styles.groupTitle}>함께 쓰는 조합</h3>
      <p>측정한 조합이 아니라 위 결과를 합친 판단입니다. 같은 저장소의 일상 개발은 소스 읽기로 하고, 릴리스 전에 설치한 패키지 파일로 한 번 확인합니다. 소스 읽기가 통과시킨 files 누락과 React 번들 결함을 패키지 파일이 잡았고, 그 확인은 한 번에 약 {number.format(Math.round(flow('packed').totalMs.median / 100) / 10)}초(명령 시간)가 듭니다. 다른 결함의 발견율은 미측정입니다.</p>
      <h3 className={styles.groupTitle}>모노레포와 멀티레포는 무엇으로 고르나</h3>
      <p>이 실험의 측정만으로 환경을 고를 수는 없습니다. 소비 앱이 설치한 복사본을 읽는 순간 반영 단계가 늘고, 호환을 깨는 변경이 소비자의 업데이트 시점까지 지연되고, 배포 파일 결함이 개발 중에 드러납니다. 그래서 질문은 &quot;소비자가 저장소 밖에 있고 업데이트 시점을 소비자가 정해야 하는가&quot;입니다. 그렇다면 위 비용을 감수할 이유가 되고, 아니라면 소스 읽기가 더 짧고 오류가 빨리 보입니다. 소비자 수, 팀 경계, 릴리스 승인, CI 비용은 별도로 따져야 합니다.</p>
    </>
  )
}

export function DsResults({ selected }: { selected: Mode }) {
  const { environment, breaking, defects, workspace, consumption } = data
  const { premises } = consumption
  const defectRows: [string, Triple][] = [
    ['files에서 dist/styles.css 제외', defects.files],
    ['React를 번들에 포함', defects.bundledReact],
    ['sideEffects: false', defects.sideEffects],
  ]
  const flowText = (mode: Mode) => `${flow(mode).steps.length}단계 ${ms(flow(mode).totalMs)}`
  const verdicts = (triple: Triple) => `소스 읽기 ${verdict(triple.source).text} · dist 읽기 ${verdict(triple.dist).text}`
  const buildText = (mode: Mode) => `${ms(row(mode).build.ms!)} · ${number.format(row(mode).bundle!.jsGzipBytes)} B`
  const differences = [
    {
      what: 'UI를 고친 뒤 소비 앱 빌드에 반영되기까지',
      monorepo: `소스 읽기 ${flowText('source')} · dist 읽기 ${flowText('dist')}`,
      multirepo: flowText('packed'),
      kind: '환경 차이',
      cause: '멀티레포 소비 앱은 설치한 복사본을 읽습니다. 복사본을 새로 받으려면 버전 올리기, UI 빌드, 패키지 만들기, 재설치를 거쳐야 합니다. 모노레포는 링크가 가리키는 폴더를 그대로 읽어서, 소스 읽기는 UI를 빌드하지 않아도 반영됩니다.',
    },
    {
      what: '배포 파일 누락(files에서 dist/styles.css 제외)',
      monorepo: verdicts(defects.files),
      multirepo: verdict(defects.files.packed).text,
      kind: '환경 차이',
      cause: '링크는 패키지 폴더 전체를 보여 주므로 files 설정이 쓰이지 않습니다. 설치한 복사본에는 files에 든 파일만 있어 빠진 CSS를 찾지 못합니다(위의 전제 확인).',
    },
    {
      what: '호환을 깨는 변경 직후 소비 앱의 타입 오류',
      monorepo: `소스 읽기 ${breaking.afterRename.monorepoSource}건 · dist 읽기 ${breaking.afterRename.monorepoDistBeforeRebuild}건(UI 다시 빌드 전)`,
      multirepo: `${breaking.afterRename.packedStillOnV1}건(새 버전 설치 후 ${breaking.afterRename.packedAfterUpgrade}건)`,
      kind: '환경 차이',
      cause: '링크는 늘 현재 코드를 가리키고, 설치한 복사본은 설치한 버전에 고정됩니다. 모노레포에서도 dist로 읽으면 UI를 다시 빌드하기 전까지 이전 타입을 봅니다.',
    },
    {
      what: 'React를 번들에 포함한 결함',
      monorepo: verdicts(defects.bundledReact),
      multirepo: verdict(defects.bundledReact.packed).text,
      kind: '읽는 형태 차이',
      cause: '미리 번들한 dist 안에 React가 들어 있으면 소비 앱의 React와 두 벌이 됩니다. 소스 읽기는 소비 앱 번들러가 React를 한 번만 해결합니다. 모노레포에서도 dist로 읽으면 같은 결과입니다.',
    },
    {
      what: 'sideEffects: false',
      monorepo: verdicts(defects.sideEffects),
      multirepo: verdict(defects.sideEffects.packed).text,
      kind: '차이 없음',
      cause: 'Vite 8은 CSS import를 지우지 않았습니다. 환경이 아니라 번들러의 동작입니다. webpack은 미측정입니다.',
    },
    {
      what: '내부 파일 직접 import',
      monorepo: `exports 있음: ${defects.deepImport.withExports.ok ? '통과' : '타입 검사 실패'} · exports 없음: ${defects.deepImport.withoutExports.ok ? '통과' : '실패'}`,
      multirepo: '미측정',
      kind: '환경과 무관',
      cause: 'exports는 패키지 package.json의 설정이라 두 환경에 같이 적용됩니다. 멀티레포 쪽은 직접 재지 않았습니다.',
    },
    {
      what: '소비 앱 빌드 시간 · JS gzip',
      monorepo: `소스 읽기 ${buildText('source')} · dist 읽기 ${buildText('dist')}`,
      multirepo: buildText('packed'),
      kind: '차이 없음',
      cause: '컴포넌트가 세 개라 소비 앱이 읽는 코드가 같고 빌드 입력이 거의 같았기 때문일 수 있습니다(가설). 환경 차이는 결과물이 아니라 변경이 닿는 과정에서 나타났습니다.',
    },
  ]
  return (
    <section className={styles.results} aria-labelledby="ds-results-title">
      <h3 id="ds-results-title">모노레포와 멀티레포의 차이</h3>
      <p>{`${environment.platform} · ${environment.cpu} · Node ${environment.node} · npm ${environment.npm} · Chrome ${environment.chrome} · React ${environment.react} · Vite ${environment.vite} · TypeScript ${environment.typescript}`} · 값은 중앙값(최소–최대)입니다.</p>

      <div className={styles.resultsCard}>
        <h4>전제 확인: 소비 앱이 보는 패키지</h4>
        <p>두 환경의 소비 앱에서 <code>node_modules/@playground/ds-ui</code>가 무엇이고, 번들러가 그 안에서 읽을 수 있는 파일이 무엇인지 측정 때 기록했습니다. 아래 차이의 원인은 이 표에서 출발합니다.</p>
        <div className={`${styles.resultTable} ${styles.wrapTable}`}>
          <ExperimentTable label="소비 앱이 보는 패키지">
            <thead><tr><th scope="col">환경</th><th scope="col">node_modules의 항목</th><th scope="col">가리키는 곳</th><th scope="col">읽을 수 있는 파일</th></tr></thead>
            <tbody>
              {(['monorepo', 'multirepo'] as const).map((id) => (
                <tr key={id}>
                  <th scope="row">{id === 'monorepo' ? '모노레포' : '멀티레포'}</th>
                  <td>{premises[id].type === 'symlink' ? '심볼릭 링크' : '일반 폴더(복사본)'}</td>
                  <td><code>{premises[id].resolvesTo}</code></td>
                  <td>{premises[id].visibleEntries.join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </ExperimentTable>
        </div>
        <p className={styles.dataNote}>모노레포는 패키지 폴더 전체가, 멀티레포는 <code>files</code>에 든 파일만 보입니다.</p>
      </div>

      <div className={styles.resultsCard}>
        <h4>환경 차이가 보이는 곳과 원인</h4>
        <p>같은 UI 패키지와 같은 소비 앱 코드로 잰 값입니다. 분류는 차이가 환경에서 오는지, 모노레포 안에서 읽는 형태에서 오는지, 아예 없는지를 뜻합니다.</p>
        <div className={`${styles.resultTable} ${styles.wrapTable}`}>
          <ExperimentTable label="환경 차이">
            <thead><tr><th scope="col">관측</th><th scope="col">모노레포</th><th scope="col">멀티레포</th><th scope="col">분류</th><th scope="col">원인</th></tr></thead>
            <tbody>
              {differences.map((item) => (
                <tr key={item.what}>
                  <th scope="row">{item.what}</th>
                  <td>{item.monorepo}</td>
                  <td>{item.multirepo}</td>
                  <td>{item.kind}</td>
                  <td>{item.cause}</td>
                </tr>
              ))}
            </tbody>
          </ExperimentTable>
        </div>
      </div>

      <h3 className={styles.groupTitle}>측정 상세</h3>

      <div className={styles.resultsCard}>
        <h4>읽는 방식별 확인</h4>
        <p>소비 앱 빌드 {data.protocol.runs}회 반복. 화면은 Chrome에서 열어 제목과 버튼 스타일을 확인했습니다.</p>
        <div className={styles.resultTable}>
          <ExperimentTable label="읽는 방식별 확인">
            <thead><tr><th scope="col">방식</th><th scope="col">타입 검사 오류</th><th scope="col">소비 앱 빌드</th><th scope="col">JS gzip</th><th scope="col">CSS 토큰</th><th scope="col">화면</th></tr></thead>
            <tbody>
              {modes.map((mode) => {
                const item = row(mode)
                return (
                  <tr key={mode} className={mode === selected ? styles.selectedResult : undefined}>
                    <th scope="row">{modeLabels[mode]}</th>
                    <td>{item.typecheck.errors}</td>
                    <td>{item.build.ms ? ms(item.build.ms) : '실패'}</td>
                    <td>{item.bundle ? `${number.format(Math.round(item.bundle.jsGzipBytes / 10) / 100)} kB` : '—'}</td>
                    <td>{item.bundle?.cssHasToken ? '있음' : '없음'}</td>
                    <td>{item.page?.rendered && item.page.styled ? '정상' : '오류'}</td>
                  </tr>
                )
              })}
            </tbody>
          </ExperimentTable>
        </div>
        <p className={styles.dataNote}>멀티레포의 패키지 파일은 {consumption.tarball.fileCount}개 파일로 묶였습니다.</p>
      </div>

      <div className={styles.resultsCard}>
        <h4>UI를 고친 뒤 소비 앱 빌드에 반영되기까지</h4>
        <p>시작은 UI 소스 수정 직후, 끝은 소비 앱 빌드 결과에 새 값이 들어간 시점입니다. {data.protocol.flows}회 반복. 개발 서버 반영과 사람의 작업 시간은 포함하지 않습니다.</p>
        <div className={`${styles.resultTable} ${styles.wrapTable}`}>
          <ExperimentTable label="변경 전파 단계와 시간">
            <thead><tr><th scope="col">방식</th><th scope="col">단계별 중앙값</th><th scope="col">합계</th><th scope="col">반영 확인</th></tr></thead>
            <tbody>
              {modes.map((mode) => {
                const item = flow(mode)
                return (
                  <tr key={mode} className={mode === selected ? styles.selectedResult : undefined}>
                    <th scope="row">{modeLabels[mode]}</th>
                    <td>{item.steps.map((step) => `${step.name} ${number.format(step.ms.median)} ms`).join(' → ')}</td>
                    <td>{ms(item.totalMs)}</td>
                    <td>{item.reflected}/{item.flows}</td>
                  </tr>
                )
              })}
            </tbody>
          </ExperimentTable>
        </div>
      </div>

      <div className={styles.resultsCard}>
        <h4>호환을 깨는 변경: Button의 <code>kind</code>를 <code>variant</code>로</h4>
        <p>소비 앱 타입 검사 오류 수입니다. UI는 2.0.0으로 올립니다.</p>
        <div className={styles.resultTable}>
          <ExperimentTable label="호환을 깨는 변경과 오류 수">
            <thead><tr><th scope="col">시점</th><th scope="col">{modeLabels.source}</th><th scope="col">{modeLabels.dist}</th><th scope="col">{modeLabels.packed}</th></tr></thead>
            <tbody>
              <tr><th scope="row">변경 전</th><td>{breaking.baseline.monorepoSource}</td><td>{breaking.baseline.monorepoDist}</td><td>{breaking.baseline.packed}</td></tr>
              <tr><th scope="row">UI 수정 직후(다시 빌드·새 버전 설치 전)</th><td>{breaking.afterRename.monorepoSource}</td><td>{breaking.afterRename.monorepoDistBeforeRebuild}</td><td>{breaking.afterRename.packedStillOnV1}</td></tr>
              <tr><th scope="row">UI 다시 빌드, 새 버전 설치 후</th><td>{breaking.afterRename.monorepoSource}</td><td>{breaking.afterRename.monorepoDistAfterRebuild}</td><td>{breaking.afterRename.packedAfterUpgrade}</td></tr>
              <tr><th scope="row">소비 앱 수정 후</th><td>{breaking.fixed.monorepoSource}</td><td>{breaking.fixed.monorepoDist}</td><td>{breaking.fixed.packed}</td></tr>
            </tbody>
          </ExperimentTable>
        </div>
        <p className={styles.dataNote}>바뀐 파일: 모노레포는 한 저장소에서 UI {breaking.changedFiles.ui.length}개 + 소비 앱 {breaking.changedFiles.monorepoApp.length}개. 멀티레포는 UI 저장소 {breaking.changedFiles.ui.length}개, 소비 앱 저장소 {breaking.changedFiles.packedApp.length}개({breaking.changedFiles.packedApp.join(', ')}).</p>
      </div>

      <div className={styles.resultsCard}>
        <h4>결함은 어느 경로에서 드러나는가</h4>
        <div className={`${styles.resultTable} ${styles.wrapTable}`}>
          <ExperimentTable label="결함 변형별 결과">
            <thead><tr><th scope="col">결함</th><th scope="col">{modeLabels.source}</th><th scope="col">{modeLabels.dist}</th><th scope="col">{modeLabels.packed}</th></tr></thead>
            <tbody>
              {defectRows.map(([label, triple]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  {modes.map((mode) => {
                    const { bad, text } = verdict(triple[mode])
                    return <td key={mode} className={bad ? styles.fail : undefined}>{text}</td>
                  })}
                </tr>
              ))}
              <tr>
                <th scope="row">내부 파일 직접 import(<code>@playground/ds-ui/src/Button</code>)</th>
                <td colSpan={3}>
                  <span className={styles.fail}>exports 있음: {defects.deepImport.withExports.ok ? '통과' : '타입 검사 실패'}</span>
                  {' · '}exports 없음: {defects.deepImport.withoutExports.ok ? '통과' : '실패'}
                </td>
              </tr>
            </tbody>
          </ExperimentTable>
        </div>
        <p className={styles.dataNote}>React를 번들에 넣으면 UI의 <code>dist/index.js</code>가 {number.format(consumption.uiDistIndexJsBytes)} B에서 {number.format(defects.bundledReact.uiDistIndexJsBytes)} B가 됩니다.</p>
      </div>

      <div className={styles.resultsCard}>
        <h4>모노레포에서만 쓰는 npm workspaces 동작</h4>
        <p>npm workspaces는 루트 <code>package.json</code>의 <code>workspaces</code> 필드에 적은 폴더들을 한 묶음으로 설치하고 링크하고 스크립트를 실행하는 npm 기능입니다. 멀티레포 소비 앱에는 이 필드가 없습니다.</p>
        <div className={`${styles.resultTable} ${styles.wrapTable}`}>
          <ExperimentTable label="npm workspaces 동작">
            <thead><tr><th scope="col">조건</th><th scope="col">결과</th></tr></thead>
            <tbody>
              {workspace.specs.map((item) => (
                <tr key={item.spec}>
                  <th scope="row">소비 앱 의존성 <code>{item.spec}</code></th>
                  <td className={item.install.ok ? undefined : styles.fail}>{item.install.ok ? `설치 성공, 로컬 링크 ${item.linked ? '됨' : '안 됨'}` : `설치 실패 ${item.install.error?.replace('npm error code ', '')}`}</td>
                </tr>
              ))}
              {workspace.buildOrder.map((item) => (
                <tr key={item.workspaces.join()}>
                  <th scope="row"><code>workspaces: [{item.workspaces.map((glob) => `"${glob}"`).join(', ')}]</code>에서 <code>npm run build --workspaces</code></th>
                  <td className={item.ok ? undefined : styles.fail}>{item.ok ? '성공' : '실패'}, 실행 순서 {item.built.join(' → ')}</td>
                </tr>
              ))}
            </tbody>
          </ExperimentTable>
        </div>
        <p className={styles.dataNote}>소비 앱은 dist를 읽습니다. 빌드 순서는 의존성이 아니라 <code>workspaces</code> 선언 순서를 따랐습니다.</p>
      </div>
    </section>
  )
}
