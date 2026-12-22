# 모노레포와 멀티레포의 UI 패키지 실험 지침

[실험 목차](../README.md) · [공통 지침](../../../AGENTS.md) · [결과 보고서](results.md) · [환경 차이와 원인](results.md#환경-차이가-보이는-곳과-원인) · [측정 원본](evidence/)

## 질문

디자인시스템 UI 패키지를 모노레포에서 쓸 때와 멀티레포에서 쓸 때, consumer 앱(패키지를 설치해 쓰는 앱)이 패키지를 받는 과정이 기술적으로 어떻게 다르고 그 차이가 어떤 결과로 나타나는가?

1. UI를 고친 뒤 consumer 앱 빌드에 반영되기까지 몇 단계, 몇 ms가 드는가?
2. 배포 파일 누락, React 중복, 내부 파일 직접 import 같은 결함이 어느 환경과 읽는 방식에서 드러나는가?
3. breaking change(쓰는 쪽 코드를 고쳐야 하는 변경)인 prop 이름 변경이 consumer 앱에 언제, 얼마나 닿는가?

## 용어

| 용어 | 뜻 |
|---|---|
| 환경 | consumer 앱이 UI 패키지를 손에 넣는 방법. 모노레포 또는 멀티레포(모의) |
| 읽는 방식 | consumer 앱이 읽는 패키지 파일의 형태. 화면의 선택지는 `모노레포 · 소스 읽기`, `모노레포 · dist 읽기`, `멀티레포 · 설치한 패키지 파일` |
| 결함 변형 | 실수가 어디에서 드러나는지 보려고 일부러 망가뜨린 패키지 설정 |
| 변경 전파 | UI 소스를 고친 뒤 consumer 앱 빌드 결과에 새 값이 들어가기까지의 과정 |
| 환경 차이 | 결과의 차이가 환경에서 오는 경우 |
| 읽는 방식 차이 | 결과의 차이가 모노레포 안에서 읽는 방식에서 오는 경우 |

## 전제: 두 환경이 기술적으로 무엇이 다른가

이 실험에서 "환경"은 **consumer 앱이 UI 패키지를 어떻게 손에 넣는가**입니다. UI 패키지(`packages/ui`)와 consumer 앱 코드는 두 환경에서 같고, 이 부분만 바꿉니다.

| | 모노레포 | 멀티레포(모의) |
|---|---|---|
| 저장소 | UI 패키지와 consumer 앱이 한 저장소 | UI 패키지와 consumer 앱이 다른 저장소 |
| 연결 수단 | npm workspaces. 루트 `package.json`의 `workspaces`에 폴더를 등록 | `npm pack`으로 묶은 패키지 파일(tarball) 설치 |
| `node_modules/@playground/ds-ui` | 패키지 폴더(`packages/ui`)로 가는 심볼릭 링크 | tarball을 풀어 둔 일반 폴더(복사본) |
| consumer 앱이 읽는 것 | 지금 체크아웃된 패키지 폴더 전체. `src`와 설정 파일도 보임 | 설치한 버전의 복사본. `files`에 든 파일만 있음 |
| 새 코드를 받는 법 | 링크라서 따로 받을 것이 없음(`dist`로 읽을 때만 UI를 다시 빌드) | 새 버전 만들기 → 패키지 묶기 → 재설치 |

npm workspaces는 루트 `package.json`의 `workspaces` 필드에 적은 폴더들을 한 묶음으로 설치하고 링크하고 스크립트를 실행하는 npm 기능입니다. `npm install`이 그 폴더들을 `node_modules`에 심볼릭 링크로 연결하기 때문에, consumer 앱의 번들러와 `tsc`는 `@playground/ds-ui`를 패키지 `package.json`의 `exports`로 해석한 뒤 링크를 따라 패키지 폴더를 읽습니다. 이 사실이 이 실험의 모든 환경 차이의 출발점입니다. 측정은 두 환경에서 이 항목이 실제로 무엇인지 기록합니다([전제 표](results.md#전제-두-환경이-기술적으로-무엇이-다른가)).

모노레포 안에서도 consumer 앱이 읽는 방식은 둘로 갈립니다. 사용자 정의 export 조건 `playground-source`로 `src`를 consumer 앱 번들러가 직접 변환하거나(소스 읽기), 기본 조건으로 미리 빌드한 `dist`를 읽습니다(dist 읽기). 이 선택은 환경이 아니라 패키지 설정의 몫이므로 결과에서 "환경 차이"와 "읽는 방식 차이"를 나눠 적습니다.

멀티레포는 저장소를 실제로 나누지 않고 루트 workspace 밖에 둔 consumer 앱에 tarball을 설치해 흉내 냈습니다.

## 가설의 출처

ChatGPT와 나눈 "모노레포 멀티레포 비교" 대화의 설명을 가설로 삼아 아래 표처럼 확인 방법을 정해 하나씩 확인했습니다. 대화는 pnpm과 Turborepo를 가정했지만 이 저장소는 npm workspaces만 씁니다. 의존성을 추가하지 않는 범위로 줄였습니다.

| 대화의 설명 | 확인 방법 | 결과 |
|---|---|---|
| 모노레포에서도 UI를 소스로 받을 수도, 빌드한 `dist`로 받을 수도 있다 | 읽는 방식 `source`·`dist` | [읽는 방식별 확인](results.md#읽는-방식별-확인) |
| 로컬 연결과 버전 설치는 변경이 닿는 방식이 다르다 | 환경 `multirepo`(packed)와 변경 전파 단계 | [변경 전파](results.md#ui를-고친-뒤-반영되기까지) |
| 한 PR의 변경과 서비스별 버전 채택은 다르다 | `kind`→`variant` breaking change | [breaking change](results.md#breaking-change) |
| 배포 파일은 `npm pack`으로 따로 확인해야 한다 | `files`에서 `dist/styles.css` 제외 | [결함 변형](results.md#결함은-어느-경로에서-드러나는가) |
| React를 외부 의존성으로 두지 않으면 중복된다 | React를 번들에 넣은 빌드 | 같은 절 |
| `sideEffects: false`가 CSS import를 지울 수 있다 | `sideEffects: false` 패키지 | 같은 절 |
| 공개 진입점이 아닌 내부 파일 접근은 `exports`로 막는다 | `exports` 있음·없음에서 직접 import | 같은 절 |
| `workspace:*`로 로컬 패키지를 연결한다 | npm에서 세 가지 의존성 표기 | [npm workspaces](results.md#모노레포에서만-쓰는-npm-workspaces-동작) |
| 빌드는 의존 관계에 맞춰 순서가 정해진다 | `workspaces` 선언 순서를 바꿔 `npm run build --workspaces` | 같은 절 |

## 비교 설계

| 축 | 값 |
|---|---|
| UI 패키지 | [`@playground/ds-ui`](../../../experiments/design-system-packages/packages/ui/) `1.0.0`. Button·Badge·Card, CSS 토큰, 상태 훅을 쓰는 Card. `exports`에 사용자 정의 조건 `playground-source`(소스)와 `types`·`default`(dist), 배포 파일은 `files: ["dist"]` |
| consumer 앱 | [`@playground/ds-consumer`](../../../experiments/design-system-packages/apps/consumer/). 세 컴포넌트와 CSS를 쓰는 Vite 앱 한 개. 세 방식이 같은 코드를 씀 |
| 환경·읽는 방식 | **모노레포 · 소스 읽기**: workspace 링크 + 조건 `playground-source`로 `src` 읽기 · **모노레포 · dist 읽기**: workspace 링크 + 기본 조건으로 `dist` 읽기 · **멀티레포 · 설치한 패키지 파일**: `npm pack` tarball을 workspace 밖 consumer 앱에 `npm install` |
| 결함 변형 | `files`에서 `dist/styles.css` 제외 · React를 번들에 포함(`DS_BUNDLE_REACT=1`) · `sideEffects: false` · `exports` 제거 후 내부 파일 직접 import |
| 변경 | 전파 측정은 `meta.ts`의 문자열을 바꿈. breaking change는 Button·Card의 prop `kind`를 `variant`로 바꾸고 `2.0.0`으로 올림 |
| 고정 | Node 24.18, npm 11.16, Vite 8.3.8, TypeScript 7.0.2, React 19.3.1, Chrome 158, 같은 컴포넌트와 같은 consumer 앱 코드 |

## 구성

- 패키지와 consumer 앱은 `experiments/design-system-packages/packages/`·`apps/`에 있고 루트 `package.json`의 `workspaces`에 등록돼 있습니다. 순서는 패키지가 앱보다 앞입니다. 이 순서가 바뀌면 dist를 읽는 앱의 빌드가 실패합니다([근거](results.md#모노레포에서만-쓰는-npm-workspaces-동작)).
- 루트 `build:frameworks`는 `npm run build --workspaces --if-present`입니다. consumer 앱에는 `build` 스크립트가 없어서 `--if-present`가 필요합니다.
- 루트 Vite와 TypeScript는 조건 `playground-source`를 켭니다. 이 화면과 `tsc --noEmit`이 UI 패키지를 빌드 없이 소스로 읽습니다. 다른 패키지가 같은 이름의 조건을 쓰지 않도록 프로젝트 전용 이름을 골랐습니다.
- 이 화면의 컴포넌트는 모노레포에서 소스 읽기로 받은 `@playground/ds-ui`입니다.

## 측정

[`scripts/measure-design-system-packages.mjs`](../../../scripts/measure-design-system-packages.mjs)가 고정 코드를 `test-results/design-system-packages-work/`로 복사해 방식마다 따로 구성하고, npm을 오프라인으로 실행합니다. 같은 폴더가 저장소 안에 있어 React·Vite·TypeScript는 루트 설치본을 씁니다. 피어 의존성 자동 설치는 끄고(`--legacy-peer-deps`) 측정합니다.

| 지표 | 정의 |
|---|---|
| consumer 앱 빌드 | `vite build`를 별도 Node 프로세스로 실행한 전체 시간(Node 시작과 설정 읽기 포함). 방식마다 5회 |
| 타입 검사 오류 | `tsc -p`의 `error TS` 줄 수. 소스 읽기는 조건 `playground-source`를 켠 설정, dist 읽기와 설치한 패키지 파일은 끈 설정 |
| 변경 전파 | UI 소스 수정이 끝난 직후가 시작, consumer 앱 빌드 결과에 새 값이 들어간 시점이 끝. 소스 읽기는 consumer 앱 빌드, dist 읽기는 UI 빌드 + consumer 앱 빌드, 설치한 패키지 파일은 버전 올리기 + UI 빌드 + 패키지 만들기 + 설치 + consumer 앱 빌드. 방식마다 3회. 개발 서버 반영, 사람의 작업, CI 대기는 포함하지 않음 |
| 화면 | 빌드 결과를 `vite preview`로 열어 Chrome에서 제목이 보이는지, 기본 버튼 배경이 토큰 값인지, 페이지 오류가 없는지 확인 |
| 바뀐 파일 | 변경 전후 파일 내용을 비교해 센 개수(`node_modules`·`dist` 제외) |

## 재현

```sh
npm ci
npm run measure:packages
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
npm test -- tests/design-system-packages.spec.ts
```

측정은 약 3분 걸리며 결과는 `test-results/design-system-packages.json`에 쓰입니다. 인용할 원본은 검토한 뒤 [`evidence/`](evidence/)로 복사합니다. 화면은 [Playground](http://127.0.0.1:5173/experiments/design-system-packages/#playground)에서 엽니다.

## 한계

- 멀티레포 쪽은 모의입니다. 저장소 분리, 레지스트리 게시, 버전 범위 해석, 잠금 파일, consumer 앱의 다른 React 버전은 확인하지 않았습니다.
- 패키지를 만드는 쪽(자체 도구 설정, 릴리스 절차)은 두 환경에서 같은 폴더와 설정을 써서 비교하지 않았습니다.
- consumer 앱 한 개와 컴포넌트 세 개라 consumer 앱 빌드 시간이 세 방식에서 같게 나왔습니다. 큰 패키지나 여러 앱에서는 미측정입니다.
- 로컬 오프라인 측정입니다. 피어 의존성 자동 설치와 팀 단위 릴리스는 확인하지 않았습니다. 팀, 권한, 릴리스 승인, CI 비용은 재지 않았습니다.
- Vite 8로만 확인했습니다. webpack과 Next.js는 미측정입니다.
- Turborepo·pnpm의 영향 범위 선택과 캐시는 의존성 추가를 피하려고 제외했습니다(미측정).
- 개발 서버 반영 속도(HMR)는 재지 않았습니다.
