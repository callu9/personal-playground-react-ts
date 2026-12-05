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
  return <>Vue는 설정을 뺀 코드가 <strong>289줄</strong>(React 295, Angular 381줄), 고른 라이브러리를 포함한 JS gzip이 <strong>53.3 kB</strong>(React 84.0, Angular 101.2 kB)였습니다. 페이지 크기 20에서는 세 후보 모두 입력 반응이 <strong>64 ms 이하</strong>였습니다.</>
}

export function FrameworkDecision() {
  return <>페이지를 나눈 화면에서는 입력 반응으로 갈리지 않았습니다. 라우터·폼·HTTP와 템플릿 타입 검사를 프레임워크가 정해 주길 원하면 <strong>Angular</strong>, 컴포넌트를 React와 비슷한 양으로 옮기려면 <strong>Vue</strong>를 고르고, 서버 상태 라이브러리는 그다음에 따로 고릅니다.</>
}

const pitfalls = [
  { framework: 'Vue', habit: 'store 구조분해', fix: 'storeToRefs로 읽기. 구조분해한 값은 그 순간 값으로 굳습니다.' },
  { framework: 'Vue', habit: 'computed가 매번 새 객체', fix: '같은 값이면 같은 원시값을 돌려주기. 행 링크 객체 하나로 티켓을 열 때마다 1,000행이 다시 그려졌습니다.' },
  { framework: 'Vue', habit: '한글 입력에 v-model', fix: ':value와 @input. v-model은 조합이 끝날 때까지 값을 바꾸지 않습니다.' },
  { framework: 'Angular', habit: 'signal 안의 객체를 제자리에서 수정', fix: 'value.update로 새 배열·새 객체. 같은 참조는 바뀌지 않은 것으로 봅니다.' },
  { framework: 'Angular', habit: 'key처럼 다시 만들어질 거라 기대', fix: '@if는 같은 컴포넌트를 씁니다. 티켓 id로 추적한 @for로 그려야 저장 중인 결과가 다른 티켓 폼에 들어가지 않습니다.' },
  { framework: 'Angular', habit: 'key={id}처럼 linkedSignal source에 id getter', fix: 'source에 ticket을 두고 previous.source.id가 같으면 이전 값 유지. id getter는 낙관적 객체가 들어올 때마다 입력과 결과 메시지를 지웁니다.' },
] as const

const frameworkAxes = [
  { axis: '다시 그리는 범위', react: '부모가 다시 그리면 자식도 다시 그림. 건너뛰려면 memo', vue: '읽은 반응형 값이 바뀐 컴포넌트만', angular: '읽은 signal이 바뀐 뷰만(OnPush 기본)', tradeoff: 'React는 단순한 대신 다시 그리는 범위를 직접 좁혀야 합니다. Vue·Angular는 자동으로 건너뛰는 대신 새 객체와 같은 참조를 구분해 써야 합니다. 1,000행 밀도 전환에서 다시 그린 행은 1,000 / 0 / 0이었지만 시간은 256 / 208 / 192 ms로 행 수만큼 줄지는 않았습니다.' },
  { axis: '상태를 바꾸는 방법', react: '새 값으로 교체', vue: 'ref에 대입', angular: 'signal에 새 값을 set·update', tradeoff: 'Vue는 값을 대입만으로 바꿀 수 있는 대신 store를 구조분해하면 추적이 끊깁니다. Angular는 새 참조를 만들어야 하고, 어기면 오류 없이 화면만 틀어집니다.' },
  { axis: '기본으로 주는 범위', react: 'UI 라이브러리. 라우터·서버 상태·폼은 따로', vue: '코어와 공식 라우터·Pinia', angular: '라우터·폼·HTTP를 한 버전으로', tradeoff: 'React는 고를 자유가 큰 대신 직접 만든 URL 코드에 버그가 두 개 있었습니다. Angular는 고를 일이 적은 대신 설정이 55줄이고 컴파일러가 TypeScript 6.0만 받습니다. Vue도 vue-tsc 때문에 TypeScript 6을 고정했습니다.' },
  { axis: '템플릿 타입 검사', react: 'tsc가 JSX를 함께 검사', vue: 'vue-tsc를 따로 넣어야 검사', angular: '기본 설정에서 빌드가 검사', tradeoff: 'Vue는 도구를 하나 빠뜨리면 템플릿 타입 오류가 빌드를 통과합니다.' },
  { axis: '컴포넌트를 새로 만들기', react: 'key={id}', vue: ':key', angular: 'key가 없어 @for … track id로 우회', tradeoff: 'Angular는 의도가 템플릿 구조에 묻혀, 모르고 @if로 쓰면 앞 티켓의 상태가 남습니다.' },
  { axis: '옮기는 양 · JS 번들', react: '295줄 · 84.0 kB', vue: '289줄 · 53.3 kB', angular: '381줄 · 101.2 kB', tradeoff: 'Vue가 가장 적고 Angular가 가장 많습니다. Angular의 줄 수 차이는 목록·폼·앱 골격에서 났고 습관 변형 분기와 Signal Forms 연결이 함께 들어 있습니다. 번들에는 고른 라이브러리(Vue는 vue-router·Pinia·TanStack Query)가 들어 있어 다른 라이브러리를 고르면 달라집니다(미측정). 구현 시간은 재지 않았습니다.' },
  { axis: '런타임', react: '페이지 크기 20에서 64 ms 이하', vue: '64 ms 이하', angular: '64 ms 이하', tradeoff: '페이지를 나눈 화면에서는 고르는 기준이 되지 않았습니다. 1,000행에서는 상호작용마다 빠른 후보가 달랐습니다(검색어 입력 React 80 ms, Vue 152 ms).' },
  { axis: 'React 습관이 조용히 틀어진 곳', react: '해당 없음', vue: '4가지(반응성 2, 한글 입력 1, 링크 1)', angular: '6가지(컴포넌트 수명 2, 제자리 수정, 위치 추적, HttpClient 구독, Signal Forms 규칙)', tradeoff: '개수는 만든 습관 변형 수(Vue 1개, Angular 5개)와 고른 API에 달려 있어 어느 쪽이 더 많다고 보지 않습니다. 위치 추적은 React의 index key와 같은 종류의 문제이고, 제자리 수정도 React 문서가 피하라고 하는 습관입니다(이 실험에서 React 쪽 변형은 만들지 않음). 프레임워크 자체의 차이로 볼 것은 Vue의 반응성·입력 규칙과 Angular에 key가 없는 점입니다.' },
] as const

const decisions = [
  { pick: 'Angular', when: '라우터·폼·HTTP와 템플릿 타입 검사까지 프레임워크가 한 벌로 정해 주길 원할 때', cost: '코드(381줄, React 295줄, 습관 변형 분기와 Signal Forms 연결 포함)와 JS 번들(gzip 101.2 kB, Router·Forms·HTTP 포함)이 가장 컸습니다. key가 없어 티켓마다 컴포넌트를 새로 만드는 구조를 따로 써야 했고, 모르고 @if나 linkedSignal을 key처럼 쓰면 오류 없이 앞 티켓의 상태가 남거나 입력이 지워졌습니다.' },
  { pick: 'Vue', when: '컴포넌트를 React와 비슷한 양으로 옮기고, 라우터와 store 밖의 도구는 직접 고를 때', cost: '빌드에 vue-tsc를 넣어야 템플릿 타입 오류가 빌드에서 걸립니다. 반응형 store를 구조분해하거나, 렌더마다 새 객체를 만들거나, 한글 입력에 v-model을 쓰면 오류 없이 화면만 틀어졌습니다.' },
  { pick: 'React 유지', when: '위 두 가지가 바꿀 이유가 되지 않을 때', cost: '큰 목록은 memo로 다시 그리는 범위를 직접 좁히고, 라우터 없이 만든 부분의 빈틈(수정 키 클릭, 중복 기록)을 직접 막아야 합니다.' },
] as const

const selectionSteps = [
  '런타임은 기준에서 뺐습니다. 페이지 크기 20에서는 모든 후보·상호작용이 64 ms 이하였고, 1,000행에서는 상호작용마다 빠른 후보가 달랐습니다. 목록이 느리면 어느 프레임워크든 한 번에 그리는 행 수를 먼저 줄입니다.',
  '서버 상태·폼 라이브러리도 뺐습니다. 프레임워크마다 바꿔 끼울 수 있고(Vue: TanStack Query·Pinia Colada·VeeValidate, Angular: httpResource·TanStack Angular Query·Reactive Forms), 이 실험은 한 조합씩만 만들었습니다. 서버 상태 모듈은 25·25·29줄로 차이가 작았습니다.',
  '남은 차이는 프레임워크 자체에서 났습니다. 기본으로 정해 주는 범위(Angular는 라우터·폼·HTTP와 템플릿 타입 검사까지), React 습관이 틀어지는 규칙(Vue는 반응형 값 구조분해·새 객체·한글 입력, Angular는 key가 없는 컴포넌트 수명), 옮기는 양(295·289·381줄, Angular는 습관 변형 분기와 Signal Forms 연결 포함)입니다. 틀어진 개수는 만든 변형 수에 달려 있어 비교에 쓰지 않았고, 번들은 고른 라이브러리가 함께 들어 있는 값입니다.',
  '그래서 정해 주는 범위가 중요하면 Angular, 옮기는 양을 줄이고 컴포넌트 구조(key 초기화 등)를 React와 비슷하게 두려면 Vue, 둘 다 바꿀 이유가 되지 않으면 React 유지입니다.',
] as const

const libraryChoices = [
  { concern: 'Vue · 서버 상태', choice: '@tanstack/vue-query. React와 같은 API라 서버 상태 코드가 React와 같은 25줄이었습니다. 쓰지 않은 대안은 Pinia Colada입니다.' },
  { concern: 'Vue · 공유 UI 상태', choice: 'Pinia. 공식 store지만 구조분해하면 값이 굳어 storeToRefs가 필요합니다. 값이 한두 개면 모듈에 둔 ref로도 충분합니다.' },
  { concern: 'Vue · 폼', choice: 'ref draft와 공통 검증 함수. 한글 입력은 v-model 대신 :value와 @input으로 받습니다. 필드가 많으면 VeeValidate가 대안입니다.' },
  { concern: 'Angular · 서버 상태', choice: 'httpResource와 HttpClient. 의존성은 없지만 resource는 읽기용이라 낙관적 저장과 되돌리기를 직접 씁니다. React의 onMutate 패턴을 그대로 쓰려면 TanStack Angular Query가 대안입니다.' },
  { concern: 'Angular · 공유 UI 상태', choice: '서비스에 둔 signal. 6줄로 충분하지만 갱신 규칙을 강제하지 않습니다. 상태가 커지면 NgRx Signal Store가 대안입니다.' },
  { concern: 'Angular · 폼', choice: 'Signal Forms. 내장 required()·maxLength()가 React 후보와 다르게 동작해 공통 검증 함수를 validate()로 연결했습니다. Reactive Forms로 바꿔도 공백 답변 문제는 같습니다.' },
] as const

export function FrameworkConclusion() {
  const results = repositoryPath('docs/experiments/framework-tickets/results.md')
  return (
    <>
      <h3 className={styles.groupTitle}>어떤 프레임워크를 고르나</h3>
      <p className={styles.note}><strong>페이지를 나눈 화면에서는 세 후보의 모든 상호작용이 64 ms 이하여서 입력 반응으로는 갈리지 않았습니다. 프레임워크는 라우터·폼·HTTP와 템플릿 타입 검사를 얼마나 정해 주길 원하는지와 React 습관이 어떤 규칙에서 틀어지는지로 고르고, 서버 상태·폼 라이브러리는 프레임워크를 정한 뒤 따로 고릅니다.</strong></p>
      <dl className={styles.tradeoffs}>
        {decisions.map(({ pick, when, cost }) => <div key={pick}><dt>{pick}</dt><dd>{when}</dd><dd><strong>대신</strong> {cost}</dd></div>)}
      </dl>
      <ul className={styles.note}>
        <li>서버 상태 라이브러리는 근거에서 뺐습니다. 이 실험은 Vue + TanStack Query, Angular + httpResource 한 조합씩만 만들었고, Vue는 Pinia Colada, Angular는 TanStack Angular Query로도 만들 수 있습니다.</li>
        <li>목록이 느리면 프레임워크보다 행 수가 먼저입니다. 1,000행에서는 후보마다 가장 느린 상호작용이 200 ms 이상이었고, 다시 그리는 행을 2개 이하로 줄여도 React 밀도 전환(React · memo)은 256 → 224 ms, Vue 티켓 열기(Vue · href 문자열)는 272 → 200 ms로 32 ms와 72 ms만 줄었습니다.</li>
        <li>생태계·채용·SSR·장기 유지보수와 구현 시간은 재지 않았습니다. 상황별 선택은 <a href={`${results}#무엇을-고르나`}>결과 보고서</a>에 있습니다.</li>
      </ul>
      <h3 className={styles.groupTitle}>프레임워크 선택의 트레이드오프</h3>
      <p className={styles.note}>React·Vue·Angular 칸은 이 실험 후보의 구현 방식이고, 트레이드오프는 측정과 테스트 결과에서 미루어 본 판단입니다.</p>
      <div className={styles.axisTable}>
        <ExperimentTable label="프레임워크 선택 기준별 비교">
          <thead><tr><th scope="col">기준</th><th scope="col">React</th><th scope="col">Vue</th><th scope="col">Angular</th></tr></thead>
          {/* The trade-off sits on its own full-width row so it stays readable without scrolling sideways. */}
          {frameworkAxes.map(({ axis, react, vue, angular, tradeoff }) => (
            <tbody key={axis}>
              <tr><th scope="row" rowSpan={2}>{axis}</th><td>{react}</td><td>{vue}</td><td>{angular}</td></tr>
              <tr className={styles.tradeoffRow}><td colSpan={3}><strong>트레이드오프</strong> {tradeoff}</td></tr>
            </tbody>
          ))}
        </ExperimentTable>
      </div>
      <h3 className={styles.groupTitle}>선택 과정</h3>
      <ol className={styles.note}>
        {selectionSteps.map((step) => <li key={step}>{step}</li>)}
      </ol>
      <p className={styles.note}>근거와 미측정 항목은 <a href={`${results}#프레임워크-선택과-트레이드오프`}>결과 보고서</a>에 있습니다.</p>
      <h3 className={styles.groupTitle}>라이브러리 선택</h3>
      <p className={styles.note}>프레임워크가 직접 제공하거나 공식 문서가 권하는 도구를 먼저 골랐고, 그런 도구가 없는 Vue 서버 상태만 React와 같은 TanStack Query 계열을 골랐습니다. 그래서 Vue와 Angular의 서버 상태는 다른 라이브러리이고, 이 차이는 프레임워크를 고르는 근거에서 뺐습니다. 쓰지 않은 대안은 측정하지 않았습니다. 고른 이유와 대안이 나은 경우는 <a href={`${results}#라이브러리-선택과-트레이드오프`}>결과 보고서</a>에 있습니다.</p>
      <dl className={styles.tradeoffs}>
        {libraryChoices.map(({ concern, choice }) => <div key={concern}><dt>{concern}</dt><dd>{choice}</dd></div>)}
      </dl>
      <p className={styles.note}>라이브러리를 바꾸면 달라지는 결과는 Vue가 서버 상태 코드를 그대로 옮긴 것(TanStack Query), Angular가 저장·되돌리기를 직접 쓴 것(httpResource), 번들 크기, Angular에서 공백 답변이 통과한 것(Signal Forms 내장 규칙)입니다. 다른 조합은 재지 않았습니다. <a href={`${results}#라이브러리를-바꾸면-달라지는-것`}>결과 보고서</a></p>
      <h3 className={styles.groupTitle}>조용히 틀어지는 React 습관</h3>
      <p className={styles.note}>열 가지 중 여섯 가지입니다. 전체는 <a href={`${results}#조용히-틀어지는-것`}>결과 보고서</a>에 있습니다.</p>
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
