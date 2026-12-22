import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Badge, Button, Card } from '@playground/ds-ui'
import '@playground/ds-ui/styles.css'
import { ExperimentPage, ExperimentSection, ExperimentWorkbench } from '../shared/ExperimentPage'
import { modeLabels, modes, type Mode } from './contract'
import { DsConclusion, DsOptions, DsResults, DsSteps } from './Results'
import styles from './design-system-packages.module.css'

function Lab() {
  const [mode, setMode] = useState<Mode>('source')
  return (
    <ExperimentPage
      experiment="design-system-packages"
      summary={{
        problem: 'UI 패키지를 같은 저장소에서 링크로 받을 때(모노레포)와 설치한 패키지 파일로 받을 때(멀티레포)의 차이는 무엇이고 왜 생길까?',
        finding: <>UI를 고친 뒤 소비 앱에 반영되기까지 모노레포는 <strong>1단계 약 160 ms</strong>(dist로 읽으면 2단계 약 450 ms), 멀티레포는 <strong>5단계 약 1.0초</strong>였습니다. 소비 앱이 링크된 폴더를 읽는지 설치한 복사본을 읽는지가 원인이고, 같은 이유로 배포 파일의 CSS 누락은 멀티레포에서만 빌드가 실패했습니다.</>,
        decision: '함께 바꾸는 동안은 링크로 받고, 배포할 패키지는 릴리스 전에 설치한 복사본으로 확인합니다.',
      }}
    >
      <ExperimentSection id="options">
        <DsOptions />
      </ExperimentSection>
      <ExperimentSection id="playground" description="이 화면의 컴포넌트는 모노레포 환경에서 소스 읽기로 받은 @playground/ds-ui입니다. 읽는 방식을 고르면 그 방식에서 UI 패키지가 소비 앱에 닿는 경로와 UI를 고친 뒤 거치는 단계의 측정값이 바뀝니다.">
        <ExperimentWorkbench>
          <section className={styles.controls} aria-label="Delivery" lang="en">
            <fieldset>
              <legend>Delivery</legend>
              {modes.map((id) => (
                <label key={id}>
                  <input type="radio" name="delivery" value={id} checked={mode === id} onChange={() => setMode(id)} />
                  <span lang="ko">{modeLabels[id]}</span>
                </label>
              ))}
            </fieldset>
          </section>
          <DsSteps mode={mode} />
          <div className={styles.gallery}>
            <div><Button kind="primary">Save</Button> <Button kind="quiet">Cancel</Button> <Badge tone="ok">Paid</Badge> <Badge tone="warn">Pending</Badge></div>
            <Card title="Summary">Three orders are waiting for approval.</Card>
          </div>
        </ExperimentWorkbench>
      </ExperimentSection>
      <ExperimentSection id="conclusion">
        <DsConclusion />
      </ExperimentSection>
      <ExperimentSection id="verification">
        <DsResults selected={mode} />
      </ExperimentSection>
    </ExperimentPage>
  )
}

createRoot(document.getElementById('root')!).render(<Lab />)
