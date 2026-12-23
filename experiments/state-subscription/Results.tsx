import type { ReactNode } from 'react'
import { aggregate } from '../../docs/experiments/state-subscription/evidence/state-subscription-benchmark.json'
import { reportSection } from '../shared/experiment-documents'
import { ExperimentBars, ExperimentCharts, ExperimentCriteria, ExperimentOptions } from '../shared/ExperimentPage'
import { approachLabels, placementLabels, type Approach, type Interaction, type Placement, type Settings } from './contract'
import styles from './state-subscription.module.css'

interface InpRow { kind: string; approach: Approach; placement: Placement; rows: number; interaction: Interaction; cpuRate: number; loads: number; inpMs: number }
// The screen shows 1,000 rows under 4x slowdown only; results.md holds every condition.
const rows = (aggregate as unknown as InpRow[]).filter((row) => row.kind === 'inp' && row.rows === 1_000 && row.cpuRate === 4)
const approaches = Object.keys(approachLabels) as Approach[]

const approachDescription: Record<Approach, ReactNode> = {
  'context-one': '단위와 선택을 Context 값 하나에 담습니다. 값이 바뀌면 그 Context를 읽는 컴포넌트가 모두 다시 렌더링됩니다.',
  'context-split': '단위, 선택, 액션을 Context 세 개로 나눕니다. 선택이 바뀌어도 단위만 읽는 컴포넌트는 그대로입니다.',
  'zustand-full': <><code>{'useStore()'}</code>를 selector 없이 호출해 스토어 전체를 구독합니다.</>,
  'zustand-selector': <><code>{'useStore((state) => …)'}</code>처럼 selector(필요한 값만 골라 읽는 함수)로 구독합니다.</>,
}

export function StateOptions() {
  return (
    <>
      <h3 className={styles.groupTitle}>구독 방식</h3>
      <ExperimentOptions items={approaches.map((id) => ({ label: approachLabels[id], description: approachDescription[id] }))} />
      <h3 className={styles.groupTitle}>구독 위치</h3>
      <ExperimentOptions items={[
        { label: placementLabels.row, description: '행 컴포넌트가 구독합니다. 상태가 바뀌면 이름·차트·금액·버튼이 함께 다시 렌더링됩니다.' },
        { label: placementLabels.leaf, description: <>행은 <code>{'memo'}</code>로 고정하고 금액 셀과 선택 버튼만 구독합니다.</> },
      ]} />
    </>
  )
}

export function StateResults({ approach, placement }: Settings) {
  const bars = (shown: Placement, interaction: Interaction) => approaches.map((id) => ({
    label: approachLabels[id],
    value: rows.find((row) => row.approach === id && row.placement === shown && row.interaction === interaction)?.inpMs ?? 0,
    current: id === approach && shown === placement,
  }))
  return (
    <>
      <ExperimentCharts>
        <ExperimentBars title="단위 전환(₩ ↔ $) INP: 행 전체가 구독" unit="ms" items={bars('row', 'unit')} note="모든 행이 바뀌면 구독 방식을 바꿔도 다시 렌더링할 행이 줄지 않습니다." />
        <ExperimentBars title="단위 전환(₩ ↔ $) INP: 금액 셀과 버튼만 구독" unit="ms" items={bars('leaf', 'unit')} note="구독 위치를 내리면 네 방식 모두 짧아집니다." />
        <ExperimentBars best title="행 하나 선택 INP: 행 전체가 구독" unit="ms" items={bars('row', 'select')} note="Zustand selector는 선택이 바뀐 행만 다시 렌더링합니다." />
      </ExperimentCharts>
      <p className={styles.note}>행 1,000개를 CPU 4배 감속으로 쟀습니다. 값은 프로덕션 빌드를 {rows[0]?.loads ?? 0}번 로드한 INP의 중앙값입니다. <a href={reportSection('state-subscription', '측정-결과')}>렌더 횟수와 다른 행 수의 전체 표</a></p>
    </>
  )
}

export function StateCriteria() {
  return (
    <ExperimentCriteria rows={[
      {
        when: '한 값이 모든 행을 바꾼다(단위·통화·언어)',
        choose: '구독 방식은 단순하게 두고, 구독을 금액 셀로 내리거나 행 수 줄이기',
        cost: <>행을 <code>{'memo'}</code>로 고정하고 셀마다 구독하는 컴포넌트를 따로 둡니다.</>,
      },
      {
        when: '일부 행만 바뀌고(선택·펼침·강조) 행이 100개 이상이다',
        choose: 'Zustand selector (또는 상태를 행 안으로 옮기기)',
        cost: <><code>{'zustand'}</code> 의존성이 늘어납니다.</>,
      },
      {
        when: '서로 다른 상태가 한 Context에 섞여 있다',
        choose: 'Context 분리',
        cost: '같은 상태를 읽는 행 가운데 하나만 골라 렌더링할 수는 없습니다.',
      },
      {
        when: '행이 7개 안팎이다',
        choose: '어느 방식이든',
        cost: 'INP로는 방식을 가를 수 없습니다. 모든 조건의 중앙값이 48 ms였습니다.',
      },
    ]} />
  )
}

export const stateLimits = [
  '합성 데이터와 CSS·SVG만 쓴 행입니다. 행 하나의 렌더 비용이 더 큰 화면은 재지 않았습니다.',
  'Mac 한 대의 헤드리스 Chrome에서 CPU 4배 감속으로 쟀습니다. 실제 저사양 기기와 현장의 INP는 미측정입니다.',
  'INP는 8 ms 단위이고 조건당 값이 5개입니다. 8~16 ms 차이로는 우열을 판단하지 않습니다.',
  '선택 상태는 원본에 없어 이 실험이 더했습니다. 필터·정렬·호버나 여러 상태가 함께 바뀌는 경우는 재지 않았습니다.',
  <>가상화, 페이지 나누기, <code>startTransition</code>은 재지 않았습니다. 행이 1,000개 이상이면 구독 방식보다 먼저 검토할 후보입니다.</>,
]
