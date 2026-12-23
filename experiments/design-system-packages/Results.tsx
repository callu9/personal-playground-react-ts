import report from '../../docs/experiments/design-system-packages/evidence/design-system-packages.json'
import { reportSection } from '../shared/experiment-documents'
import { ExperimentComparison, ExperimentCriteria, ExperimentOptions } from '../shared/ExperimentPage'
import { modeDescriptions, modeLabels, modes, resolvedPaths, type Mode } from './contract'
import styles from './design-system-packages.module.css'

interface Observation {
  build: { ok: boolean }
  page?: { rendered: boolean }
}
interface Report {
  protocol: { flows: number }
  propagation: { mode: Mode; steps: { name: string; ms: { median: number } }[]; totalMs: { median: number } }[]
  breaking: { afterRename: Record<'monorepoSource' | 'monorepoDistBeforeRebuild' | 'packedStillOnV1' | 'monorepoDistAfterRebuild' | 'packedAfterUpgrade', number> }
  defects: Record<'files' | 'bundledReact', Record<Mode, Observation>>
}
// The screen shows what separates the modes; results.md holds every table and condition.
const data = report as unknown as Report

const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 })
const flow = (mode: Mode) => data.propagation.find((item) => item.mode === mode)!

export function DsOptions() {
  return (
    <>
      <ExperimentOptions items={modes.map((mode) => ({ label: modeLabels[mode], description: modeDescriptions[mode] }))} />
      <p>세 방식은 같은 UI 패키지와 같은 consumer 앱(패키지를 설치해 쓰는 앱) 코드를 씁니다. 멀티레포는 저장소를 나누지 않고, workspace 밖에 둔 앱에 패키지 파일을 설치해 흉내 냈습니다.</p>
    </>
  )
}

export function DsSteps({ mode }: { mode: Mode }) {
  const item = flow(mode)
  return (
    <div className={styles.path}>
      <p>consumer 앱이 읽는 경로: <code>{resolvedPaths[mode]}</code></p>
      <p>UI를 고친 뒤 앱 빌드에 반영되기까지 {item.steps.length}단계, 합계 {number.format(item.totalMs.median)} ms입니다.</p>
      <ol aria-label="반영 단계">{item.steps.map((step) => <li key={step.name}><code>{step.name}</code> {number.format(step.ms.median)} ms</li>)}</ol>
    </div>
  )
}

function verdict({ build, page }: Observation) {
  if (!build.ok) return <span className={styles.fail}>빌드 실패</span>
  if (page && !page.rendered) return <span className={styles.fail}>화면 오류</span>
  return '통과'
}

export function DsResults({ selected }: { selected: Mode }) {
  const { afterRename } = data.breaking
  const typeErrors: Record<Mode, string> = {
    source: `바로 ${afterRename.monorepoSource}건`,
    dist: `UI 빌드 전 ${afterRename.monorepoDistBeforeRebuild}건, 후 ${afterRename.monorepoDistAfterRebuild}건`,
    packed: `새 버전 설치 전 ${afterRename.packedStillOnV1}건, 후 ${afterRename.packedAfterUpgrade}건`,
  }
  return (
    <ExperimentComparison
      label="읽는 방식별 반영 시간과 실수가 드러나는 방식"
      conditions={['같은 UI 패키지와 consumer 앱', 'Mac 한 대, npm 오프라인']}
      columns={[
        { title: '반영 시간', detail: `UI를 고친 뒤 앱 빌드에 반영되기까지의 명령 시간, ${data.protocol.flows}회의 중앙값`, unit: 'ms', best: true },
        { title: 'CSS 누락', detail: <>package.json의 <code>files</code>에서 CSS를 뺐을 때</> },
        { title: 'React 번들 포함', detail: 'React를 패키지 번들에 넣었을 때' },
        { title: '타입 오류가 보이는 때', detail: 'Button의 prop 이름을 바꾼 뒤. 쓰는 쪽 코드를 고쳐야 하는 변경(breaking change)' },
      ]}
      rows={modes.map((mode) => ({
        label: modeLabels[mode],
        current: mode === selected,
        values: [flow(mode).totalMs.median, verdict(data.defects.files[mode]), verdict(data.defects.bundledReact[mode]), typeErrors[mode]],
      }))}
      source={<>실수는 일부러 냈습니다. <a href={reportSection('design-system-packages', 'ui를-고친-뒤-반영되기까지')}>단계별 시간</a>과 <a href={reportSection('design-system-packages', '결함은-어느-경로에서-드러나는가')}>실수별 오류 내용</a>은 결과 보고서에 있습니다.</>}
    />
  )
}

export function DsCriteria() {
  return (
    <ExperimentCriteria rows={[
      {
        when: 'UI를 쓰는 앱이 같은 저장소에만 있고, 앱의 번들러와 tsc가 패키지의 src를 읽을 수 있다',
        choose: modeLabels.source,
        cost: 'CSS 누락과 React 번들 포함이 빌드와 화면에서 드러나지 않습니다.',
      },
      {
        when: '앱의 번들러가 패키지의 src를 읽을 수 없다',
        choose: modeLabels.dist,
        cost: 'UI를 다시 빌드하기 전까지 breaking change가 타입 오류로 보이지 않습니다.',
      },
      {
        when: '앱이 다른 저장소나 다른 팀에 있고, 새 버전을 받는 시점을 그쪽이 정한다',
        choose: modeLabels.packed,
        cost: `반영에 ${flow('packed').steps.length}단계가 들고, 새 버전을 설치하기 전까지 앱은 옛 UI를 씁니다.`,
      },
      {
        when: '같은 저장소에서 개발하지만 패키지를 밖에도 배포한다',
        choose: '평소에는 소스 읽기, 릴리스 전에 설치한 패키지 파일로 확인',
        cost: `확인할 때마다 명령 시간 약 ${(flow('packed').totalMs.median / 1000).toFixed(1)}초가 더 듭니다.`,
      },
    ]} />
  )
}

export const dsLimits = [
  '멀티레포는 모의입니다. 레지스트리 게시, 버전 범위 해석, 잠금 파일, 앱이 다른 React 버전을 쓰는 경우는 확인하지 않았습니다.',
  'consumer 앱 한 개와 컴포넌트 세 개를 Mac 한 대에서 쟀습니다. 팀 조율, 릴리스 승인, CI 비용, 사람이 단계를 이어 실행하는 시간은 재지 않았습니다. 이 결과만으로 모노레포와 멀티레포를 정할 수는 없습니다.',
  'Vite 8로만 확인했습니다. webpack, Next.js, Turborepo, pnpm, 개발 서버의 반영 속도는 재지 않았습니다.',
  '실수는 네 가지만 넣었습니다. 평소의 소스 읽기와 릴리스 전 확인을 함께 쓰는 방식은 따로 재지 않고 결과를 합쳐 판단했습니다.',
]
