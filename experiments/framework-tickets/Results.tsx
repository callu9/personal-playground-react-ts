import { aggregate, bundles, protocol } from '../../docs/experiments/framework-tickets/evidence/framework-tickets-benchmark.json'
import { CodeExcerpt, CodeGroup, ExperimentCode, ExperimentComparison, ExperimentCriteria, ExperimentOptions, ExperimentTable } from '../shared/ExperimentPage'
import { reportSection, repositoryPath } from '../shared/experiment-documents'
import { frameworkLabels, frameworks, variants, type Framework } from './shared/contract'
import styles from './framework-tickets.module.css'

export function ReactPatterns() {
  return (
    <ul className={styles.note}>
      <li>서버 상태: TanStack Query로 읽고, 저장할 때 캐시를 먼저 바꾼 뒤 실패하면 되돌립니다.</li>
      <li>공유 UI 상태: zustand store를 selector로 읽습니다.</li>
      <li>폼: <code>useState</code> 초안과 검증 함수를 쓰고 <code>key={'{id}'}</code>로 초기화합니다.</li>
      <li>URL 상태: <code>history</code>와 <code>useSyncExternalStore</code>로 읽습니다. <code>memo</code>는 기본으로 쓰지 않습니다.</li>
    </ul>
  )
}

interface Excerpt { file: string; lines: string; code: string }
// Keyed like the habit entries of `variants`: the habit first, then what the framework recommends. Both are in the same sources
// and `conditions.variant` picks one, so `…` also stands for that condition. tests/code-excerpts.spec.ts compares each one with its source.
const habitCode: Record<string, readonly [Excerpt, Excerpt]> = {
  'store-destructure': [
    { file: 'TicketList.vue', lines: 'L14', code: 'const { density } = … useUiStore()' },
    { file: 'TicketList.vue', lines: 'L14', code: 'const { density } = … storeToRefs(useUiStore())' },
  ],
  'mutate-signal': [
    {
      file: 'tickets-store.ts',
      lines: 'L18-L20',
      code: `const list = this.list.value()
Object.assign(list?.find((item) => item.id === ticket.id) ?? {}, optimistic)
this.list.value.set(list)`,
    },
    { file: 'tickets-store.ts', lines: 'L22', code: 'this.list.value.update((list) => list && replaceTicket(list, optimistic))' },
  ],
  'double-subscribe': [
    {
      file: 'ticket-list.ts',
      lines: 'L14-L29',
      code: `function habitTotals(http: HttpClient) {
  const tickets$ = http.get<Ticket[]>(ticketsUrl(conditions.rows))
  return {
    all: tickets$.pipe(map((tickets) => tickets.length)),
    resolved: tickets$.pipe(map((tickets) => tickets.filter((ticket) => ticket.status === 'resolved').length)),
  }
}
// …
<p class="tickets-total">전체 {{ totals.all | async }}건 · 처리 완료 {{ totals.resolved | async }}건</p>`,
    },
    {
      file: 'tickets-store.ts',
      lines: 'L8-L33',
      code: `@Injectable({ providedIn: 'root' })
export class TicketsStore {
  // …
  readonly list = httpResource<Ticket[]>(() => ticketsUrl(conditions.rows))
  // …
}`,
    },
  ],
  'track-index': [
    {
      file: 'ticket-list.ts',
      lines: 'L45-L47',
      code: `@for (ticket of current().items; track … $index …) {
  <tr appTicketRow [ticket]="ticket" [selected]="ticket.id === listQuery.query().ticket"></tr>
}`,
    },
    {
      file: 'ticket-list.ts',
      lines: 'L45-L47',
      code: `@for (ticket of current().items; track … ticket.id) {
  <tr appTicketRow [ticket]="ticket" [selected]="ticket.id === listQuery.query().ticket"></tr>
}`,
    },
  ],
  'linked-source': [
    {
      file: 'ticket-detail.ts',
      lines: 'L82-L83',
      code: `private readonly draft = …
  linkedSignal({ source: () => this.ticket().id, computation: () => draftFrom(this.ticket()) })`,
    },
    {
      file: 'ticket-detail.ts',
      lines: 'L82-L84',
      code: `private readonly draft = …
  linkedSignal<Ticket, TicketDraft>({ source: this.ticket, computation: (ticket, previous) => previous?.source.id === ticket.id ? previous.value : draftFrom(ticket) })`,
    },
  ],
  'reuse-detail': [
    {
      file: 'app.ts',
      lines: 'L26-L28',
      code: `@if (selected(); as ticket) {
  <app-ticket-detail [ticket]="ticket" />
}`,
    },
    {
      file: 'app.ts',
      lines: 'L30-L52',
      code: `@for (ticket of selectedTickets(); track ticket.id) {
  <app-ticket-detail [ticket]="ticket" />
}
// …
protected readonly selectedTickets = computed(() => {
  const ticket = this.selected()
  return ticket ? [ticket] : []
})`,
    },
  ],
}

function HabitCode() {
  return (
    <ExperimentCode summary="습관 변형별 코드">
      <p>습관 코드와 권하는 코드는 같은 소스에 있고, 주소의 <code>variant</code> 값이 하나를 고릅니다. <code>…</code>는 생략한 줄이거나 그 값을 보는 조건입니다.</p>
      {frameworks.flatMap((framework) => Object.entries(variants[framework]).filter(([, { kind }]) => kind === 'habit').map(([id, { label }]) => (
        <CodeGroup key={id} title={`${frameworkLabels[framework]} · ${label}`}>
          {habitCode[id].map(({ file, lines, code }, index) => (
            <CodeExcerpt key={index} label={index ? '권하는 코드' : '습관 코드'} href={repositoryPath(`frameworks/${framework}/experiments/framework-tickets/${file}#${lines}`)} file={file} code={code} />
          ))}
        </CodeGroup>
      )))}
    </ExperimentCode>
  )
}

export function FrameworkOptions() {
  return (
    <>
      <ExperimentOptions items={[
        { label: 'React 19', description: '쓰던 React 패턴 그대로입니다. URL 상태는 라우터 없이 직접 만들었습니다.' },
        { label: 'Vue 3.5', description: 'Pinia, TanStack Vue Query, vue-router를 씁니다. 템플릿 타입은 vue-tsc를 따로 넣어야 검사합니다.' },
        { label: 'Angular 22', description: 'signal, httpResource, Signal Forms, Router를 씁니다. 라우터·폼·HTTP가 같은 버전으로 함께 배포됩니다.' },
      ]} />
      <p>세 후보는 CSS, 모의 API, 시드 데이터, 검증 함수가 같습니다. 습관 변형은 React 습관을 그대로 옮긴 코드로, 직접 해보기의 ‘변형’에서 고릅니다. React의 <code>memo</code>와 Vue의 href 문자열 변형은 습관이 아니라 다시 그리는 범위를 비교하는 최적화 빌드입니다.</p>
      <HabitCode />
    </>
  )
}

interface Row { candidate: string; pageSize: number; worstMs: number }
const rows = aggregate as unknown as Row[]
const slowestDetail = `가장 느린 상호작용의 Event Timing duration. 티켓 ${protocol.rows.toLocaleString('ko-KR')}건, CPU ${protocol.cpuRate}배 감속, ${protocol.loads}회 로드의 중앙값`
const slowest = (framework: Framework, pageSize: number) => Math.max(...rows.filter((row) => row.candidate === framework && row.pageSize === pageSize).map((row) => row.worstMs))

const failures = [
  { habit: 'Vue · 훅이 돌려준 값처럼 store를 구조분해', wrong: '헤더의 촘촘하게 보기를 눌러도 표 간격이 그대로입니다.', fix: 'storeToRefs로 읽습니다.' },
  { habit: 'Angular · 객체를 제자리에서 고치기', wrong: '저장 중 목록이 바뀌지 않고, 실패한 뒤에는 저장 안 된 값이 남습니다.', fix: 'value.update로 새 배열과 새 객체를 만듭니다.' },
  { habit: 'Angular · 같은 요청 결과를 두 곳에서 구독', wrong: 'HttpClient Observable은 구독마다 요청해, 목록 요청이 1건에서 3건이 됩니다.', fix: 'httpResource 하나를 공유합니다.' },
  { habit: 'Angular · 목록 key를 위치로 주기($index)', wrong: '필터를 바꾸면 미리보기 열림 상태가 다른 티켓에 남습니다.', fix: 'track ticket.id로 추적합니다.' },
  { habit: 'Angular · key={id}처럼 id만 보고 초기화(linkedSignal)', wrong: '저장하는 순간 입력과 결과 메시지가 지워집니다.', fix: 'source에 ticket을 두고 id가 같으면 이전 값을 유지합니다.' },
  { habit: 'Angular · @if가 key처럼 상세 화면을 새로 만들 거라 기대', wrong: '저장 중에 다른 티켓을 열면 앞 티켓의 저장 결과가 새 폼에 들어갑니다.', fix: '한 항목 목록을 @for … track ticket.id로 그립니다.' },
]

export function FrameworkResults({ selected }: { selected: Framework }) {
  return (
    <>
      <ExperimentComparison
        label="프레임워크별 번들 크기와 입력 반응"
        conditions={['프로덕션 빌드', '세 후보가 같은 CSS와 모의 API']}
        columns={[
          { title: 'JS 번들 크기', detail: 'gzip, 고른 라이브러리 포함', unit: 'kB', best: true },
          { title: '입력 반응 · 페이지 크기 20', detail: slowestDetail, unit: 'ms' },
          { title: '입력 반응 · 페이지 크기 1,000', detail: slowestDetail, unit: 'ms', note: 'React는 밀도 전환, Vue와 Angular는 티켓 열기가 가장 느렸습니다.' },
        ]}
        rows={frameworks.map((id) => ({
          label: frameworkLabels[id],
          current: id === selected,
          values: [Math.round(bundles[id].js.gzip / 100) / 10, slowest(id, 20), slowest(id, 1000)],
        }))}
        source={<><a href={reportSection('framework-tickets', '이식-비용')}>코드 줄 수</a>와 <a href={reportSection('framework-tickets', '런타임')}>상호작용별 시간</a>은 결과 보고서에 있습니다.</>}
      />
      <ExperimentTable
        title="에러 없이 잘못 동작한 React 습관"
        columns={['옮긴 습관', '잘못된 동작', '고친 방법']}
        rows={failures.map(({ habit, wrong, fix }) => [habit, wrong, fix])}
      />
      <p className={styles.note}><a href={reportSection('framework-tickets', '에러-없이-잘못-동작하는-것')}>한글 입력을 비롯한 나머지 함정</a>은 결과 보고서에 있습니다.</p>
    </>
  )
}

export function FrameworkCriteria() {
  return (
    <ExperimentCriteria rows={[
      {
        when: '라우터·폼·HTTP와 템플릿 타입 검사까지 프레임워크가 정해 주길 원한다',
        choose: 'Angular',
        cost: '코드와 JS 번들이 가장 컸습니다. React의 key가 없어, 티켓마다 컴포넌트를 새로 만들려면 @for … track을 써야 합니다.',
      },
      {
        when: '컴포넌트를 React와 비슷한 코드 양으로 옮기고, 라우터·store 말고는 도구를 직접 고른다',
        choose: 'Vue',
        cost: '템플릿 타입 오류를 빌드에서 잡으려면 vue-tsc를 넣어야 합니다. store 구조분해, 렌더링마다 새로 만드는 객체, 한글 입력의 v-model은 에러 없이 잘못 동작합니다.',
      },
      {
        when: '위 두 가지가 필요 없다',
        choose: 'React 유지',
        cost: '큰 목록은 memo로 다시 그리는 범위를 직접 좁힙니다. 라우터 없이 만든 부분의 Cmd/Ctrl/Shift/Alt+클릭과 중복 기록도 직접 막습니다.',
      },
    ]} />
  )
}

export const frameworkLimits = [
  '서버 상태·폼 라이브러리는 프레임워크마다 한 조합만 만들었습니다. 다른 조합의 코드 양과 번들은 재지 않았습니다.',
  '습관 변형은 한 사람이 React 습관을 상상해 옮긴 코드입니다. 실제 팀에서 얼마나 자주 나오는지는 모릅니다.',
  'Mac 한 대의 헤드리스 Chrome과 로컬 모의 API에서 쟀습니다. 실기기, 실서버, 현장 INP는 재지 않았습니다.',
  'URL 상태는 React만 직접 만들었고 번들러도 후보마다 다릅니다. 시간과 번들 차이에는 그 영향이 섞여 있습니다.',
  '생태계, 채용, SSR, 장기 유지보수, 구현 시간은 재지 않았습니다.',
]
