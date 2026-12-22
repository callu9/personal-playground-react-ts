# 모노레포와 멀티레포의 UI 패키지 결과 보고서

[실험 목차](../README.md) · [실험 지침](README.md) · [공통 지침](../../../AGENTS.md) · [측정 원본](evidence/) · [Playground](http://127.0.0.1:5173/experiments/design-system-packages/#verification)

측정 조건: Apple M2 · macOS(darwin 27.2.0) · Node 24.18.0 · npm 11.16.0 · Chrome 158.0.8127.109 · React 19.3.1 · Vite 8.3.8 · TypeScript 7.0.2. 복사본에서 npm을 오프라인으로 실행한 로컬 모의입니다. consumer 앱(패키지를 설치해 쓰는 앱) 빌드는 5회, 변경 전파는 3회 반복했고 값은 중앙값(최소–최대)입니다. 원본: [`design-system-packages.json`](evidence/design-system-packages.json).

## 전제: 두 환경이 기술적으로 무엇이 다른가

이 보고서에서 "환경"은 **consumer 앱이 UI 패키지를 어떻게 손에 넣는가**를 뜻합니다. 같은 UI 패키지와 같은 consumer 앱 코드를 두고 이 부분만 바꿨습니다.

**모노레포 환경.** UI 패키지와 consumer 앱이 한 저장소에 있습니다. npm workspaces는 루트 `package.json`의 `workspaces` 필드에 적은 폴더들을 한 묶음으로 설치하고 링크하는 npm 기능입니다.

1. 루트 `workspaces`에 패키지 폴더(`packages/ui`)와 앱 폴더를 등록합니다.
2. `npm install`이 `node_modules/@playground/ds-ui`를 `packages/ui`로 가는 심볼릭 링크로 만듭니다.
3. consumer 앱의 번들러와 `tsc`가 `@playground/ds-ui`를 패키지 `package.json`의 `exports`로 해석하고, 링크를 따라 패키지 폴더를 그대로 읽습니다.

그래서 모노레포의 consumer 앱은 **설치한 버전이 아니라 지금 체크아웃된 코드**를 쓰고, 패키지 폴더 **전체**(`src`, 설정 파일 포함)가 보입니다. 읽는 방식은 두 가지입니다. 사용자 정의 export 조건 `playground-source`로 `src`를 consumer 앱 번들러가 직접 변환하거나(소스 읽기), 기본 조건으로 미리 빌드한 `dist`를 읽습니다(dist 읽기). 이 선택은 패키지 설정의 몫이라 모노레포 안에서도 갈립니다.

**멀티레포 환경(모의).** UI 패키지가 consumer 앱과 다른 저장소에 있다고 가정합니다. consumer 앱은 패키지를 `npm pack`으로 묶은 파일(tarball)로 받아 `npm install`하고, `node_modules/@playground/ds-ui`는 링크가 아니라 **일반 폴더(복사본)**가 됩니다. 복사본에는 패키지 `package.json`의 `files`에 든 파일만 있고, 새 코드를 받으려면 새 버전을 만들어 다시 설치해야 합니다.

두 환경의 consumer 앱에서 `node_modules/@playground/ds-ui`가 실제로 무엇인지 측정 때 기록했습니다.

| 환경 | node_modules의 항목 | 가리키는 곳 | 번들러가 읽을 수 있는 파일 |
|---|---|---|---|
| 모노레포 | 심볼릭 링크 | `packages/ui` | dist, package.json, src, tsconfig.build.json, tsconfig.json, vite.config.ts |
| 멀티레포 | 일반 폴더(복사본) | `node_modules/@playground/ds-ui` | dist, package.json |

## 환경 차이가 보이는 곳과 원인

분류는 차이가 환경에서 오는지(환경 차이), 모노레포 안에서 읽는 방식에서 오는지(읽는 방식 차이), 아예 없는지(차이 없음)를 뜻합니다.

| 관측 | 모노레포 | 멀티레포 | 분류 | 원인 |
|---|---|---|---|---|
| UI를 고친 뒤 consumer 앱 빌드에 반영되기까지 | 소스 읽기 1단계 157.6 ms (156.8–161.4) · dist 읽기 2단계 446.5 ms (446.1–470.5) | 5단계 1,017.9 ms (1,012.4–1,168.1) | 환경 차이 | 멀티레포 consumer 앱은 설치한 복사본을 읽습니다. 복사본을 새로 받으려면 버전 올리기, UI 빌드, 패키지 만들기, 재설치를 거쳐야 합니다. 모노레포는 링크가 가리키는 폴더를 그대로 읽어서 소스 읽기는 UI를 빌드하지 않아도 반영됩니다. |
| 배포 파일 누락(`files`에서 `dist/styles.css` 제외) | 소스 읽기 통과 · dist 읽기 통과 | 빌드 실패: failed to resolve import "@playground/ds-ui/styles.css" | 환경 차이 | 링크는 패키지 폴더 전체를 보여 주므로 `files` 설정이 쓰이지 않습니다. 설치한 복사본에는 `files`에 든 파일만 있어 빠진 CSS를 찾지 못합니다(위 전제 표). |
| breaking change(쓰는 쪽 코드를 고쳐야 하는 변경) 직후 consumer 앱의 타입 오류 | 소스 읽기 2건 · dist 읽기 0건(UI 다시 빌드 전) | 0건(새 버전 설치 후 2건) | 환경 차이 | 링크는 늘 현재 코드를 가리키고, 설치한 복사본은 설치한 버전에 고정됩니다. 모노레포에서도 dist로 읽으면 UI를 다시 빌드하기 전까지 이전 타입을 봅니다. |
| React를 번들에 포함한 결함 | 소스 읽기 통과 · dist 읽기 빌드 통과, 화면 오류: Cannot read properties of null (reading 'useState') | 빌드 통과, 화면 오류: Cannot read properties of null (reading 'useState') | 읽는 방식 차이 | 미리 번들한 `dist` 안에 React가 들어 있으면 consumer 앱의 React와 두 벌이 됩니다. 소스 읽기는 consumer 앱 번들러가 React를 한 번만 해결합니다. 모노레포에서도 dist로 읽으면 같은 결과입니다. |
| `sideEffects: false` | 소스 읽기 통과 · dist 읽기 통과 | 통과 | 차이 없음 | Vite 8은 CSS import를 지우지 않았습니다. 환경이 아니라 번들러의 동작입니다. webpack은 미측정입니다. |
| 내부 파일 직접 import | `exports` 있음: 타입 검사 실패 · 없음: 통과 | 미측정 | 환경과 무관 | `exports`는 패키지 `package.json`의 설정이라 두 환경에 같이 적용됩니다. 멀티레포 쪽은 직접 재지 않았습니다. |
| consumer 앱 빌드 시간 · JS gzip | 소스 읽기 163.9 ms (159.0–168.8) · 68,227 B · dist 읽기 158.4 ms (154.4–170.9) · 68,229 B | 162.1 ms (160.0–173.6) · 68,229 B | 차이 없음 | 컴포넌트가 세 개라 consumer 앱이 읽는 코드가 같고 빌드 입력이 거의 같았기 때문일 수 있습니다(가설). 환경 차이는 결과물이 아니라 변경이 닿는 과정에서 나타났습니다. |

## 무엇을 고르나

### 모노레포 · 소스 읽기

- **고르는 경우:** UI 패키지의 소비자가 같은 저장소의 앱뿐이고, consumer 앱의 번들러와 `tsc`가 패키지 소스를 직접 읽도록 설정할 수 있을 때입니다(이 실험은 Vite 8과 TypeScript의 사용자 정의 조건). UI와 consumer 앱을 함께 고치는 일이 잦을수록 맞습니다.
- **근거:** 반영이 1단계 157.6 ms로, UI 빌드 없이 consumer 앱 빌드만 거칩니다. breaking change는 UI를 고친 직후 consumer 앱 타입 오류 2건으로 보입니다. 바뀐 파일은 한 저장소의 UI 3개와 consumer 앱 1개입니다.
- **피하는 경우:** 패키지를 저장소 밖에 배포하거나 배포 파일을 검증해야 할 때는 이 방식만으로 부족합니다. `files` 누락과 React를 번들에 넣은 결함이 모두 통과했습니다.

### 모노레포 · dist 읽기

- **고르는 경우:** consumer 앱의 번들러가 패키지 소스를 직접 읽도록 설정하기 어려울 때, 또는 같은 저장소 안에서도 배포본과 같은 모양의 파일로 개발 중에 확인하고 싶을 때입니다. 패키지를 번들로 내놓는다면 React가 번들에 들어간 결함이 이 방식에서는 화면 오류로 드러납니다.
- **근거:** 반영이 2단계 446.5 ms(ui build 292.4 ms + consumer build 156.9 ms)입니다. React를 번들에 넣은 결함은 빌드와 타입 검사를 통과하고 화면에서 실패했습니다.
- **피하는 경우:** UI를 고친 직후 타입 오류를 바로 보고 싶을 때는 맞지 않습니다. UI를 다시 빌드하기 전까지 consumer 앱 타입 오류는 0건으로 이전 타입 위에서 통과합니다. `files` 누락도 잡지 못했습니다(통과). `workspaces`를 패키지, 앱 순서로 선언하지 않으면 `npm run build --workspaces`가 실패했습니다.

### 멀티레포 · 설치한 패키지 파일

- **고르는 경우:** 소비자가 다른 저장소나 다른 팀이고, 새 버전을 받는 시점을 소비자가 고르게 해야 할 때입니다. 모노레포 안에서도 릴리스 직전에 소비자와 같은 조건으로 배포 파일을 확인하는 데 씁니다.
- **근거:** `files`에서 CSS가 빠진 결함이 빌드 실패로 드러난 것은 이 방식뿐이었고, React 번들 결함도 화면 오류로 드러났습니다. breaking change 직후 consumer 앱 타입 오류는 0건이라 소비자는 새 버전을 설치하기 전까지 영향을 받지 않고, 설치한 뒤 2건이 됩니다.
- **피하는 경우:** 같은 사람이 UI와 consumer 앱을 매일 함께 고치는 개발 루프에 상시로 쓰는 것입니다. 반영이 5단계 1,017.9 ms이고, 바뀐 파일이 UI 저장소 3개와 consumer 앱 저장소 3개로 나뉩니다.

### 함께 쓰는 조합

측정한 조합이 아니라 위 결과를 합친 판단입니다. 같은 저장소의 일상 개발은 소스 읽기로 하고, 릴리스 전에 설치한 패키지 파일로 한 번 확인합니다. 소스 읽기가 통과시킨 `files` 누락과 React 번들 결함을 패키지 파일이 잡았고, 그 확인은 한 번에 약 1.0초(명령 시간)가 듭니다.

### 모노레포와 멀티레포는 무엇으로 고르나

이 실험의 측정만으로 환경을 고를 수는 없습니다. 측정이 보여 주는 것은 consumer 앱이 설치한 복사본을 읽는 순간 생기는 세 가지입니다. 반영 단계가 늘고, breaking change가 소비자가 업데이트할 때까지 지연되고, 배포 파일 결함이 개발 중에 드러납니다. 그래서 질문은 "소비자가 저장소 밖에 있고 업데이트 시점을 소비자가 정해야 하는가"입니다. 그렇다면 위 비용을 감수할 이유가 되고, 아니라면 소스 읽기가 더 짧고 오류가 빨리 보입니다. 소비자 수, 팀 경계, 릴리스 승인, CI 비용은 이 실험에 없어서 별도로 따져야 합니다.

## 읽는 방식별 확인

| 방식 | 타입 검사 오류 | consumer 앱 빌드 | JS gzip | CSS 토큰 | 화면 |
|---|---|---|---|---|---|
| 모노레포 · 소스 읽기 | 0 | 163.9 ms (159.0–168.8) | 68,227 B | 있음 | 정상 |
| 모노레포 · dist 읽기 | 0 | 158.4 ms (154.4–170.9) | 68,229 B | 있음 | 정상 |
| 멀티레포 · 설치한 패키지 파일 | 0 | 162.1 ms (160.0–173.6) | 68,229 B | 있음 | 정상 |

consumer 앱 빌드 시간과 번들 크기는 세 방식이 같았습니다. 멀티레포의 패키지 파일은 `package.json`과 `dist/`의 파일 7개, 모두 8개 파일로 묶였습니다.

## UI를 고친 뒤 반영되기까지

시작은 UI 소스 수정 직후, 끝은 consumer 앱 빌드 결과에 새 값이 들어간 시점입니다. 세 방식 모두 3회 중 3회 반영됐습니다.

| 방식 | 단계별 중앙값 | 합계 |
|---|---|---|
| 모노레포 · 소스 읽기 | consumer build 157.6 ms | 157.6 ms (156.8–161.4) |
| 모노레포 · dist 읽기 | ui build 292.4 ms → consumer build 156.9 ms | 446.5 ms (446.1–470.5) |
| 멀티레포 · 설치한 패키지 파일 | version bump 195.5 ms → ui build 288.1 ms → pack 183.2 ms → install 197.7 ms → consumer build 157.6 ms | 1,017.9 ms (1,012.4–1,168.1) |

합계는 사람이 단계를 이어서 실행하는 시간이 아니라 명령이 도는 시간입니다.

## breaking change

Button의 prop `kind`를 `variant`로 바꾸고 UI를 `2.0.0`으로 올렸습니다. 값은 consumer 앱의 타입 검사 오류 수입니다.

| 시점 | 모노레포 · 소스 읽기 | 모노레포 · dist 읽기 | 멀티레포 |
|---|---|---|---|
| 변경 전 | 0 | 0 | 0 |
| UI 수정 직후(다시 빌드·새 버전 설치 전) | 2 | 0 | 0 |
| UI를 다시 빌드하고 새 버전을 설치한 뒤 | 2 | 2 | 2 |
| consumer 앱 수정 후 | 0 | 0 | 0 |

바뀐 파일은 모노레포에서 한 저장소의 UI 3개(`package.json`, `src/Button.tsx`, `src/Card.tsx`)와 consumer 앱 1개(`src/main.tsx`)입니다. 멀티레포 모의에서는 UI 저장소 3개, consumer 앱 저장소 3개(`package-lock.json`, `package.json`, `src/main.tsx`)입니다.

소스 읽기는 UI를 고치자마자 오류가 보이고, dist 읽기와 멀티레포는 consumer 앱이 새 UI를 받을 때까지 이전 UI를 기준으로 통과합니다. consumer 앱이 업데이트 시점을 고를 수 있다는 뜻이지만 그동안 옛 버전에 머뭅니다. 어느 쪽이 나은지는 소비자의 수와 업데이트 일정에 달렸습니다.

## 결함은 어느 경로에서 드러나는가

| 결함 | 모노레포 · 소스 읽기 | 모노레포 · dist 읽기 | 멀티레포 |
|---|---|---|---|
| `files`에서 `dist/styles.css` 제외 | 통과 | 통과 | 빌드 실패: failed to resolve import "@playground/ds-ui/styles.css" |
| React를 번들에 포함 | 통과 | 빌드 통과, 화면 오류: Cannot read properties of null (reading 'useState') | 빌드 통과, 화면 오류: Cannot read properties of null (reading 'useState') |
| `sideEffects: false` | 통과 | 통과 | 통과 |

- `files` 결함은 링크가 폴더 전체를 보여 주기 때문에 모노레포의 두 읽는 방식에서 숨습니다. 타입 검사는 멀티레포에서도 통과했습니다. CSS import는 값을 쓰지 않아 타입 검사가 파일 유무를 따지지 않았기 때문입니다.
- React를 번들에 넣으면 UI의 `dist/index.js`가 970 B에서 2,789 B가 되고, UI 안의 훅이 다른 React 사본을 써서 렌더가 실패합니다. 빌드와 타입 검사는 통과합니다. 소스 읽기는 UI를 consumer 앱 번들러가 읽어서 React가 한 벌입니다.
- `sideEffects: false`는 Vite 8의 consumer 앱 빌드에서 CSS를 지우지 않았습니다(세 방식 모두 CSS 토큰이 있고 버튼 배경이 토큰 값).
- 내부 파일 `@playground/ds-ui/src/Button`을 직접 import하면 `exports`가 있을 때 `TS2307`로 막히고, `exports`를 지우면 통과했습니다. 공개 진입점 밖으로의 의존을 `exports`가 막아 줍니다.

## 모노레포에서만 쓰는 npm workspaces 동작

| 조건 | 결과 |
|---|---|
| consumer 앱 의존성 `"workspace:*"` | 설치 실패 EUNSUPPORTEDPROTOCOL |
| consumer 앱 의존성 `"*"` | 설치 성공, 로컬 링크 됨 |
| consumer 앱 의존성 `"^2.0.0"` | 설치 실패 ENOTCACHED |
| `workspaces: ["packages/*", "apps/*"]`에서 `npm run build --workspaces` | 성공. 실행 순서 @playground/ds-ui → @playground/ds-consumer |
| `workspaces: ["apps/*", "packages/*"]`에서 `npm run build --workspaces` | 실패. 실행 순서 @playground/ds-consumer → @playground/ds-ui |

`workspace:` 접두사는 pnpm 문법이라 npm에서는 거부됩니다. npm workspace는 버전 범위가 로컬 버전을 만족해야 링크하고, 만족하지 않으면 레지스트리를 조회합니다(이 측정은 오프라인이라 `ENOTCACHED`로 실패). 빌드 순서는 `workspaces` 선언 순서를 따랐고 의존성은 보지 않았습니다.

구현 중 만난 두 가지는 측정 원본이 없습니다. TypeScript 7은 `rootDir`을 지정하지 않으면 선언 파일을 `dist/src/`에 내보내 `exports`와 어긋났고(`TS5011`), `npm run build --workspaces`는 `build` 스크립트가 없는 workspace에서 실패했습니다. 각각 `rootDir: "src"`와 `--if-present`로 해결했습니다.

## 한계

- 판단은 이 보고서의 측정을 근거로 하며 각 근거 줄에 적은 범위 안에서만 적용됩니다.
- consumer 앱 한 개, 컴포넌트 세 개, 한 대의 머신입니다. 반복 횟수는 consumer 앱 빌드 5회, 변경 전파 3회입니다. 소비자가 여럿일 때의 업데이트 일정은 재지 못했습니다.
- 멀티레포는 저장소를 나눈 것이 아니라 `npm pack` tarball을 루트 workspace 밖의 consumer 앱에 설치한 모의입니다. 레지스트리 게시, 버전 범위 해석, 잠금 파일에 따른 고정, 중복 제거는 확인하지 않았습니다. 그래서 버전 불일치 같은 멀티레포 자체의 위험은 판단할 수 없습니다.
- 팀 구조, 팀 간 조율, 릴리스 승인, CI 비용, 사람이 단계를 이어서 실행하는 시간은 재지 않았습니다.
- 피어 의존성 자동 설치를 끄고(`--legacy-peer-deps`) 루트의 React를 공유했습니다. consumer 앱이 다른 React 버전을 쓰는 경우는 확인하지 않았습니다.
- 패키지를 만드는 쪽(자체 도구 설정, 릴리스 절차)의 환경 차이는 비교하지 않았습니다.
- 결함은 네 가지만 넣었습니다. 변형이 늘어나면 환경별 발견 지점이 달라질 수 있습니다. 다른 결함의 발견율은 미측정입니다. 내부 파일 직접 import는 모노레포에서만 확인했습니다.
- Vite 8로만 확인했습니다. 의존성 순서로 실행하는 Turborepo 같은 도구는 쓰지 않았습니다. Turborepo·pnpm의 영향 범위 선택과 캐시, 개발 서버 반영 속도, watch 빌드로 재빌드를 자동화한 비용은 미측정입니다. webpack·Next.js에서 같은 조건 설정이 되는지와 `sideEffects: false`의 동작도 미측정입니다.
