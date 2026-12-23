# MSW 준비와 첫 화면 결과 보고서

[실험 목차](../README.md) · [실험 지침](README.md) · [Playground](http://127.0.0.1:5173/experiments/jonbeo-msw/#playground) · [측정 원본](evidence/)

> 아래 수치는 2026-12-22~23에 화면의 설명·표 구성·색·배치를 바꾸기 전에 Windows PC에서 잰 값입니다. 바꾼 뒤 2026-12-23에 Mac(Apple M2, Chrome 159)에서 화면을 바꾸기 직전 커밋(`03c063c`)과 바꾼 화면을 `npm run measure:msw`로 쟀습니다. 바꾼 화면에서는 페이지를 열 때 도는 애니메이션 두 개가 데이터가 뜬 직후의 클릭과 겹쳐 INP를 늘리고 있었습니다. 머리말 등장 애니메이션을 없애고, 비교표의 현재 행 강조는 표가 화면에 들어온 뒤에 돌게 고쳤습니다. 고친 화면의 INP 중앙값은 재방문 6개 조건이 직전 커밋과 같은 16 ms였습니다. 첫 방문은 4개 조건이 직전 커밋과 같은 64 ms, 2개 조건이 56 ms였습니다. 버튼 준비 시각은 12개 조건 모두 2~48 ms 늦었습니다. 가장 큰 차이는 `Wait for worker`의 첫 방문 `MSW passthrough`로 276.5 → 324.9 ms였습니다. 다시 잰 원본: [직전 커밋](evidence/recheck-20261223-before-change.json) · [고친 화면](evidence/recheck-20261223-changed-screen.json)

[원본 코드의 원인](#원본-코드에서-확인한-경로) · [Playground 측정](#chrome-측정) · [재측정과 Chrome trace](#데이터-표시-지연-재측정) · [원본 클론 측정](#jonbeo-원본-클론-재측정)

MSW 워커 준비를 기다린 뒤 렌더링할지(`Wait for worker`), 셸을 먼저 그리고 워커가 필요한 요청만 기다리게 할지(`Render shell first`)를 비교했습니다. 출발점은 Jonbeo 프로젝트의 첫 화면입니다.

**Jonbeo 원본의 첫 화면은 `MSWComponent`가 워커 준비를 기다리는 동안 자식을 렌더링하지 않아 늦어졌습니다.** `d68ac41` → `76f9ac6`에서 제목의 첫 DOM 등장 중앙값은 **6.44초 → 0.34초**였습니다. 홈 데이터는 두 커밋 모두 서버에서 같은 fixture를 읽었습니다. 로딩 후 통화 전환 INP(Interaction to Next Paint, 입력 뒤 다음 화면이 그려질 때까지의 시간)의 가장 큰 구간은 클릭 이벤트 처리였으며, 게이트(워커 준비가 끝나야 렌더링하는 조건) 제거 이후 INP 개선은 확인되지 않았습니다. [원본 Chrome 측정](#jonbeo-원본-클론-재측정)

**플레이그라운드**에서는 같은 합성 데이터로 `MSW off`·`MSW passthrough`·`MSW mock`을 비교했습니다. UI를 먼저 그리자 첫 방문의 정렬 버튼은 워커 경로에서 **171.2~201.5ms** 빨리 준비됐습니다. 초회에 관측한 데이터 표시 지연은 같은 조건의 재측정에서 반복되지 않았습니다. [플레이그라운드 재측정과 Chrome trace](#데이터-표시-지연-재측정)

## 원본 코드에서 확인한 경로

### 첫 화면을 막은 렌더링 조건

- `d68ac41`의 `RootLayout` → `Providers` → `MSWComponent` 경로가 페이지 전체를 감쌉니다. `MSWComponent`는 `mswReady`를 `false`로 시작하고 `if (!mswReady) return null;`로 자식 렌더링을 막습니다. effect의 `await initMocks()`가 완료되어야 `setMswReady(true)`를 실행합니다. 개발 모드의 브라우저에서는 `initMocks()`가 `./browser`를 동적으로 불러와 `await worker.start()`까지 기다립니다. 개발 모드 밖에서는 `initMocks()`가 즉시 반환하지만, 제거 전 Provider의 첫 렌더는 여전히 effect를 기다리는 구조입니다. [레이아웃](https://github.com/callu9/jonbeo-next-ts/blob/d68ac41/src/app/layout.tsx#L8-L24) · [Provider 배치](https://github.com/callu9/jonbeo-next-ts/blob/d68ac41/src/providers/providers.tsx#L5-L11) · [렌더링 조건](https://github.com/callu9/jonbeo-next-ts/blob/d68ac41/src/providers/MSWComponent.tsx#L6-L20) · [모의 응답 초기화](https://github.com/callu9/jonbeo-next-ts/blob/d68ac41/src/mocks/index.ts#L1-L9)
- `76f9ac6`은 레이아웃에서 `initMocks()` 호출을 제거하고, `Providers`에서 `MSWComponent`를 빼 자식을 직접 렌더링합니다. 비교 커밋의 세 변경 파일은 레이아웃, Provider, 회귀 테스트입니다. 첫 화면의 대기 의존성은 아래의 동일 커밋 내 보류·재개 검사로 확인했습니다. **6.44초 → 0.34초**는 두 커밋의 전체 제목 DOM 시각으로, 모듈 로드·워커 준비·후속 렌더링을 포함합니다. [커밋 diff](https://github.com/callu9/jonbeo-next-ts/commit/76f9ac6)

### 종목을 가져온 실제 경로

두 커밋의 홈은 서버의 `PortfolioPage` → `getPortfolio()` → `getPortfolioData()` → `portfolio.json`을 읽어 종목을 클라이언트 컴포넌트에 props로 전달했습니다. `/api/portfolio`도 같은 fixture를 반환하며, `delay(150)`은 별도 브라우저 mock 핸들러의 `localhost:4000/portfolio`에 적용됩니다. Chrome 원본 측정 14회에서 두 포트폴리오 경로의 브라우저 요청은 총 **0건**이었습니다. 홈의 `useMinLoading`은 별도의 스켈레톤 정책이며, 이번 원본 측정은 첫 DOM 등장을 기록했습니다. [서버 페이지](https://github.com/callu9/jonbeo-next-ts/blob/d68ac41/src/app/page.tsx#L16-L32) · [getPortfolio](https://github.com/callu9/jonbeo-next-ts/blob/d68ac41/src/apis/portfolio.ts#L1-L6) · [fixture 접근](https://github.com/callu9/jonbeo-next-ts/blob/d68ac41/src/data/portfolio.ts#L1-L6) · [mock 핸들러](https://github.com/callu9/jonbeo-next-ts/blob/d68ac41/src/mocks/handler/portfolio.ts#L4-L11) · [스켈레톤 훅](https://github.com/callu9/jonbeo-next-ts/blob/d68ac41/src/hooks/useMinLoading.tsx#L10-L31)

앞선 `48ccd38`에서 `getPortfolio()`가 서버의 `fetch('http://localhost:4000/portfolio')`에서 fixture 직접 읽기로 바뀌었습니다. 그 이전 코드에는 Node의 `setupServer`에 같은 mock 핸들러를 등록하는 경로가 있었습니다. 이어 `d68ac41`이 Route Handler를 추가했고 `76f9ac6`이 렌더링 대기를 제거했습니다. [데이터 접근 변경 diff](https://github.com/callu9/jonbeo-next-ts/commit/48ccd38) · [이전 Node 초기화](https://github.com/callu9/jonbeo-next-ts/blob/694ca4b/src/mocks/index.ts#L1-L9) · [이전 Node 핸들러 등록](https://github.com/callu9/jonbeo-next-ts/blob/694ca4b/src/mocks/server.ts#L1-L5) · [Route Handler 추가](https://github.com/callu9/jonbeo-next-ts/commit/d68ac41)

### 화면이 뜬 뒤 통화 버튼이 한 일

`UnitButton`의 클릭은 Zustand의 `isWon`을 바꿉니다. 구독 중인 계정 금액과 종목 행이 새 단위로 다시 표시됩니다. 두 커밋에서 이 경로는 같습니다. Chrome의 클릭 처리 중앙값은 **314.2 → 701.0ms**, 이벤트가 처리되기까지 기다린 구간은 **3.2 → 7.8ms**였습니다. trace에서 React 개발 빌드 호출을 확인했습니다. [통화 버튼](https://github.com/callu9/jonbeo-next-ts/blob/d68ac41/src/components/UnitButton.tsx#L4-L14) · [상태 변경](https://github.com/callu9/jonbeo-next-ts/blob/d68ac41/src/store/unitStore.ts#L8-L12) · [종목 행 반영](https://github.com/callu9/jonbeo-next-ts/blob/d68ac41/src/components/portfolio/StockListItem.tsx#L19-L52)

### 원본 코드에서 지연을 재현한 검사

Chrome에서 `navigator.serviceWorker.register()`를 보류했습니다. `d68ac41`은 등록을 1회 호출한 뒤 제목과 종목이 DOM에 없었고, 등록을 재개하자 둘 다 나타났습니다. `76f9ac6`은 등록을 호출하지 않고 둘 다 표시했습니다. 이 의존성 검사는 원본 두 체크아웃에서 다시 확인했습니다. 보류 시간은 성능 벤치마크에 포함하지 않습니다. [원본 실행 관측값](evidence/jonbeo-msw-history.json) · [재현 스크립트](../../../scripts/verify-jonbeo-source-gate.mjs)

## 동일 조건 설계

| 경로 | 실제 처리 | 설정 지연 |
|---|---|---:|
| `MSW off` | 제어 워커 없이 Vite 로컬 API 요청 | API 타이머 150ms |
| `MSW passthrough` | 실제 Service Worker에서 가로챈 뒤 `passthrough()`로 같은 API 요청 | 같은 API 타이머 150ms |
| `MSW mock` | 실제 Service Worker에서 가로챈 뒤 앱의 MSW 핸들러가 응답 | mock 핸들러 타이머 150ms |

- 원본과 같은 종목 수인 합성 포트폴리오 7개를 사용했습니다. 본문, HTTP 상태, `Content-Type`, 캐시 정책을 맞췄습니다. 출처 헤더와 Chrome의 `fromServiceWorker()`, controller 경로로 세 조건을 확인하고, 모든 본문의 SHA-256을 대조했습니다.
- **`Wait for worker`**는 준비가 끝나면 보유 종목 영역을 보여 줍니다. **`Render shell first`**는 빈 목록 상태와 정렬 버튼을 즉시 마운트합니다. 두 구현 모두 워커가 필요한 경로의 fetch는 준비 후에 시작합니다. 원본은 앱 전체를 가렸고, 실험에서는 설정 UI를 공통으로 유지한 채 보유 종목 영역에만 같은 대기 의존성을 적용했습니다. [MSW 워커 시작 API](https://mswjs.io/api/setup-worker/start) · [요청 통과 API](https://mswjs.io/api/passthrough)
- API의 타이머는 Node에서 실행하고, mock 타이머는 워커가 메시지를 보낸 페이지의 MSW 핸들러에서 실행합니다. 타이머 설정값을 맞춘 뒤 브라우저에서 실제 헤더 도착까지 잽니다. 측정 차이에는 타이머 스케줄링, 스레드 간 메시지, HTTP 경로가 함께 포함됩니다.
- **입력 가능 시점**은 탐색 시작부터 보유 종목 영역과 정렬 버튼이 DOM에 커밋될 때까지입니다. 워커 모듈 로드를 일부러 멈춘 회귀 테스트에서는 `Render shell first`의 버튼을 눌러 상태가 변경되고 데이터를 받은 뒤에도 정렬이 유지됨을 확인했습니다.
- **INP**는 데이터 로딩 후 실제 Chrome 입력으로 정렬 버튼을 8회 누르고, 페이지를 벗어나 `visibilitychange`가 `hidden`이 된 뒤 `web-vitals/attribution`에서 수집합니다. FID(First Input Delay, 첫 입력이 처리되기까지 기다린 시간)와 같은 구간인 첫 입력 대기는 `first-input`의 시작부터 처리 시작까지 따로 잽니다. 시작 당시 입력이 불가능한 경우에는 버튼을 눌렀을 때의 INP 자체가 생기지 않습니다. [Chrome INP 정의와 FID 차이](https://web.dev/articles/inp) · [web-vitals INP 및 attribution](https://github.com/GoogleChrome/web-vitals#inp)

## Chrome 측정

2026-11-25, Windows 10.0.26200, Intel(R) Core(TM) i5-14400F, 헤드리스 Chrome 158.0.8127.37, Node v24.20.0, React 19.3.1, Vite 8.3.8, MSW 3.0.7, web-vitals 6.2.3. 프로덕션 빌드, localhost, 1280×900, 페이지 대상 Chrome CPU 4배 감속, 네트워크 인위 감속 없음. 새 Chrome 컨텍스트에서 첫 방문을 잰 뒤 같은 탭에서 나갔다 돌아와 재방문을 쟀습니다. 실행 순서를 회차마다 한 칸씩 바꿨습니다. 조건별 7회, 총 84페이지에서 INP 84개를 얻었습니다. 전체 측정에는 183.7초가 걸렸습니다. 모든 응답은 465바이트였고 본문 SHA-256이 일치했습니다. [회차별 측정값](evidence/jonbeo-msw-benchmark.json)

### 입력 가능 시점과 응답

단위는 ms이며 모든 값은 중앙값입니다. 각 셀은 `Wait for worker → Render shell first` 순으로 표시합니다. 워커 초기화에는 동적 모듈 로드와 등록·준비가 포함되며, 데이터 표시와 버튼 준비는 탐색 시작을 기준으로 합니다.

| 방문 | 경로 | 버튼 준비 | 워커 초기화 | 요청 → 헤더 | 데이터 표시 |
|---|---|---:|---:|---:|---:|
| 첫 방문 | `MSW off` | 293 → 274.4 | — → — | 164.5 → 162.9 | 621 → 604.8 |
| 첫 방문 | `MSW passthrough` | 491.3 → 289.8 | 133.7 → 123.6 | 208.5 → 217.9 | 709.3 → 781.9 |
| 첫 방문 | `MSW mock` | 452.1 → 280.9 | 136 → 121.6 | 211.8 → 209.3 | 662.2 → 807.4 |
| 재방문 | `MSW off` | 94.1 → 96.8 | — → — | 161.8 → 163.8 | 317.5 → 359.7 |
| 재방문 | `MSW passthrough` | 198.4 → 85.6 | 59.6 → 63.8 | 177 → 177 | 373.3 → 376.7 |
| 재방문 | `MSW mock` | 198.5 → 89.2 | 60.9 → 66.8 | 178.5 → 175.2 | 383.6 → 386.6 |

### 데이터 로딩 후 INP

| 방문 | 경로 | INP 중앙값 | INP 최솟값–최댓값 | 첫 입력 대기 중앙값 | INP 입력 대기 중앙값 |
|---|---|---:|---:|---:|---:|
| 첫 방문 | `MSW off` | 48 → 40 | 40–56 → 40–56 | 11.7 → 14.6 | 1 → 0.9 |
| 첫 방문 | `MSW passthrough` | 40 → 40 | 32–56 → 32–56 | 12.1 → 12.4 | 0.8 → 0.9 |
| 첫 방문 | `MSW mock` | 40 → 40 | 32–40 → 32–56 | 11.3 → 12.3 | 0.8 → 1 |
| 재방문 | `MSW off` | 24 → 40 | 24–40 → 24–72 | 5.1 → 5.1 | 0.8 → 0.6 |
| 재방문 | `MSW passthrough` | 32 → 32 | 24–40 → 24–40 | 3.4 → 4.3 | 1 → 0.7 |
| 재방문 | `MSW mock` | 32 → 32 | 24–80 → 24–40 | 4.1 → 5.8 | 0.4 → 0.7 |

- **입력 가능 시점.** 첫 방문에 `MSW passthrough`는 201.5ms, `MSW mock`은 171.2ms 앞당겨졌습니다. 재방문에도 각각 112.8ms, 109.3ms 먼저 버튼을 쓸 수 있었습니다. 워커 등록을 보류한 브라우저 테스트에서 같은 현상을 직접 재현했습니다.
- **입력 처리.** `MSW passthrough`와 `MSW mock`의 INP 중앙값은 첫 방문 40ms, 재방문 32ms였습니다. 모든 조건에서 INP를 결정한 상호작용의 입력 대기 중앙값은 0.4~1.0ms였고, 나머지는 주로 이벤트 처리와 다음 페인트에서 발생했습니다. 게이트가 없는 `MSW off`에서도 첫 방문과 재방문에 INP 변화 방향이 달라 작은 표본의 변동을 확인할 수 있습니다.
- **응답과 데이터 표시.** `Render shell first` 첫 방문의 요청 → 헤더 중앙값은 `MSW off` 162.9ms, `MSW passthrough` 217.9ms, `MSW mock` 209.3ms였습니다. 설정상 같은 150ms라도 두 워커 경로의 실측은 달랐습니다. 첫 방문에 워커가 있는 두 경로에서 데이터 표시는 각각 72.6ms, 145.2ms 늦었습니다. 버튼을 먼저 그려도 데이터 표시 시점까지 당겨진다는 보장은 없습니다.

## 데이터 표시 지연 재측정

초회 실행의 72.6ms와 145.2ms는 각 조건의 **데이터 DOM 커밋 시각 중앙값** 차이입니다. 개별 표본을 다시 나누면 두 경로 모두 요청을 보내기 전부터 차이가 있었습니다.

| 첫 방문의 초회 표본 | 탐색 → 워커 초기화 시작 | 탐색 → 요청 시작 | 요청 → 응답 본문 | 본문 → 데이터 DOM 커밋 |
|---|---:|---:|---:|---:|
| `MSW passthrough` | 358.4 → 441.2 | 473.1 → 553.4 | 210.1 → 219.2 | 6.3 → 9.3 |
| `MSW mock` | 269.6 → 455.7 | 437.3 → 581.8 | 217.1 → 212.5 | 8.3 → 7.2 |

단위는 ms이며 각 셀은 독립적으로 낸 중앙값입니다. 중앙값끼리 더해 전체 시간 차이를 계산할 수 없습니다. 워커 초기화 자체의 중앙값은 `MSW passthrough` 133.7 → 123.6ms, `MSW mock` 136.0 → 121.6ms였습니다. `MSW mock`·`Render shell first`의 첫 방문 한 회에는 워커 초기화가 3,313ms 걸렸으며, 이 회차는 원래 중앙값에 포함했습니다.

### 동일 조건 재측정

초회와 같은 응답과 150ms 타이머, 프로덕션 빌드, Chrome CPU 4배 감속, 첫 방문과 재방문 각 조건 7회를 유지했습니다. User Timing 마크를 추가하고 trace 기록을 끈 상태에서 84개 페이지와 동일한 본문 해시를 확인했습니다. 첫 재실행은 응답 이벤트 대기 30초를 넘겨 중단했고, 완료한 재측정 배치에서는 실패나 재시도가 없었습니다.

| 방문 | 경로 | 버튼 준비 | 요청 시작 | 데이터 DOM 커밋 | 로딩 후 INP |
|---|---|---:|---:|---:|---:|
| 첫 방문 | `MSW off` | 319.9 → 261.1 | 479.8 → 418.1 | 705.0 → 597.0 | 48 → 40 |
| 첫 방문 | `MSW passthrough` | 708.7 → 298.8 | 688.1 → 601.8 | 980.3 → 842.9 | 48 → 56 |
| 첫 방문 | `MSW mock` | 765.5 → 352.2 | 742.1 → 808.8 | 1,109.4 → 1,080.8 | 56 → 56 |
| 재방문 | `MSW off` | 101.9 → 167.9 | 191.2 → 395.3 | 369.7 → 598.5 | 40 → 64 |
| 재방문 | `MSW passthrough` | 509.1 → 225.8 | 483.7 → 771.4 | 702.2 → 1,023.4 | 40 → 96 |
| 재방문 | `MSW mock` | 622.5 → 261.2 | 595.5 → 708.6 | 848.0 → 898.3 | 64 → 56 |

단위는 ms이고 각 셀은 `Wait for worker → Render shell first`의 조건별 중앙값입니다. 첫 방문의 데이터 커밋 지연 72.6ms·145.2ms는 이번 배치에서 반복되지 않았습니다. 회차 안에서 `Render shell first` 값에서 `Wait for worker` 값을 뺀 뒤 중앙값을 내면 데이터 커밋 차이는 첫 방문 `MSW passthrough` **+22.5ms**, `MSW mock` **−8.0ms**, 재방문 `MSW passthrough` **−36.7ms**, `MSW mock` **+54.9ms**였습니다. 독립 실행의 변동 폭 때문에 조건별 중앙값 차이와 회차별 차이의 중앙값이 다를 수 있습니다.

첫 방문 재측정에서 워커 초기화는 `MSW passthrough` 157.3 → 178.3ms, `MSW mock` 192.0 → 202.4ms였습니다. 요청 → 본문은 각각 245.8 → 228.8ms, 241.8 → 241.8ms였고, 본문 → DOM 커밋은 11.4 → 10.7ms, 12.1 → 11.8ms였습니다. 로딩 후의 React 작업이 지속적으로 늘었다는 근거는 없었습니다. [재측정 회차별 구간과 INP](evidence/jonbeo-msw-rerun.json)

### Chrome trace로 확인한 구간

별도 실행에서 첫 방문 trace를 경로·구현별 3개씩, 총 18개 수집했습니다. 아래는 워커 경로의 구간별 중앙값입니다. trace 기록에는 자체 비용이 있어 위 재측정과 합치지 않았습니다.

| 첫 방문 Chrome trace (ms) | `MSW passthrough` | `MSW mock` |
|---|---:|---:|
| 첫 앱 DOM 커밋 → 요청 준비 effect 시작 | 161.7 → 220.6 | 143.5 → 169.7 |
| 워커 초기화 시작 → 동적 모듈 준비 | 100.7 → 90.3 | 252.1 → 76.8 |
| 동적 모듈 준비 → 워커 준비 | 65.8 → 62.6 | 51.1 → 57.3 |
| API 요청 → 응답 본문 | 256.8 → 227.3 | 262.1 → 225.3 |
| React 상태 갱신 직전 → 데이터 DOM 커밋 | 11.4 → 12.0 | 9.8 → 11.4 |

- **요청 전.** 세 번째 `MSW mock` trace에서 `Render shell first`의 데이터 커밋은 45.0ms 늦었습니다. 요청은 61.0ms 늦게 시작했고 응답 본문은 요청 뒤 16.1ms 빨리 도착했습니다. 초기 앱 DOM 커밋과 effect 사이의 메인 트랙에는 스크립트 평가, 스타일 계산, 레이아웃과 페인트가 기록됐습니다. 워커 초기화 전 브라우저 작업으로 요청이 밀릴 수 있는 구조였습니다.
- **워커 초기화.** 첫 회차에는 느린 모듈 다운로드가 양쪽에 있었습니다. `Wait for worker`·`MSW mock`의 MSW 청크 요청 → 헤더는 3,021.5ms였고, `Render shell first`·`MSW passthrough`에서는 2,065.7ms였습니다. 같은 trace에서 청크 준비 후 워커가 준비되기까지는 각각 89.3ms, 86.9ms였습니다. 워커 초기화의 긴 표본에서도 오래 걸린 구간을 모듈 로드와 등록·활성화로 분리할 수 있었습니다.
- **응답 뒤.** 상태 갱신에서 DOM 커밋까지 중앙값 차이는 추적한 두 워커 경로 모두 2ms 이내였습니다. 이 구간은 업데이트 대기와 React 작업을 합한 시간입니다. Chrome 메인 트랙의 다음 `Paint`도 별도로 기록했으며, 이 이벤트는 테이블이 화면에 실제 표시된 시점의 대용으로 사용하지 않았습니다.
- **판정.** 초회에 기록한 72.6ms·145.2ms는 주로 요청 시작 시각이 늦었던 배치에서 나왔습니다. 재측정과 trace에선 시작 작업과 동적 청크 시간의 변동이 더 컸고, UI를 먼저 그리면 같은 크기로 데이터가 늦어진다는 패턴은 재현되지 않았습니다. [Chrome trace 구간과 이벤트 근거](evidence/jonbeo-msw-trace-analysis.json)


### Jonbeo 원본 클론 재측정

원본 `d68ac41`과 `76f9ac6`을 그대로 체크아웃해 Next 15.5.2 개발 서버에서 각각 7회 실행했습니다. 각 서버의 홈 경로와 API를 사전에 열어 첫 컴파일을 제외했습니다. 방문마다 헤드리스 Chrome의 새 컨텍스트와 페이지 CPU 4배 감속을 적용하고, 첫 종목이 보인 뒤 통화 전환 버튼을 8회 눌렀습니다. 각 커밋에서 별도의 Chrome trace도 한 개씩 수집했습니다.

| 원본 측정 중앙값 (ms) | `d68ac41` 게이트 적용 | `76f9ac6` 게이트 제거 |
|---|---:|---:|
| 탐색 → 응답 시작 (TTFB) | 295.2 | 261.6 |
| 탐색 → 첫 콘텐츠 페인트 (FCP) | 7,332 | 1,612 |
| 탐색 → 포트폴리오 제목의 첫 DOM 등장 | 6,439.0 | 335.2 |
| 응답 시작 → 제목의 첫 DOM 등장 | 6,280.9 | 70.5 |
| 탐색 → 통화 버튼의 첫 DOM 등장 | 6,439.2 | 335.7 |
| 탐색 → 첫 종목의 첫 DOM 등장 | 6,439.7 | 335.7 |
| 통화 전환 INP | 416 | 744 |
| INP 입력 대기 / 이벤트 처리 / 다음 페인트 대기 | 3.2 / 314.2 / 62.8 | 7.8 / 701.0 / 20.4 |

표의 INP 세 구성요소는 각각 중앙값입니다. INP 범위는 200~488ms였고 게이트 제거 후에는 224~1,016ms였습니다. 별도 trace 한 쌍의 INP는 424 → 408ms였습니다. 각 trace에서 클릭 처리가 가장 오래 걸린 이벤트는 319.7ms와 288.1ms였고, 그 안에서 React DOM 개발 빌드의 호출 구간이 각각 약 308ms와 284ms를 차지했습니다. 이 호출 구간에는 앱 이벤트 처리와 그에 따른 작업이 함께 포함됩니다.

- **원본의 초기 표시 지연.** 제거 전 7회 모두 워커의 모의 응답 활성화 메시지 뒤에 제목이 등장했습니다. 중앙값은 탐색 → 등록 호출 **5,459.3ms**, 등록 호출 → 모의 응답 활성화 **90.6ms**, 활성화 → 제목 **512.5ms**였습니다. 수집한 한 trace에서는 MSW 동적 청크의 요청 → 헤더 수신에 약 **7,977ms**, 그보다 먼저 시작한 Next `main-app.js`의 스크립트 평가에 약 **1,516ms**가 걸렸습니다. 개발 번들 로드·실행과 초기화 이후의 React 작업까지 화면을 가리는 것이 게이트의 영향입니다. 등록 자체의 비용은 그중 일부입니다.
- **응답과 종목 데이터.** 두 원본 홈이 사용하는 서버의 `getPortfolioData()`와 API 핸들러가 읽는 fixture가 동일했습니다. 서버 API로 대조한 1,061바이트 본문 해시가 같았고, 두 조건의 측정 페이지에서 브라우저의 `/api/portfolio` 또는 `/portfolio` 요청은 총 0건이었습니다. 이 경로에서 브라우저 mock의 150ms 응답 타이머가 종목 표시를 지연시켰다는 근거는 없습니다.
- **원인 판정.** 원본에서 재현한 문제는 개발 모드 진입 시 게이트가 화면을 오래 가리는 현상입니다. 통화 전환 지연은 작은 입력 대기보다 긴 이벤트 처리에서 크게 나타났고, 게이트 제거 후 INP 감소는 확인되지 않았습니다. [원본 반복 표본과 trace 추출값](evidence/jonbeo-source-benchmark.json)

## 적용 판단

- **개발·QA에서 MSW가 필요한 경우**에는 페이지 전체를 준비 상태에 묶지 않습니다. 독립적인 UI는 먼저 보여 주고, 응답 출처가 중요한 요청만 워커를 기다리게 합니다. 등록이 실패하면 영역에 오류를 표시하거나 테스트를 실패 처리합니다. 모의 데이터가 필요한 상황에서 API로 에러 없이 우회하면 테스트가 잘못 통과할 수 있습니다.
- **서버 fixture나 Route Handler로 충분한 경우**에는 화면을 브라우저 워커 준비에 묶을 필요가 없습니다. Jonbeo 홈은 두 커밋 모두 서버 fixture를 사용했고, 이번 비교에서 제거한 것은 앱 전체의 초기화 대기였습니다. 브라우저에서 API 오류나 지연을 재현해야 하는 요청에는 인터셉션을 적용할 수 있습니다. [Jonbeo 변경 diff](https://github.com/callu9/jonbeo-next-ts/commit/76f9ac6)
- **표시된 버튼을 누르고도 느린 경우**에는 입력과 겹친 긴 메인 스레드 작업, 이벤트 처리, 다음 페인트를 각각 봅니다. 원본의 스켈레톤 최소 시간은 콘텐츠 표시를 늦추는 별도 후보이고, CPU 작업의 영향은 해당 작업과 입력 시점이 겹친 trace에서 판단합니다.

## 한계

- 원본 반복 측정 14회는 `d68ac41`·`76f9ac6`만 대상으로 했습니다. `48ccd38` 이전의 서버 fetch에서 150ms 모의 응답이 실제로 적용된 빈도와 비용은 미측정입니다.
- 원본의 종목 시점은 DOM의 첫 등장입니다. 이 값으로 스켈레톤 유지가 끝난 시점이나 방문자의 실제 FID를 판단할 수 없습니다.
- 원본의 개별 컴포넌트나 금액 포맷 함수의 비용은 분리 계측하지 않았습니다.
- 원본 프로덕션 성능은 검증 범위 밖이며 별도 측정이 필요합니다.
- 로컬 INP는 이 입력 시나리오의 표본이며 실제 방문 p75(75번째 백분위수)는 측정 범위 밖입니다.
- 초회 실행에는 trace가 없어 그때 어떤 태스크나 청크가 늦었는지까지 특정할 수 없습니다.

## 재실행

[실험 지침](README.md#재실행과-원본)에서 로컬 측정 명령과 게시된 원본을 확인할 수 있습니다.

### Chrome trace 수집

[계측 옵션과 DevTools에서 보는 순서](README.md#chrome-trace-수집)

### Jonbeo 원본 측정

[원본 두 커밋의 개발 서버 실행과 측정 명령](README.md#jonbeo-원본-측정)
