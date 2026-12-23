import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Badge, Button, Card } from '@playground/ds-ui'
import '@playground/ds-ui/styles.css'
import { ExperimentPage, ExperimentWorkbench } from '../shared/ExperimentPage'
import { modeLabels, modes, type Mode } from './contract'
import { DsCriteria, DsOptions, DsResults, DsSteps, dsLimits } from './Results'
import styles from './design-system-packages.module.css'

function Lab() {
  const [mode, setMode] = useState<Mode>('source')
  return (
    <ExperimentPage
      experiment="design-system-packages"
      summary={{
        problem: 'UI 패키지를 같은 저장소에서 링크로 받을 때(모노레포)와 설치한 파일로 받을 때(멀티레포), 변경이 앱에 닿는 과정은 어떻게 다를까?',
        finding: <>UI를 고친 뒤 앱에 반영되기까지 패키지의 <code>src</code>를 바로 읽는 모노레포는 <strong>1단계</strong>, 멀티레포 모의는 <strong>5단계</strong>였습니다. 배포 파일에서 CSS가 빠진 실수는 멀티레포에서만 빌드가 실패했습니다.</>,
        decision: 'UI를 같은 저장소의 앱만 쓰면 src를 바로 읽는 모노레포를 고릅니다. 다른 저장소의 앱이 업데이트 시점을 정해야 하면 설치한 패키지 파일을 고릅니다.',
      }}
      situation="공용 UI의 Button을 고쳤습니다. 이 변경이 Button을 쓰는 앱에 언제, 몇 단계를 거쳐 닿는지는 UI 패키지를 앱과 같은 저장소에 두는지, 다른 저장소에서 버전을 올려 설치하는지에 따라 달라집니다."
      options={<DsOptions />}
      playground={{
        steps: [
          <><strong>{modeLabels.source}</strong>를 고릅니다. 앱이 읽는 경로가 <code>src</code>이고, UI를 고친 뒤 거치는 단계는 앱 빌드 하나입니다.</>,
          <><strong>{modeLabels.dist}</strong>로 바꿉니다. 경로가 <code>dist</code>로 바뀌고 <code>ui build</code> 단계가 앞에 붙습니다.</>,
          <><strong>{modeLabels.packed}</strong>로 바꿉니다. 경로가 링크에서 복사본으로 바뀌고 단계 수와 합계 시간이 늘어납니다.</>,
        ],
        children: (
          <ExperimentWorkbench>
            <div className={styles.controls}>
              <fieldset>
                <legend>읽는 방식</legend>
                {modes.map((id) => (
                  <label key={id}>
                    <input type="radio" name="delivery" value={id} checked={mode === id} onChange={() => setMode(id)} />
                    {modeLabels[id]}
                  </label>
                ))}
              </fieldset>
            </div>
            <DsSteps mode={mode} />
            <div className={styles.gallery}>
              <div><Button kind="primary">Save</Button> <Button kind="quiet">Cancel</Button> <Badge tone="ok">Paid</Badge> <Badge tone="warn">Pending</Badge></div>
              <Card title="Summary">Three orders are waiting for approval.</Card>
            </div>
            <p className={styles.note}>버튼과 카드는 늘 {modeLabels.source}로 받은 <code>@playground/ds-ui</code>입니다. 방식을 바꾸면 위의 경로와 단계만 바뀝니다.</p>
          </ExperimentWorkbench>
        ),
      }}
      results={<DsResults selected={mode} />}
      criteria={<DsCriteria />}
      limits={dsLimits}
    />
  )
}

createRoot(document.getElementById('root')!).render(<Lab />)
