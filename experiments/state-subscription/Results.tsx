import type { ReactNode } from 'react'
import { aggregate } from '../../docs/experiments/state-subscription/evidence/state-subscription-benchmark.json'
import { reportSection, repositoryPath } from '../shared/experiment-documents'
import { CodeExcerpt, CodeGroup, ExperimentCode, ExperimentComparison, ExperimentCriteria, ExperimentOptions } from '../shared/ExperimentPage'
import { approachLabels, placementLabels, type Approach, type Interaction, type Placement, type Settings } from './contract'

interface InpRow { kind: string; approach: Approach; placement: Placement; rows: number; interaction: Interaction; cpuRate: number; loads: number; inpMs: number }
// The screen shows 1,000 rows under 4x slowdown only; results.md holds every condition.
const rows = (aggregate as unknown as InpRow[]).filter((row) => row.kind === 'inp' && row.rows === 1_000 && row.cpuRate === 4)
const approaches = Object.keys(approachLabels) as Approach[]

const approachDescription: Record<Approach, ReactNode> = {
  'context-one': '단위와 선택을 Context 하나에 담습니다. 둘 중 하나만 바뀌어도 그 Context를 읽는 컴포넌트가 모두 다시 렌더링됩니다.',
  'context-split': '단위, 선택, 액션을 Context 셋으로 나눕니다. 선택이 바뀌어도 단위만 읽는 컴포넌트는 그대로입니다.',
  'zustand-full': <><code>{'useStore()'}</code>로 스토어 전체를 구독합니다.</>,
  'zustand-selector': <><code>{'useStore((state) => …)'}</code>로 필요한 값만 구독합니다.</>,
}

const source = (file: string, lines: string) => ({ href: repositoryPath(`experiments/state-subscription/${file}#${lines}`), file })

// Copied from the linked lines; tests/code-excerpts.spec.ts compares each one with its source.
const approachCode: Record<Approach, { lines: string; code: string }> = {
  'context-one': {
    lines: 'L22-L34',
    code: `const Context = createContext<State>(null as never)
// …
useIsWon: () => useContext(Context).isWon,
useSelected: (id) => useContext(Context).selectedId === id,
useToggle: () => useContext(Context).toggle,
useSelect: () => useContext(Context).select,`,
  },
  'context-split': {
    lines: 'L39-L54',
    code: `const Unit = createContext(true)
const Selected = createContext<string | null>(null)
const Actions = createContext<Pick<State, 'toggle' | 'select'>>(null as never)
// …
useIsWon: () => useContext(Unit),
useSelected: (id) => useContext(Selected) === id,
useToggle: () => useContext(Actions).toggle,
useSelect: () => useContext(Actions).select,`,
  },
  'zustand-full': {
    lines: 'L68-L71',
    code: `useIsWon: () => useStore().isWon,
useSelected: (id) => useStore().selectedId === id,
useToggle: () => useStore().toggle,
useSelect: () => useStore().select,`,
  },
  'zustand-selector': {
    lines: 'L76-L79',
    code: `useIsWon: () => useStore((state) => state.isWon),
useSelected: (id) => useStore((state) => state.selectedId === id),
useToggle: () => useStore((state) => state.toggle),
useSelect: () => useStore((state) => state.select),`,
  },
}

export function StateOptions() {
  return (
    <>
      <ExperimentOptions title="구독 방식" items={approaches.map((id) => ({ label: approachLabels[id], description: approachDescription[id] }))} />
      <ExperimentOptions title="구독 위치" items={[
        { label: placementLabels.row, description: '행이 구독합니다. 상태가 바뀌면 이름·차트·금액·버튼이 함께 다시 렌더링됩니다.' },
        { label: placementLabels.leaf, description: <>행은 <code>{'memo'}</code>로 고정하고 금액 셀과 선택 버튼이 구독합니다.</> },
      ]} />
      <ExperimentCode summary="후보별 구독 코드">
        <CodeGroup title="구독 방식별 훅">
          {approaches.map((id) => <CodeExcerpt key={id} label={approachLabels[id]} {...source('bindings.tsx', approachCode[id].lines)} code={approachCode[id].code} />)}
        </CodeGroup>
        <CodeGroup title="구독 위치별 행 컴포넌트">
          <CodeExcerpt label={placementLabels.row} {...source('screen.tsx', 'L41-L57')} code={`function SubscribedRow({ stock }: { stock: Stock }) {
  renders.row++
  const isWon = useIsWon()
  const selected = useSelected(stock.code)
  const select = useSelect()
  return (
    <li className={styles.row} data-selected={selected}>
      {/* … */}
      <span className={styles.amount}>{formatAmount(stock.currentPrice, isWon)}</span>
      {/* … */}
    </li>
  )
}`} />
          <div>
            <CodeExcerpt label={`${placementLabels.leaf} · 행`} {...source('screen.tsx', 'L60-L73')} code={`const LeafRow = memo(function LeafRow({ stock }: { stock: Stock }) {
  renders.row++
  return (
    <li className={styles.row}>
      {/* … */}
      <Amount krw={stock.currentPrice} />
      {/* … */}
      <SelectButton id={stock.code} />
    </li>
  )
})`} />
            <CodeExcerpt label={`${placementLabels.leaf} · 금액 셀`} {...source('screen.tsx', 'L28-L31')} code={`function Amount({ krw }: { krw: number }) {
  renders.amount++
  return <span className={styles.amount}>{formatAmount(krw, useIsWon())}</span>
}`} />
          </div>
        </CodeGroup>
      </ExperimentCode>
    </>
  )
}

export function StateResults({ approach, placement }: Settings) {
  const inp = (id: Approach, placement: Placement, interaction: Interaction) =>
    rows.find((row) => row.approach === id && row.placement === placement && row.interaction === interaction)?.inpMs ?? 0
  return (
    <ExperimentComparison
      label="구독 방식별 INP"
      conditions={['행 1,000개', 'CPU 4배 감속', `프로덕션 빌드를 ${rows[0]?.loads ?? 0}번 로드한 INP 중앙값`]}
      columns={[
        { title: '단위 전환 · 행이 구독', detail: '모든 행이 바뀜', unit: 'ms', current: placement === 'row', note: '다시 렌더링할 행 수가 네 방식 모두 같습니다.' },
        { title: '단위 전환 · 셀이 구독', detail: '금액 셀과 버튼만 다시 렌더링', unit: 'ms', current: placement === 'leaf' },
        { title: '행 선택 · 행이 구독', detail: '한 행만 바뀜', unit: 'ms', best: true, current: placement === 'row', note: 'selector는 선택이 바뀐 행만 다시 렌더링합니다.' },
      ]}
      rows={approaches.map((id) => ({
        label: approachLabels[id],
        current: id === approach,
        values: [inp(id, 'row', 'unit'), inp(id, 'leaf', 'unit'), inp(id, 'row', 'select')],
      }))}
      source={<a href={reportSection('state-subscription', '측정-결과')}>렌더 횟수와 다른 행 수의 전체 표</a>}
    />
  )
}

export function StateCriteria() {
  return (
    <ExperimentCriteria rows={[
      {
        when: '한 값이 모든 행을 바꾼다 (단위·통화·언어)',
        choose: '구독을 금액 셀로 내리거나 행 수 줄이기',
        cost: <>행을 <code>{'memo'}</code>로 감싸고, 구독하는 셀 컴포넌트를 따로 만듭니다.</>,
      },
      {
        when: '일부 행만 바뀌고 (선택·펼침·강조) 행이 100개 이상이다',
        choose: 'Zustand selector (또는 상태를 행 안으로 옮기기)',
        cost: <><code>{'zustand'}</code> 의존성이 하나 늘어납니다.</>,
      },
      {
        when: '서로 다른 상태가 한 Context에 섞여 있다',
        choose: 'Context 분리',
        cost: '같은 상태를 읽는 행 가운데 바뀐 행만 다시 렌더링하지는 못합니다.',
      },
      {
        when: '행이 7개 안팎이다',
        choose: '어느 방식이든',
        cost: '모든 조건의 INP 중앙값이 48 ms로 같았습니다.',
      },
    ]} />
  )
}

export const stateLimits = [
  '합성 데이터와 CSS·SVG만 쓴 행입니다. 행 하나의 렌더 비용이 더 큰 화면은 재지 않았습니다.',
  'Mac 한 대의 헤드리스 Chrome에서 CPU 4배 감속으로 쟀습니다. 저사양 기기와 실사용자의 INP는 재지 않았습니다.',
  'INP는 8 ms 단위이고 조건당 값이 5개입니다. 8~16 ms 차이로는 우열을 판단하지 않습니다.',
  '선택 상태는 원본에 없어 이 실험이 더했습니다. 필터·정렬·호버나 여러 상태가 함께 바뀌는 경우는 재지 않았습니다.',
  <>가상화, 페이지 나누기, <code>startTransition</code>은 재지 않았습니다. 행이 1,000개 이상이면 구독 방식보다 먼저 검토할 후보입니다.</>,
]
