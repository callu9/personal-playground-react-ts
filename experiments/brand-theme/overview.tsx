import { createRoot } from 'react-dom/client'
import outline from '../../docs/experiments/brand-theme/evidence/macos-brand-outline-benchmark.json'
import runtime from '../../docs/experiments/brand-theme/evidence/macos-theme-benchmark.json'
import { ExperimentComparison, ExperimentCriteria, ExperimentFrame, ExperimentOptions, ExperimentPage } from '../shared/ExperimentPage'
import { reportSection, repositoryPath } from '../shared/experiment-documents'
import styles from './overview.module.css'

const candidates = [
  {
    id: 'css-modules',
    label: 'CSS Modules + React Context',
    description: 'Context에서 읽은 테마를 영역의 CSS 변수로 설정하고, 모듈 CSS가 그 변수를 참조합니다.',
  },
  {
    id: 'styled-components',
    label: 'styled-components',
    description: 'ThemeProvider로 받은 토큰을 스타일 함수에 직접 넣어 CSS 규칙을 만듭니다.',
  },
  {
    id: 'styled-css-variables',
    label: 'styled-components + CSS 변수',
    description: 'styled-components를 그대로 쓰되 테마 값은 CSS 변수로만 넘기고, 스타일은 var(--ds-*)를 참조합니다.',
  },
  {
    id: 'tailwind',
    label: 'Tailwind CSS',
    description: 'CSS 변수에 별칭을 붙이고 bg-brand 같은 유틸리티 클래스를 씁니다.',
  },
  {
    id: 'shadcn',
    label: 'shadcn/ui + Tailwind',
    description: '프로젝트로 가져온 Button의 bg-primary 같은 기존 클래스에 CSS 변수를 연결합니다.',
  },
]

// The macOS round covers all five candidates; results.md keeps both rounds.
const measured = (id: string) => runtime.variants.find((item) => item.variant === id)!
const gzipBytes = (id: string) => measured(id).jsGzipBytes + measured(id).cssGzipBytes
// Snapshots follow Grove → Signal → Ember → Grove, so the second minus the first is what one new brand adds.
const addedRules = (id: string) => measured(id).ruleSnapshots[1].styledRules - measured(id).ruleSnapshots[0].styledRules
const editSites = (id: string) => outline.samples.find((item) => item.variant === id)!.variantEdits

function BrandOverview() {
  return (
    <ExperimentPage
      experiment="brand-theme"
      summary={{
        problem: '브랜드 색상·글꼴만 바꿀 때, 어떤 스타일링 방식이 수정 범위와 런타임 비용을 줄일까?',
        finding: <>새 토큰 하나를 연결할 때 고친 곳은 CSS Modules와 styled-components가 <strong>1곳</strong>, Tailwind 계열이 <strong>2곳</strong>이었습니다. 테마 값을 스타일에 직접 넣는 styled-components는 새 브랜드마다 CSS 규칙이 <strong>73개</strong>씩 늘었습니다.</>,
        decision: '새 화면이면 CSS Modules + React Context를 고릅니다. 기존 styled-components를 유지해야 하면 테마 값을 CSS 변수로 넘기는 방식을 고릅니다.',
      }}
      situation="계정마다 색상·글꼴·배경이 다른 대시보드를 만듭니다. 공통 디자인 토큰(색상·글꼴 같은 공통 스타일 값)은 그대로 두고, 브랜드 값을 CSS에 어떻게 연결할지 정해야 합니다."
      options={
        <>
          <ExperimentOptions items={candidates} />
          <details className={styles.codeDisclosure}>
            <summary>후보별 주입 코드</summary>
            <div className={styles.candidateGrid}>
            <article className={styles.candidateCode} aria-labelledby="modules-code">
              <h3 id="modules-code">CSS Modules + React Context</h3>
              <figure className={styles.sourceExcerpt}>
                <figcaption>Context와 영역 연결 <a href={repositoryPath('experiments/brand-theme/css-modules/theme.tsx#L8-L18')}>css-modules/theme.tsx</a></figcaption>
                <pre><code>{`<ThemeContext.Provider value={theme}>
  <ThemeRegion className={className}
    aria-label="Operations theme" data-brand={theme.brandId}>
    {children}
  </ThemeRegion>
</ThemeContext.Provider>

// ThemeRegion
const theme = useContext(ThemeContext)
if (!theme) throw new Error('ThemeRegion needs a ThemeProvider')
return <section {...props} style={themeVariables(theme.tokens)}>
  {children}
</section>`}</code></pre>
              </figure>
              <figure className={styles.sourceExcerpt}>
                <figcaption>상세 버튼이 변수를 읽는 CSS <a href="https://github.com/callu9/personal-playground-react-ts/blob/0a26ebe/experiments/brand-theme/css-modules/dashboard.module.css#L74-L75">dashboard.module.css</a></figcaption>
                <pre><code>{`.action {
  /* … */
  background: var(--ds-color-accent);
  color: var(--ds-color-on-accent);
}`}</code></pre>
              </figure>
            </article>

            <article className={styles.candidateCode} aria-labelledby="styled-code">
              <h3 id="styled-code">styled-components</h3>
              <figure className={styles.sourceExcerpt}>
                <figcaption>토큰 객체 전달 <a href="https://github.com/callu9/personal-playground-react-ts/blob/0a26ebe/experiments/brand-theme/styled-components/main.tsx#L8-L12">styled-components/main.tsx</a></figcaption>
                <pre><code>{`<ThemeProvider theme={theme.tokens}>
  <Region className={className}
    aria-label="Operations theme" data-brand={theme.brandId}>
    {children}
  </Region>
</ThemeProvider>`}</code></pre>
              </figure>
              <figure className={styles.sourceExcerpt}>
                <figcaption>상세 버튼이 토큰을 읽는 스타일 함수 <a href="https://github.com/callu9/personal-playground-react-ts/blob/0a26ebe/experiments/brand-theme/styled-components/Region.ts#L82-L83">Region.ts</a></figcaption>
                <pre><code>{`export const Region = styled.section\`
  /* … */
  .lab-action {
    /* … */
    background: \${({ theme }) => theme.color.accent};
    color: \${({ theme }) => theme.color.onAccent};
  }
  /* … */
\``}</code></pre>
              </figure>
            </article>

            <article className={styles.candidateCode} aria-labelledby="styled-variables-code">
              <h3 id="styled-variables-code">styled-components + CSS 변수</h3>
              <figure className={styles.sourceExcerpt}>
                <figcaption>변수 주입 <a href={repositoryPath('experiments/brand-theme/styled-css-variables/Region.ts#L9-L10')}>Region.ts</a></figcaption>
                <pre><code>{`export const Region = styled.section
  .attrs(({ theme }) => ({ style: themeVariables(theme) }))\`
  /* … */
\``}</code></pre>
              </figure>
              <figure className={styles.sourceExcerpt}>
                <figcaption>상세 버튼이 변수를 읽는 스타일 <a href={repositoryPath('experiments/brand-theme/styled-css-variables/Region.ts#L82')}>Region.ts</a></figcaption>
                <pre><code>{`.lab-action {
  /* … */
  background: var(--ds-color-accent);
  color: var(--ds-color-on-accent);
}`}</code></pre>
              </figure>
            </article>

            <article className={styles.candidateCode} aria-labelledby="tailwind-code">
              <h3 id="tailwind-code">Tailwind CSS</h3>
              <figure className={styles.sourceExcerpt}>
                <figcaption>영역에 CSS 변수 설정 <a href="https://github.com/callu9/personal-playground-react-ts/blob/0a26ebe/experiments/brand-theme/tailwind/Scope.tsx#L4-L6">tailwind/Scope.tsx</a></figcaption>
                <pre><code>{`<section className={className}
  style={themeVariables(theme.tokens)}
  aria-label="Operations theme" data-brand={theme.brandId}>
  {children}
</section>`}</code></pre>
              </figure>
              <figure className={styles.sourceExcerpt}>
                <figcaption>강조색 별칭 <a href="https://github.com/callu9/personal-playground-react-ts/blob/0a26ebe/experiments/brand-theme/tailwind/tokens.css#L1-L14">tailwind/tokens.css</a></figcaption>
                <pre><code>{`@theme inline {
  /* … */
  --color-brand: var(--ds-color-accent);
  --color-brand-soft: var(--ds-color-accent-soft);
  --color-brand-ink: var(--ds-color-accent-ink);
  --color-on-brand: var(--ds-color-on-accent);
}`}</code></pre>
              </figure>
              <figure className={styles.sourceExcerpt}>
                <figcaption>상세 버튼의 유틸리티 <a href="https://github.com/callu9/personal-playground-react-ts/blob/0a26ebe/experiments/brand-theme/tailwind/classes.ts#L37">tailwind/classes.ts</a></figcaption>
                <pre><code>{`action: 'inline-grid size-[31px] place-items-center rounded-[7px] bg-brand p-0 text-on-brand hover:bg-brand-ink',`}</code></pre>
              </figure>
            </article>

            <article className={styles.candidateCode} aria-labelledby="shadcn-code">
              <h3 id="shadcn-code">shadcn/ui + Tailwind</h3>
              <figure className={styles.sourceExcerpt}>
                <figcaption>공통 대시보드에 Button 연결 <a href="https://github.com/callu9/personal-playground-react-ts/blob/0a26ebe/experiments/brand-theme/shadcn/main.tsx#L10-L17">shadcn/main.tsx</a></figcaption>
                <pre><code>{`Button: (props) => <Button {...props} size="icon-sm" />,`}</code></pre>
              </figure>
              <figure className={styles.sourceExcerpt}>
                <figcaption>컴포넌트가 쓰는 토큰 연결 <a href="https://github.com/callu9/personal-playground-react-ts/blob/0a26ebe/experiments/brand-theme/shadcn/theme.css#L6-L13">shadcn/theme.css</a></figcaption>
                <pre><code>{`@theme inline {
  --color-primary: var(--ds-color-accent);
  --color-primary-foreground: var(--ds-color-on-accent);
  /* … */
}`}</code></pre>
              </figure>
              <figure className={styles.sourceExcerpt}>
                <figcaption>Button의 기본 변형 <a href="https://github.com/callu9/personal-playground-react-ts/blob/0a26ebe/experiments/brand-theme/shadcn/components/ui/button.tsx#L11">button.tsx</a></figcaption>
                <pre><code>{`default: "bg-primary text-primary-foreground hover:bg-primary/90",`}</code></pre>
              </figure>
            </article>
            </div>
          </details>
        </>
      }
      playground={{
        steps: [
          <>아래 CSS Modules 대시보드의 <strong>Demo account</strong>에서 Grove, Signal, Ember를 차례로 고릅니다. 배경색, 글꼴, 상세 버튼 색이 바뀝니다.</>,
          <><strong>Page background</strong> 문구를 봅니다. Grove는 공통 배경(<code>Default</code>)을, Signal과 Ember는 브랜드 배경(<code>Brand color</code>)을 씁니다.</>,
          <>표의 상세 버튼을 눌러 모달을 엽니다. 모달도 고른 브랜드의 글꼴과 색을 씁니다.</>,
        ],
        children: <ExperimentFrame href="./css-modules/" title="CSS Modules 브랜드 대시보드" />,
      }}
      results={
        <ExperimentComparison
          label="스타일링 방식별 측정값"
          conditions={['2026-11-26 재측정', 'macOS(Apple M2)', '다섯 후보가 같은 대시보드']}
          columns={[
            { title: '늘어난 CSS 규칙', detail: 'Chrome에서 새 브랜드를 처음 적용할 때', unit: '개', plain: true, note: 'CSS 변수 방식은 첫 브랜드에서 만든 규칙을 다시 씁니다.' },
            { title: '고친 곳', detail: '모달 테두리 토큰 하나를 추가할 때. 공통 토큰 정의는 제외', unit: '곳', plain: true, note: 'Tailwind와 shadcn/ui의 두 곳은 같은 파일이라, 둘을 함께 써도 두 곳입니다.' },
            { title: '초기 JS+CSS 크기', detail: '프로덕션 빌드, gzip', unit: 'kB', best: true, note: 'styled-components는 CSS 변수로 바꿔도 런타임 라이브러리가 번들에 남습니다.' },
          ]}
          rows={candidates.map(({ id, label }) => ({
            label,
            current: id === 'css-modules',
            values: [addedRules(id), editSites(id), gzipBytes(id) / 1_000],
          }))}
          source={<>전체 표는 <a href={reportSection('brand-theme', 'css-변수를-쓰는-styled-components-후보-macos-재측정')}>결과 보고서의 macOS 재측정</a>에 있습니다.</>}
        />
      }
      criteria={
        <ExperimentCriteria rows={[
          {
            when: '새 화면이고, 공통 토큰 위에서 브랜드의 색상·글꼴만 바꾼다',
            choose: 'CSS Modules + React Context',
            cost: '컴포넌트 변형과 포커스 같은 상태별 CSS를 직접 씁니다.',
          },
          {
            when: '기존 styled-components 화면을 유지해야 하고, 테마가 색상·글꼴 같은 값 위주다',
            choose: 'styled-components + CSS 변수',
            cost: '변수 이름이 문자열입니다. 오타는 컴파일 에러 없이 빈 값이 됩니다.',
          },
          {
            when: '컴포넌트 props로 스타일 규칙 자체를 계산해야 한다',
            choose: 'styled-components',
            cost: '테마 값을 직접 넣은 스타일은 새 브랜드마다 CSS 규칙이 늘어납니다.',
          },
          {
            when: '팀이 Tailwind 토큰과 유틸리티 규칙을 이미 쓰고 있다',
            choose: 'Tailwind CSS',
            cost: '토큰 별칭과, Tailwind가 클래스를 찾는 파일 범위를 관리합니다. 새 토큰은 두 곳을 고칩니다.',
          },
          {
            when: '쓸 컴포넌트가 정해졌고, 기존 디자인에 맞추는 비용보다 가져다 쓰는 이득이 크다',
            choose: 'shadcn/ui + Tailwind',
            cost: '가져온 코드를 직접 관리합니다. 초기 JS+CSS가 다섯 후보 중 가장 큽니다.',
          },
        ]} />
      }
      limits={[
        '등록한 브랜드의 값을 바꾸는 경우만 봤습니다. 한 문서에 브랜드 영역이 여러 개인 화면, SSR의 첫 HTML, CSP nonce는 재지 않았습니다.',
        'Vite 빌드 시간과 개발 중 색상 반영 시간은 측정마다 편차가 커서 선택 근거로 쓰지 않았습니다. 다섯 후보 모두 색상을 고치면 전체 새로고침이 일어났습니다.',
        '사람이 처음 설계하고 작성하는 시간은 후보별로 재지 않았습니다.',
        '로컬 Chrome에서만 확인했습니다. 실기기 성능, Safari·Firefox·WebView, 브랜드별 색 대비는 확인하지 않았습니다.',
        '모달은 모든 후보가 같은 React 구현을 씁니다. shadcn/ui의 Dialog는 비교하지 않았습니다.',
      ]}
    />
  )
}

createRoot(document.getElementById('root')!).render(<BrandOverview />)
