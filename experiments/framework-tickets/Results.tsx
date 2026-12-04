import { aggregate, bundles, environment as measuredEnvironment, lines, loads, protocol } from '../../docs/experiments/framework-tickets/evidence/framework-tickets-benchmark.json'
import { ExperimentOptions, ExperimentTable } from '../shared/ExperimentPage'
import { repositoryPath } from '../shared/experiment-documents'
import { frameworkLabels, frameworks, type Framework } from './shared/contract'
import styles from './framework-tickets.module.css'

const patterns = [
  {
    habit: '서버 상태는 TanStack Query key factory로 읽고, 저장은 onMutate에서 캐시를 먼저 바꾼 뒤 onError에서 되돌린다.',
    vue: '@tanstack/vue-query가 같은 useQuery·useMutation API를 제공해 key factory와 되돌리기 코드를 거의 그대로 옮겼습니다.',
    angular: 'httpResource가 읽기를 맡고, 저장은 HttpClient와 resource.value.update로 직접 씁니다. 되돌리기도 직접 구현합니다.',
  },
  {
    habit: '공유 UI 상태는 zustand store에서 selector로 필요한 값만 읽는다.',
    vue: 'Pinia store를 읽습니다. 구조분해하면 반응성이 끊기므로 storeToRefs가 필요합니다.',
    angular: 'service에 signal을 두고 읽는 곳에서 호출합니다. 읽은 signal만 추적하므로 selector가 필요 없습니다.',
  },
  {
    habit: '폼은 useState draft와 순수 validate 함수로 만들고, 티켓이 바뀌면 key={id}로 초기화한다.',
    vue: 'ref draft와 같은 validate를 쓰고, :key로 초기화합니다.',
    angular: 'Signal Forms의 form()에 같은 validateDraft를 validate() 규칙으로 연결합니다. key가 없어 상세를 티켓 id로 추적한 @for로 그리고, 같은 티켓의 새 객체에는 linkedSignal이 id를 비교해 draft를 지킵니다.',
  },
  {
    habit: '목록·필터·페이지는 URL에 두고 history와 useSyncExternalStore로 읽는다. memo는 기본으로 쓰지 않는다.',
    vue: 'vue-router의 query를 computed로 읽습니다. props가 같은 자식은 건너뛰지만, 행 링크처럼 탐색마다 새 객체를 만드는 computed는 바뀐 것으로 봅니다.',
    angular: 'Router의 queryParamMap을 toSignal로 읽습니다. OnPush·zoneless가 기본이라 바뀐 signal을 읽는 뷰만 갱신됩니다.',
  },
] as const

export function ReactPatterns() {
  return (
    <>
      <p className={styles.note}>업무 React 코드에서 반복해 쓰는 네 가지 패턴을 기준으로 삼았습니다. React 후보는 이 패턴 그대로, Vue·Angular 후보는 각 프레임워크의 관용구로 같은 기능을 만들었습니다.</p>
      <div className={styles.habitTable}>
        <ExperimentTable label="React 패턴과 대응하는 관용구">
          <thead><tr><th scope="col">React 패턴</th><th scope="col">Vue</th><th scope="col">Angular</th></tr></thead>
          <tbody>
            {patterns.map(({ habit, vue, angular }) => <tr key={habit}><th scope="row">{habit}</th><td>{vue}</td><td>{angular}</td></tr>)}
          </tbody>
        </ExperimentTable>
      </div>
    </>
  )
}

export function FrameworkOptions() {
  return (
    <>
      <h3 className={styles.groupTitle}>후보 <span lang="en">Framework</span></h3>
      <ExperimentOptions items={[
        { label: <span lang="en">React 19</span>, description: 'TanStack Query, zustand selector, useState draft, history와 useSyncExternalStore로 읽는 URL 상태. memo 없음.' },
        { label: <span lang="en">Vue 3.5</span>, description: '<script setup> SFC, Pinia, @tanstack/vue-query, vue-router. 빌드 전에 vue-tsc로 템플릿 타입을 검사합니다.' },
        { label: <span lang="en">Angular 22</span>, description: 'standalone 컴포넌트, signal service, httpResource, Signal Forms, Router. zoneless와 OnPush가 기본입니다.' },
      ]} />
      <h3 className={styles.groupTitle}>React 습관을 그대로 옮긴 변형 <span lang="en">Variant</span></h3>
      <ExperimentOptions items={[
        { label: 'Vue · store 구조분해', description: 'const { density } = useUiStore()로 읽어, 헤더에서 밀도를 바꿔도 표가 따라오지 않습니다.' },
        { label: 'Angular · signal 제자리 수정', description: '목록 signal 안의 티켓을 Object.assign으로 고치고 같은 배열을 set해, 낙관적 변경이 화면에 보이지 않습니다.' },
        { label: 'Angular · Observable 두 번 구독', description: 'HttpClient의 cold Observable에 async 파이프를 두 번 걸어 목록 요청이 늘어납니다.' },
        { label: 'Angular · $index로 추적', description: '@for를 $index로 추적해, 필터 뒤 다른 티켓 행에 미리보기 열림 상태가 남습니다.' },
        { label: 'Angular · linkedSignal id getter', description: 'key={id}처럼 id getter를 source로 써, 낙관적 객체가 들어올 때마다 입력과 결과 메시지가 초기화됩니다.' },
        { label: 'Angular · @if로 상세 재사용', description: '@if (selected(); as ticket)로 그려 티켓이 바뀌어도 같은 컴포넌트가 남습니다. 저장 중에 다른 티켓을 열면 앞 티켓의 저장 결과가 새 티켓 폼에 들어갑니다.' },
      ]} />
      <h3 className={styles.groupTitle}>비교용 최적화 빌드 <span lang="en">Variant</span></h3>
      <ExperimentOptions items={[
        { label: 'React · memo', description: '행을 memo로 감싸고 콜백을 고정합니다.' },
        { label: 'Vue · href 문자열', description: '행 링크 대상을 객체 대신 href 문자열로 계산해, 값이 같으면 행을 다시 그리지 않습니다.' },
      ]} />
      <p className={styles.note}>세 후보는 같은 CSS, 같은 모의 API(목록 150 ms, 저장 400 ms 지연), 같은 시드 데이터와 검증 함수를 씁니다.</p>
    </>
  )
}

export function FrameworkFinding() {
  return <>Vue는 설정을 뺀 코드가 React 295줄 대비 <strong>289줄</strong>, JS gzip <strong>53.3 kB</strong>(React 84.0, Angular 101.2 kB)였습니다. 페이지 크기 20에서는 세 후보 모두 입력 반응이 <strong>64 ms 이하</strong>였고, 1,000행에서는 후보마다 가장 느린 상호작용이 달랐습니다.</>
}

export function FrameworkDecision() {
  return <>React 패턴을 적게 바꿔 옮기려면 Vue, 템플릿 타입 오류를 빌드에서 막으려면 Angular를 고릅니다. 어느 쪽이든 React 습관이 오류 없이 화면만 틀리게 만드는 지점을 리뷰 체크리스트로 둡니다.</>
}

const pitfalls = [
  { framework: 'Vue', habit: 'store 구조분해', fix: 'storeToRefs로 읽기. 구조분해한 값은 그 순간 값으로 굳습니다.' },
  { framework: 'Vue', habit: 'computed가 매번 새 객체', fix: '같은 값이면 같은 원시값을 돌려주기. 행 링크 객체 하나로 티켓을 열 때마다 1,000행이 다시 그려졌습니다.' },
  { framework: 'Vue', habit: '한글 입력에 v-model', fix: ':value와 @input. v-model은 조합이 끝날 때까지 값을 바꾸지 않습니다.' },
  { framework: 'Angular', habit: 'signal 안의 객체를 제자리에서 수정', fix: 'value.update로 새 배열·새 객체. 같은 참조는 바뀌지 않은 것으로 봅니다.' },
  { framework: 'Angular', habit: 'key처럼 다시 만들어질 거라 기대', fix: '@if는 같은 컴포넌트를 씁니다. 티켓 id로 추적한 @for로 그려야 저장 중인 결과가 다른 티켓 폼에 들어가지 않습니다.' },
  { framework: 'Angular', habit: 'HttpClient 결과를 두 곳에서 구독', fix: 'httpResource 하나를 공유하기. 구독할 때마다 요청이 나갑니다.' },
] as const

export function FrameworkConclusion() {
  return (
    <>
      <p className={styles.note}>상황별 선택은 <a href={`${repositoryPath('docs/experiments/framework-tickets/results.md')}#무엇을-고르나`}>결과 보고서</a>에 있습니다. 아래는 React 습관 중 오류 없이 화면만 틀리게 만든 것들입니다.</p>
      <h3 className={styles.groupTitle}>조용히 틀어지는 React 습관</h3>
      <dl className={styles.tradeoffs}>
        {pitfalls.map(({ framework, habit, fix }) => <div key={habit}><dt>{framework} · {habit}</dt><dd>{fix}</dd></div>)}
      </dl>
    </>
  )
}

type Kind = 'density' | 'open' | 'save' | 'page' | 'search'
interface Row {
  candidate: string; framework: Framework; pageSize: number; kind: Kind; loads: number; interactions: number; belowThreshold: number
  worstMs: number; worstMinMs: number; worstMaxMs: number; rowRenders: number; filterCalls: number; mutations: number; listMs?: number
}
const rows = aggregate as unknown as Row[]
const environment = measuredEnvironment as Record<string, string | number>
const firstRows = loads as { candidate: string; pageSize: number; loads: number; firstRowsMs: number }[]
const codeLines = lines as Record<Framework, Record<string, { lines: number }>>
const bundleBytes = bundles as Record<Framework, { js: { gzip: number }; css: { gzip: number } }>

const candidates = [
  { id: 'react', framework: 'react', label: 'React' },
  { id: 'react-memo', framework: 'react', label: 'React · memo' },
  { id: 'vue', framework: 'vue', label: 'Vue' },
  { id: 'vue-string-href', framework: 'vue', label: 'Vue · href 문자열' },
  { id: 'angular', framework: 'angular', label: 'Angular' },
] as const
const kindLabels: Record<Kind, string> = { density: '밀도 전환', open: '티켓 열기', save: '저장', page: '다음 페이지', search: '검색어 입력' }
const concernLabels: Record<string, string> = { server: '서버 상태', url: 'URL 상태', store: '공유 UI 상태', list: '목록·필터·행', form: '처리 폼', shell: '앱 골격·진입점' }
const dependencies: Record<Framework, string> = {
  react: 'react, react-dom, @tanstack/react-query, zustand',
  vue: 'vue, pinia, @tanstack/vue-query, vue-router',
  angular: '@angular/core·common·platform-browser·router·forms, rxjs, tslib',
}

const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 })
const kb = (bytes: number) => `${(Math.round(bytes / 100) / 10).toFixed(1)} kB`
const find = (candidate: string, pageSize: number, kind: Kind) => rows.find((row) => row.candidate === candidate && row.pageSize === pageSize && row.kind === kind)
// Event Timing reports nothing under 16 ms; the measurement counts that as 0.
const ms = (value: number) => value === 0 ? '<16' : number.format(value)
const duration = (row: Row | undefined) => row ? `${ms(row.worstMs)} (${ms(row.worstMinMs)}–${ms(row.worstMaxMs)})` : '—'

function DurationTable({ pageSize, selected }: { pageSize: number; selected: Framework }) {
  const kinds = (Object.keys(kindLabels) as Kind[]).filter((kind) => rows.some((row) => row.pageSize === pageSize && row.kind === kind))
  return (
    <div className={styles.resultTable}>
      <ExperimentTable label={`페이지 크기 ${pageSize} 입력 반응`}>
        <thead><tr><th scope="col">후보</th>{kinds.map((kind) => <th key={kind} scope="col">{kindLabels[kind]}</th>)}<th scope="col">저장 후 목록 변경</th></tr></thead>
        <tbody>
          {candidates.map(({ id, framework, label }) => {
            const listMs = find(id, pageSize, 'save')?.listMs
            return (
              <tr key={id} className={framework === selected ? styles.selectedResult : undefined}>
                <th scope="row">{label}</th>
                {kinds.map((kind) => <td key={kind}>{duration(find(id, pageSize, kind))}</td>)}
                <td>{listMs === undefined ? '—' : listMs.toFixed(1)}</td>
              </tr>
            )
          })}
        </tbody>
      </ExperimentTable>
    </div>
  )
}

function ScopeTable({ pageSize, selected }: { pageSize: number; selected: Framework }) {
  const kinds = (Object.keys(kindLabels) as Kind[]).filter((kind) => rows.some((row) => row.pageSize === pageSize && row.kind === kind))
  return (
    <div className={styles.resultTable}>
      <ExperimentTable label={`페이지 크기 ${pageSize} 다시 그린 행과 DOM 변경`}>
        <thead><tr><th scope="col">후보</th>{kinds.map((kind) => <th key={kind} scope="col">{kindLabels[kind]}</th>)}</tr></thead>
        <tbody>
          {candidates.map(({ id, framework, label }) => (
            <tr key={id} className={framework === selected ? styles.selectedResult : undefined}>
              <th scope="row">{label}</th>
              {kinds.map((kind) => {
                const row = find(id, pageSize, kind)
                return <td key={kind}>{row ? `${number.format(row.rowRenders)}행 · ${number.format(row.mutations)}건` : '—'}</td>
              })}
            </tr>
          ))}
        </tbody>
      </ExperimentTable>
    </div>
  )
}

export function FrameworkResults({ selected }: { selected: Framework }) {
  const sum = (framework: Framework) => Object.keys(concernLabels).reduce((total, concern) => total + codeLines[framework][concern].lines, 0)
  return (
    <section id="framework-results" className={styles.results} aria-labelledby="framework-results-title">
      <h3 id="framework-results-title">이식 비용과 런타임 측정</h3>
      <p>{`${environment.platform} · ${environment.cpu} · Node ${environment.node} · Chrome ${environment.chrome} · React ${environment.react} · Vue ${environment.vue} · Angular ${environment['@angular/core']}`} · 행 {protocol.rows}건 · CPU {protocol.cpuRate}배 감속 · 조건마다 {protocol.loads}회 로드</p>
      <div className={styles.resultsCard}>
        <h4>관심사별 코드 줄 수 · 번들</h4>
        <div className={styles.resultTable}>
          <ExperimentTable label="이식 비용">
            <thead><tr><th scope="col">항목</th>{frameworks.map((framework) => <th key={framework} scope="col" className={framework === selected ? styles.selectedResult : undefined}>{frameworkLabels[framework]}</th>)}</tr></thead>
            <tbody>
              {Object.entries(concernLabels).map(([concern, label]) => (
                <tr key={concern}><th scope="row">{label}</th>{frameworks.map((framework) => <td key={framework}>{codeLines[framework][concern].lines}줄</td>)}</tr>
              ))}
              <tr><th scope="row">설정을 뺀 합계</th>{frameworks.map((framework) => <td key={framework}>{sum(framework)}줄</td>)}</tr>
              <tr><th scope="row">빌드·타입 설정</th>{frameworks.map((framework) => <td key={framework}>{codeLines[framework].config.lines}줄</td>)}</tr>
              <tr><th scope="row">JS · gzip</th>{frameworks.map((framework) => <td key={framework}>{kb(bundleBytes[framework].js.gzip)}</td>)}</tr>
              <tr><th scope="row">CSS · gzip</th>{frameworks.map((framework) => <td key={framework}>{kb(bundleBytes[framework].css.gzip)}</td>)}</tr>
              <tr><th scope="row">런타임 의존성</th>{frameworks.map((framework) => <td key={framework}>{dependencies[framework]}</td>)}</tr>
            </tbody>
          </ExperimentTable>
        </div>
        <p className={styles.dataNote}>줄 수는 빈 줄과 주석만 있는 줄을 뺀 값입니다. React는 루트 빌드 설정을 함께 써서 설정 줄이 0입니다. 습관 변형 분기도 줄 수에 들어 있습니다.</p>
      </div>
      {protocol.pageSizes.map((pageSize) => (
        <div key={pageSize} className={styles.resultsCard}>
          <h4>페이지 크기 {pageSize} · 상호작용별 가장 느린 입력 반응, ms</h4>
          <DurationTable pageSize={pageSize} selected={selected} />
          <h4>페이지 크기 {pageSize} · 상호작용 한 번에 다시 그린 행 · DOM 변경</h4>
          <ScopeTable pageSize={pageSize} selected={selected} />
          <p className={styles.dataNote}>
            첫 행 표시: {candidates.map(({ id, label }) => {
              const load = firstRows.find((item) => item.candidate === id && item.pageSize === pageSize)
              return load ? `${label} ${number.format(Math.round(load.firstRowsMs))} ms` : null
            }).filter(Boolean).join(' · ')} (목록 응답 지연 150 ms 포함, 전송 압축이 후보마다 달라 비교에 쓰지 않음)
          </p>
        </div>
      ))}
      <p className={styles.dataNote}>입력 반응은 Event Timing duration(입력부터 다음 페인트까지, 8 ms 단위, 16 ms 미만은 &lt;16)이며 로드마다 같은 종류에서 가장 느린 값의 중앙값(최소–최대)입니다. 저장 후 목록 변경은 저장 버튼을 누른 때부터 표 본문의 DOM이 처음 바뀔 때까지의 중앙값으로, 다음 페인트 뒤에 그려지는 낙관적 변경도 잡습니다. 다시 그린 행과 DOM 변경은 상호작용 하나의 중앙값이며 같은 값을 다시 쓴 DOM 기록도 셉니다.</p>
    </section>
  )
}
