# React 습관과 Vue·Angular 실험 지침

[실험 목차](../README.md) · [공통 지침](../../../AGENTS.md) · [결과 보고서](results.md) · [장점과 주의점](results.md#장점과-주의점) · [측정 원본](evidence/)

## 질문

업무에서 React만 써 온 개발자가 Vue나 Angular로 같은 화면을 만들 때 세 가지를 확인합니다.

1. Vue와 Angular에는 어떤 장점이 실제로 있는가?
2. React에서 굳은 습관 중 무엇이 그대로 통하고, 무엇이 에러 없이 잘못 동작하는가?
3. 같은 화면에서 이식 비용(코드 줄 수, 설정, 의존성, 번들)과 런타임(Event Timing `duration`(입력부터 다음 페인트까지 걸린 시간), 다시 그리는 범위, DOM 변경)은 얼마나 다른가?

## 용어

| 용어 | 뜻 |
|---|---|
| idiomatic 후보 | 각 프레임워크에서 idiomatic(그 프레임워크에서 흔히 권하는 방식을 따른)하게 만든 Vue·Angular 후보. React 후보는 업무에서 쓰던 패턴을 그대로 쓴 기준 후보 |
| 습관 변형 | React 습관을 그대로 옮긴 코드 |
| 비교용 최적화 빌드 | 기준 후보와 렌더 범위를 비교하려는 React `memo` 빌드와 Vue `string-href` 빌드(결과 표의 `React · memo`, `Vue · href 문자열`) |
| 저장 후 목록 변경 | 저장 버튼의 `pointerdown`부터 표 본문의 DOM이 처음 바뀔 때까지의 시간 |

## 비교 설계

| 축 | 값 |
|---|---|
| 화면 | 티켓 처리 화면 하나. 목록(검색어·상태·담당자·정렬·페이지를 URL에 둠), 상세 처리 폼(상태·담당자·답변, 처리 완료로 바꾸면 답변 필수, 500자 제한), 낙관적 저장과 실패 시 되돌리기, 헤더의 행 밀도 전환(여러 컴포넌트가 함께 읽는 UI 상태) |
| 후보 | **React 19.3**(업무 React 패턴 그대로) · **Vue 3.5**(idiomatic) · **Angular 22.3**(idiomatic) |
| 습관 변형 | 직접 해보기의 **변형**과 주소의 `variant=`로 엽니다. 아래 표 참고 |
| 데이터 | 시드를 고정한 티켓 100건 또는 1,000건(`rows=`), 페이지 크기 20 또는 1,000(`pageSize=`) |
| 모의 API | Vite 서버 플러그인. 페이지 로드마다 따로 쓰는 메모리 세션, 목록 응답 150 ms, 저장 응답 400 ms 지연, 답변에 `#fail`이 있으면 500 |

후보별로 쓴 도구는 다음과 같습니다. React는 업무 코드의 도구를 그대로 썼습니다. Vue와 Angular는 프레임워크가 직접 제공하거나 공식 문서가 권하는 도구를 먼저 골랐고, 그런 도구가 없는 Vue 서버 상태는 React 후보와 같은 TanStack Query 계열을 골랐습니다. 그래서 Vue와 Angular의 서버 상태는 서로 다른 라이브러리이고, 이 차이는 프레임워크를 고르는 근거에서 뺐습니다. 비교 후보 밖의 의존성은 더하지 않았습니다. 고른 이유, 쓰지 않은 대안과 트레이드오프는 [결과 보고서](results.md#라이브러리-선택과-트레이드오프)에 있습니다.

| 관심사 | React(업무 패턴) | Vue | Angular |
|---|---|---|---|
| 서버 상태 | TanStack Query, key factory, `onMutate`에서 캐시를 먼저 바꾸고 `onError`에서 되돌림 | `@tanstack/vue-query`, 같은 구조 | `httpResource`로 읽고, 저장은 `HttpClient`와 `resource.value.update`로 직접 바꾸고 되돌림 |
| 공유 UI 상태 | zustand store를 selector로 읽음 | Pinia setup store, `storeToRefs` | service의 `signal` |
| URL 상태 | `history`와 `useSyncExternalStore` | vue-router `query` | Router `queryParamMap`을 `toSignal`로 |
| 폼 | `useState` draft, 순수 `validateDraft`, 티켓이 바뀌면 `key={id}`로 새로 마운트 | `ref` draft, 같은 `validateDraft`, `:key` | Signal Forms(`form`, `[formField]`, `validate()`에 같은 `validateDraft`, `submit`). 상세는 한 항목 목록을 `@for … track ticket.id`로 그려 티켓마다 새로 만들고, 같은 티켓의 새 객체에는 `linkedSignal`이 draft를 유지 |
| 다시 그리기 제어 | `memo` 없음 | 컴포넌트 단위 반응성, 행 링크는 흔한 `:to` 객체 | zoneless, `OnPush` 기본, `@for` `track` |

습관 변형은 다음과 같습니다. 모두 [Playwright 검증](../../../tests/framework-tickets.spec.ts)에 idiomatic 후보와 나란히 재현돼 있습니다.

| 변형 | 옮긴 React 습관 | idiomatic 후보 |
|---|---|---|
| Vue `store-destructure` | 훅이 돌려준 값을 구조분해해서 읽기: `const { density } = useUiStore()` | `storeToRefs(useUiStore())` |
| Angular `mutate-signal` | 객체를 제자리에서 고치고 다시 넣기(`Object.assign` 후 같은 배열로 `set`) | `value.update`로 새 배열 |
| Angular `double-subscribe` | 같은 요청 결과를 두 곳에서 읽기(`HttpClient` Observable에 `async` 파이프 두 개) | `httpResource` 하나 |
| Angular `track-index` | 목록 key를 위치로 주기(`track $index`) | `track ticket.id` |
| Angular `linked-source` | `key={id}`처럼 id만 보고 초기화(`linkedSignal({ source: () => ticket().id })`) | `source: ticket`, 이전 값의 `id`와 비교 |
| Angular `reuse-detail` | `key`가 컴포넌트를 새로 만들어 준다고 기대하기(`@if (selected(); as ticket)`) | 한 항목 목록을 `@for … track ticket.id`로 그리기 |

비교용 최적화 빌드도 두 개 있습니다. 습관 재현이 아니라 기준 후보와 렌더 범위를 비교하려는 것입니다.

| 빌드 | 바꾼 것 |
|---|---|
| React `memo` | 행을 `memo`로 감싸고 콜백을 고정 |
| Vue `string-href` | 행 링크 대상을 객체 대신 `router.resolve(...).fullPath` 문자열로 계산 |

**같게 둔 것.** 세 후보는 [공통 모델·시드·필터·검증·갱신 함수](../../../experiments/framework-tickets/shared/tickets.ts), [실험 상수](../../../experiments/framework-tickets/shared/contract.ts), [스타일시트 하나](../../../experiments/framework-tickets/shared/tickets.css), 같은 [모의 API](../../../experiments/framework-tickets/server.ts)를 씁니다. React와 Vue는 같은 [fetch 함수](../../../experiments/framework-tickets/shared/api.ts)를 쓰고, Angular는 idiomatic한 방식대로 `HttpClient`를 씁니다. 마크업 구조와 접근성 이름도 같게 맞췄고, 리뷰에서 찾은 동작 차이(검증 메시지를 보이는 시점, 수정 키(Cmd/Ctrl/Shift/Alt) 클릭, 같은 주소 기록, 한글 조합 입력, 저장 결과 메시지)도 맞췄습니다. 맞춘 내용은 [결과 보고서](results.md#장점과-주의점)에 있습니다.

**같지 않은 것.** 번들러가 다릅니다. React는 루트 Vite 빌드의 한 진입점이고, Vue는 자체 Vite 빌드, Angular는 `@angular/build`(esbuild)입니다. URL 상태도 React만 직접 만든 코드이고 Vue·Angular는 공식 라우터입니다. 측정용 미리보기 서버는 React 파일을 gzip으로 보내고, Vue·Angular 빌드 결과는 서버 플러그인이 압축 없이 보냅니다(로컬 루프백).

## 패키지 구성

- React 후보는 루트 패키지의 [`experiments/framework-tickets/react/`](../../../experiments/framework-tickets/react/)에 있습니다.
- Vue와 Angular는 npm workspace [`frameworks/vue`](../../../frameworks/vue/)와 [`frameworks/angular`](../../../frameworks/angular/)에 있고, 각자 TypeScript 6.0.3을 씁니다. Angular 22는 TypeScript `>=6.0 <6.1`만 받고, `vue-tsc`는 TypeScript 7에 없는 JS 컴파일러 API가 필요합니다. 루트는 TypeScript 7을 그대로 씁니다.
- `npm run build:frameworks`가 두 패키지를 빌드하고, [서버 플러그인](../../../experiments/framework-tickets/server.ts)이 빌드 결과를 `/experiments/framework-tickets/vue/`·`/angular/`로 서비스합니다. 빌드 전이면 503과 빌드 명령을 돌려줍니다. Vue 빌드는 `vue-tsc` 타입 검사를 먼저 실행합니다.
- 새 의존성은 모두 비교 후보입니다. 루트에 `@tanstack/react-query`, Vue 패키지에 `vue`·`pinia`·`@tanstack/vue-query`·`vue-router`·`@vitejs/plugin-vue`·`vue-tsc`, Angular 패키지에 `@angular/*`·`rxjs`·`tslib`를 더했습니다.

## 측정 지표

- **이식 비용.** 관심사별 코드 줄 수(빈 줄과 주석만 있는 줄 제외), 프레임워크 전용 설정 줄 수, 런타임 의존성, 프로덕션 번들 크기(JS·CSS, zlib gzip 기본 수준). 구현 시간은 AI가 구현해 후보별로 재지 않았습니다(미측정).
- **Event Timing `duration`.** CPU 4배 감속, 행 1,000건에서 페이지 크기 20과 1,000으로 나눠 측정합니다. 로드마다 밀도 전환 4번, (티켓 열기 + 저장) 4번, 다음 페이지 4번(페이지 크기 20만), 검색어 `TKT-10`을 한 글자씩 6번 입력합니다. 각 단계는 눈에 보이는 결과(표의 `data-density`, 상세 패널, 저장 메시지, 페이지 표시, 주소의 `q`)를 기다린 뒤 500 ms를 더 둡니다. 결과가 나오지 않으면 측정이 실패합니다. Event Timing(`durationThreshold: 16`)으로 상호작용마다 가장 긴 `duration`을 잡고, 로드마다 같은 종류에서 가장 느린 값을 고른 뒤 5회 로드의 중앙값을 냅니다. 16 ms 미만이라 기록되지 않은 상호작용은 0으로 셉니다. `duration`은 입력부터 다음 페인트까지이므로 스타일 계산·레이아웃·페인트가 들어 있습니다.
- **저장 후 목록 변경.** TanStack Query는 구독자 알림을 기본으로 `setTimeout(0)`에 묶어 보내므로(`@tanstack/query-core` `notifyManager`), React·Vue의 낙관적 변경은 클릭 직후의 페인트 뒤에 그려질 수 있습니다. 이 경우 `duration`에는 그 렌더가 빠지므로 이 값을 따로 잽니다.
- **다시 그린 범위.** 행 컴포넌트가 렌더·갱신될 때 세는 `rowRenders`(React 행 본문, Vue `onBeforeMount`·`onBeforeUpdate`, Angular 행 템플릿 갱신)와 `filterTickets` 호출 수를 단계마다 셉니다.
- **DOM 변경.** `MutationObserver`가 단계마다 본 추가·삭제 노드 수와 속성·텍스트 변경 수의 합입니다. 같은 값을 다시 쓴 기록도 셉니다.
- **첫 행 표시.** 탐색 시작부터 첫 행이 DOM에 나타날 때까지(`performance.now()`)이며, 목록 응답 지연 150 ms가 들어 있습니다.
- **습관 변형.** 런타임 수치가 아니라 동작 차이(낙관적 변경이 보이는지, 입력이 남는지, 요청 수, 열린 상태가 남는 행)를 Playwright로 확인합니다.

## 화면에서 확인하기

[공통 실행 절차](../../../README.md#로컬-실행)로 서버를 켜기 전에 `npm run build:frameworks`를 한 번 실행하고 [React 습관과 Vue·Angular](http://127.0.0.1:5173/experiments/framework-tickets/#playground)를 엽니다.

1. **프레임워크**를 바꿔 세 후보가 같은 화면인지 봅니다. 필터·검색어·페이지를 바꾼 뒤 새로고침과 뒤로 가기를 눌러 URL 상태를 확인합니다.
2. 티켓을 열고 상태를 **처리 완료**로 바꾼 뒤 답변 없이, 또는 공백만 넣고 저장해 검증 메시지를 봅니다.
3. 답변에 `#fail`을 넣고 저장하면 목록이 먼저 바뀌었다가 400 ms 뒤 되돌아가고, 입력한 답변은 남습니다.
4. **변형**을 바꿔 습관 변형을 엽니다. 예를 들어 Angular `mutate-signal`에서 3번을 하면 저장 중 목록이 바뀌지 않고 실패 뒤에 바뀐 값이 남습니다.

[선택지](http://127.0.0.1:5173/experiments/framework-tickets/#options)의 **습관 변형별 코드**를 펼치면 습관 변형마다 습관 코드와 권하는 코드의 발췌가 나란히 나옵니다. 발췌마다 `main`의 해당 줄로 가는 링크가 붙습니다. Vue·Angular 원본의 줄이 바뀌면 `Results.tsx`의 발췌와 줄 번호를 함께 고칩니다. `tests/code-excerpts.spec.ts`가 발췌를 링크한 줄과 대조합니다.

## 재실행과 원본

```sh
npm run build
npm test -- tests/framework-tickets.spec.ts
npm run measure:frameworks
```

`npm run measure:frameworks`는 두 패키지와 루트를 `test-results/framework-tickets-dist/`에 빌드하고 로컬 미리보기로 서비스한 뒤, 설치된 Chrome(`channel: 'chrome'`, 헤드리스)의 새 컨텍스트에서 조건마다 로드합니다. 회차마다 조건 순서를 돌려 같은 후보가 늘 먼저 실행되지 않게 합니다. `--loads=`·`--cpu=`·`--page-sizes=`·`--out=`으로 바꿀 수 있고 기본 출력은 `test-results/framework-tickets.json`입니다. [측정 코드](../../../scripts/measure-framework-tickets.mjs) · [Playwright 검증](../../../tests/framework-tickets.spec.ts) · [측정 원본](evidence/framework-tickets-benchmark.json)

Playwright 설정은 `npm run build:frameworks`를 먼저 실행한 뒤 개발 서버를 켭니다. 측정이 도는 동안 두 패키지를 다시 빌드하면 서비스 중인 파일이 바뀌므로 테스트를 함께 돌리지 않습니다. Playwright는 실행할 때 `test-results/`를 비우므로, 측정 출력은 테스트 전에 옮기거나 `--out=`으로 다른 곳에 씁니다.
