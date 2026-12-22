# React 습관과 Vue·Angular 결과 보고서

[실험 목차](../README.md) · [실험 지침](README.md) · [Playground](http://127.0.0.1:5173/experiments/framework-tickets/#playground) · [측정 원본](evidence/)

[결론](#결론) · [비교 조건](#무엇을-비교했나) · [장점과 주의점](#장점과-주의점) · [이식 비용](#이식-비용) · [런타임](#런타임) · [프레임워크 선택](#프레임워크-선택과-트레이드오프) · [라이브러리 선택](#라이브러리-선택과-트레이드오프) · [무엇을 고르나](#무엇을-고르나) · [해석 한계](#해석-한계와-미측정)

업무에서 쓰던 React 패턴으로 만든 티켓 처리 화면을 Vue와 Angular에서 idiomatic(그 프레임워크에서 흔히 권하는 방식을 따른)하게 다시 만들고, React 습관을 그대로 옮긴 변형 여섯 개와 비교했습니다.

## 결론

**페이지를 나눈 화면에서는 세 후보 모두 상호작용의 Event Timing `duration`(입력부터 다음 페인트까지 걸린 시간)이 64 ms 이하여서 이 지표로는 갈리지 않았습니다. 프레임워크는 라우터·폼·HTTP와 템플릿 타입 검사를 얼마나 정해 주길 원하는지와 React 습관이 어떤 규칙에서 잘못 동작하는지로 고르고, 서버 상태·폼 라이브러리는 프레임워크를 정한 뒤 따로 고릅니다.**

| 이럴 때 | 고를 것 | 대신 감수할 것 |
|---|---|---|
| 라우터·폼·HTTP와 템플릿 타입 검사까지 프레임워크가 한 벌로 정해 주길 원할 때 | **Angular** | 코드(381줄, React 295줄, 습관 변형 분기와 Signal Forms 연결 포함)와 JS 번들(gzip 101.2 kB, Router·Forms·HTTP 포함)이 가장 컸습니다. `key`가 없어 티켓마다 컴포넌트를 새로 만드는 구조를 따로 써야 했고, 모르고 `@if`나 `linkedSignal`을 `key`처럼 쓰면 에러 없이 앞 티켓의 상태가 남거나 입력이 지워졌습니다. |
| 컴포넌트를 React와 비슷한 양으로 옮기고, 라우터와 store 밖의 도구는 직접 고를 때 | **Vue** | 빌드에 `vue-tsc`를 넣어야 템플릿 타입 오류가 빌드에서 걸립니다. 반응형 store를 구조분해하거나, 렌더마다 새 객체를 만들거나, 한글 입력에 `v-model`을 쓰면 에러 없이 화면이 잘못 동작했습니다. |
| 위 두 가지가 바꿀 이유가 되지 않을 때 | **React 유지** | 큰 목록은 `memo`로 다시 그리는 범위를 직접 좁히고, 라우터 없이 만든 부분의 빈틈(수정 키(Cmd/Ctrl/Shift/Alt) 클릭, 중복 기록)을 직접 막아야 합니다. |

- **서버 상태 라이브러리는 근거에서 뺐습니다.** 이 실험은 Vue + TanStack Query, Angular + `httpResource` 한 조합씩만 만들었습니다. Vue는 Pinia Colada, Angular는 TanStack Angular Query로도 만들 수 있습니다. 서버 상태 모듈은 25·25·29줄이었고, Angular의 29줄에서 습관 변형 분기 6줄을 빼면 23줄입니다(직접 셈). 저장과 되돌리기를 직접 쓴 Angular도 서버 상태 코드 양은 React와 비슷했습니다. 라이브러리를 바꾸면 달라지는 것은 [따로 정리](#라이브러리를-바꾸면-달라지는-것)했습니다.
- **목록이 느리면 프레임워크보다 행 수가 먼저입니다.** 1,000행을 한 번에 그리면 후보마다 가장 느린 상호작용이 200 ms 이상이었고, 다시 그리는 행을 2개 이하로 줄여도 React 밀도 전환은 256 → 224 ms(React · memo), Vue 티켓 열기는 272 → 200 ms(Vue · href 문자열)로 32 ms와 72 ms만 줄었습니다.
- **잘못 동작한 습관은 컴파일 오류도 콘솔 오류도 내지 않았습니다.** 옮길 때는 [에러 없이 잘못 동작하는 것](#에러-없이-잘못-동작하는-것)의 항목을 리뷰에서 확인해야 합니다.

[기준별 비교와 선택 과정](#프레임워크-선택과-트레이드오프) · [라이브러리 선택](#라이브러리-선택과-트레이드오프) · [상황별 선택](#무엇을-고르나)

## 무엇을 비교했나

같은 티켓 처리 화면(목록·필터·정렬·페이지를 URL에 둠, 상세 처리 폼, 낙관적 저장과 되돌리기, 헤더의 행 밀도 전환)을 세 번 만들었습니다. React 후보는 업무에서 쓰던 패턴(TanStack Query key factory와 `onMutate` 되돌리기, zustand selector, `useState` draft와 순수 검증 함수, `key={id}` 초기화, `memo` 없음, `history`로 읽는 URL 상태)을 그대로 따랐고, Vue와 Angular 후보는 각 프레임워크에서 idiomatic하게 만들었습니다. React 습관을 그대로 옮긴 코드는 습관 변형으로 따로 두었습니다. 데이터·검증 함수·스타일시트·모의 API는 세 후보가 같습니다. [실험 지침](README.md#비교-설계)

## 장점과 주의점

**확인 방법**의 테스트 이름은 [Playwright 검증](../../../tests/framework-tickets.spec.ts)의 테스트입니다. 그중 일곱 개(`store-destructure`, Vue 기준 후보의 링크 객체, `mutate-signal`, `double-subscribe`, `track-index`, `reuse-detail`, `linked-source`)는 잘못 동작하는 코드와 고친 코드를 나란히 엽니다. 두 개(`the compiler rejects…`, `passing a destructured prop…`)는 틀린 코드가 컴파일에서 거부되는지 보고, 나머지는 고친 상태나 후보별 동작을 확인합니다. 테스트 밖에서 확인한 것(런타임 측정, 구현 중 수동 확인, 라이브러리 소스)은 칸마다 따로 적었습니다.

### 그대로 옮겨지거나 더 나아진 것

| React에서 하던 일 | Vue | Angular | 확인 방법 |
|---|---|---|---|
| 서버 캐시와 낙관적 저장 | `@tanstack/vue-query`가 같은 `useQuery`·`useMutation` API여서 key factory와 `onMutate`·`onError` 되돌리기를 거의 그대로 옮겼습니다. | `httpResource`에는 mutation과 되돌리기 API가 없어 직접 썼습니다. 저장 중 목록이 먼저 바뀌고 실패하면 되돌아가는 동작은 같습니다. | `validates the reply, shows a save at once and rolls back a failed one` |
| 공유 UI 상태를 selector로 좁혀 읽기, 자식은 `memo`로 고정 | store에서 읽은 값만 추적해 selector가 필요 없고, props가 같은 자식 컴포넌트는 `memo` 없이 건너뜁니다. 밀도 전환에서 다시 그린 행이 0개였습니다(React는 `memo` 없이 보이는 행 전부). | 읽은 signal만 추적하고, `OnPush`가 기본이라 input이 같은 자식을 건너뜁니다. 밀도 전환에서 다시 그린 행이 0개였습니다. | [런타임](#런타임) 측정의 `rowRenders` |
| 템플릿 타입 오류 잡기 | `vite build`만으로는 템플릿 타입 오류가 통과했습니다(종료 코드 0). `vue-tsc`가 TS2362로 잡아서 빌드 스크립트 앞에 넣었습니다. | `ngc`가 모델에 없는 필드 바인딩을 TS2551로 막습니다. `strictTemplates`가 기본입니다. | Angular: `the compiler rejects a template binding…` · Vue: 구현 중 수동 확인 |
| 잘못된 반응성 사용을 빌드에서 막기 | 구조분해한 prop을 `watch()`에 바로 넘기면 SFC 컴파일러가 거부합니다. | — | `passing a destructured prop straight to watch()…` |
| URL 상태 | vue-router의 `query`로 읽고, 새로고침·뒤로 가기가 React 후보와 같게 동작합니다. 수정 키 클릭(새 탭)과 같은 주소로의 이동은 라우터가 알아서 처리합니다. | Router `queryParamMap`과 `queryParamsHandling: 'merge'`로 같은 동작이고, 수정 키 클릭과 같은 주소 이동도 라우터가 처리합니다. 새로고침 뒤 `<select [value]>`도 맞게 선택됐습니다(렌더 순서에 기대는지는 확인하지 않음). CPU 4배 감속에서 검색어를 빠르게 입력해도 글자가 빠지지 않았습니다. | `keeps page, filters and keyword in the URL…` · `leaves a modified click…` · `keeps every key of a keyword typed quickly…` |

### 에러 없이 잘못 동작하는 것

모두 컴파일 오류나 콘솔 오류가 없었습니다.

| 옮긴 React 습관 | 무엇이 잘못되나 | 고친 방법 | 확인 방법 |
|---|---|---|---|
| 훅이 돌려준 값을 구조분해(Vue `store-destructure`) | Pinia store를 `const { density } = useUiStore()`로 읽으면 그 순간 값으로 굳습니다. 헤더 버튼은 눌렸다고 표시되지만 표는 `comfortable`에 머뭅니다. | `storeToRefs(useUiStore())` | `destructuring the Pinia store freezes…` |
| 렌더마다 객체를 새로 만들기(Vue 기준 후보) | React에서는 어차피 다시 그려 신경 쓰지 않던 객체 생성이 Vue에서는 다시 그리는 조건이 됩니다. 흔히 쓰는 `:to` 객체처럼 행 링크 대상을 route query에서 객체로 계산하면, 탐색할 때마다 새 객체라 바뀐 것으로 봅니다. 티켓 하나를 열면 보이는 20행이 모두 다시 그려졌습니다. 문자열이면 새로 선택한 1행만, 이미 열린 티켓이 있으면 선택이 풀린 행까지 2행입니다([런타임](#런타임) 표의 2행). | 같은 대상을 `router.resolve(...).fullPath` 문자열로 계산(`string-href` 빌드) | `a link target computed as a new object…` |
| 입력은 `v-model`로(Vue) | `v-model`은 한글 같은 IME 조합이 끝날 때까지 값을 바꾸지 않습니다. 검색어를 조합하는 동안 목록이 걸러지지 않았고, 답변을 조합하는 동안 저장 버튼이 꺼져 있었습니다. React `onChange`와 Angular는 조합 중에도 바뀝니다. | `:value`와 `@input`(Vue 문서가 IME 언어에 권하는 방법) | `filters while a Korean syllable is still being composed` · 검색어는 고치기 전 실패를 확인, 답변은 고친 뒤 통과만 확인 |
| 링크를 그냥 두기(Vue `RouterLink`) | query만 다른 링크를 모두 정확히 일치하는 현재 페이지로 보고 행 링크 전부에 `aria-current="page"`를 붙였습니다. | `custom` 슬롯으로 `<a>`를 직접 그림 | `…marks no row link as the current page`(고친 뒤 상태) · 고치기 전은 구현 중 수동 확인 |
| 객체를 제자리에서 고치기(Angular `mutate-signal`) | signal은 같은 참조를 바뀌지 않은 것으로 봅니다. 저장 중 목록이 바뀌지 않고, 되돌릴 때 쓰려고 들고 있던 객체까지 바뀌어 실패 뒤에도 저장 안 된 값이 남습니다. | `value.update`로 새 배열과 새 객체 | `mutating the list in place hides the optimistic change…` |
| 같은 요청 결과를 두 곳에서 구독(Angular `double-subscribe`) | `HttpClient` Observable은 구독할 때마다 요청합니다. `async` 파이프 두 개로 목록 요청이 1건에서 3건이 됐습니다. | `httpResource` 하나를 공유 | `two async pipes on one HttpClient Observable…` |
| 목록 key를 위치로(Angular `track-index`) | 필터를 바꾸면 첫 행의 미리보기 열림 상태가 다른 티켓에 남습니다. React의 index key와 같은 종류의 문제입니다. | `track ticket.id` | `tracking rows by $index…` |
| `key`가 컴포넌트를 새로 만들어 준다고 기대하기(Angular `reuse-detail`) | Angular에는 `key`가 없고, `@if (selected(); as ticket)`은 값이 바뀌어도 같은 컴포넌트를 씁니다. 저장 중에 다른 티켓을 열면 새 티켓 폼이 '저장 중…'으로 잠기고, 앞 티켓의 응답이 오면 그 상태값과 '저장했습니다.'가 새 티켓 폼에 들어갑니다. 리뷰에서 찾은 버그였습니다. | 한 항목 목록을 `@for … track ticket.id`로 그려 티켓마다 새로 만들기 | `drawing the detail with @if hands the next ticket the pending save…` |
| `key={id}`처럼 id만 보고 초기화(Angular `linked-source`) | `linkedSignal`은 `source`나 `computation`에서 읽은 signal이 바뀔 때마다 다시 계산하고 `source` 값이 같은지는 비교하지 않습니다. 낙관적 객체가 들어올 때마다 입력과 결과 메시지가 지워져, 저장 실패 메시지도 입력한 답변도 남지 않았습니다. | `source: ticket`, `previous.source.id`와 같으면 이전 값 유지 | `a linkedSignal source getter resets…` · 원인은 `@angular/core` 소스 |
| 검증을 내장 규칙에 맡기기(Angular Signal Forms) | `required()`는 `''`만 빈 값으로 봐서 공백만 있는 답변이 통과합니다. `maxLength()`는 `maxlength` 속성을 붙여 500자 넘게 입력하는 것 자체를 막아 React·Vue와 동작이 달랐습니다. 오류를 `touched()`로 보이면 저장 전 칸을 벗어나기만 해도 오류가 떴습니다. | 공통 `validateDraft`를 `validate()` 규칙으로 연결하고, 오류는 저장을 누른 뒤에만 표시 | 공백 답변으로 저장 요청이 나가지 않는지 세 후보 모두 `validates the reply…`가 확인 · `required()` 동작은 `@angular/forms` 소스 |

### React 후보에서 드러난 것

기준으로 삼은 React 패턴에도 라우터와 라이브러리가 해 주던 일을 빠뜨린 곳이 있었습니다.

| 패턴 | 무엇이 문제였나 | 고친 방법 | 확인 방법 |
|---|---|---|---|
| 직접 만든 링크(`preventDefault` 후 `history.pushState`) | Cmd/Ctrl/Shift+클릭까지 가로채 새 탭으로 열 수 없었습니다. vue-router와 Angular `RouterLink`는 이런 클릭을 브라우저에 넘깁니다. | 수정 키 클릭이나 왼쪽이 아닌 버튼이면 브라우저에 맡김 | `leaves a modified click…` · 고치기 전 실패를 확인 |
| 같은 주소로 `pushState` | 열린 티켓을 다시 누르면 기록이 하나 더 쌓여 뒤로 가기를 두 번 눌러야 닫혔습니다. 두 라우터는 같은 주소로의 이동을 무시합니다. | 다음 주소가 지금 주소와 같으면 건너뜀 | 같은 테스트의 뒤로 가기 확인 |
| TanStack Query의 낙관적 갱신 | 구독자 알림이 기본으로 `setTimeout(0)`에 묶여(`@tanstack/query-core` `notifyManager`), 낙관적 변경이 클릭 직후의 페인트 뒤에 그려질 수 있습니다. `duration` 값은 낮게 나오지만 목록은 늦게 바뀝니다. Vue Query도 같은 코어를 씁니다. | 고치지 않음. 측정에 '저장 후 목록 변경'을 따로 둠 | [런타임](#런타임) |

## 이식 비용

| 항목 | React | Vue | Angular |
|---|---:|---:|---:|
| 서버 상태 | 25줄 | 25줄 | 29줄 |
| URL 상태 | 28줄 | 23줄 | 20줄 |
| 공유 UI 상태 | 6줄 | 7줄 | 6줄 |
| 목록·필터·행 | 117줄 | 111줄 | 146줄 |
| 처리 폼 | 76줄 | 78줄 | 115줄 |
| 앱 골격·진입점 | 43줄 | 45줄 | 65줄 |
| **설정을 뺀 합계** | **295줄** | **289줄** | **381줄** |
| 빌드·타입 설정 | 0줄(루트 설정 공유) | 26줄 | 55줄 |
| JS · gzip(원본) | 84.0 kB(269.2 kB) | 53.3 kB(149.1 kB) | 101.2 kB(331.7 kB) |
| CSS · gzip | 1.4 kB | 1.4 kB | 1.3 kB |
| 런타임 의존성 | react, react-dom, @tanstack/react-query, zustand | vue, pinia, @tanstack/vue-query, vue-router | @angular/core·common·platform-browser·router·forms, rxjs, tslib |

- 줄 수는 빈 줄과 주석만 있는 줄을 뺀 값이며 [측정 스크립트](../../../scripts/measure-framework-tickets.mjs)가 파일 목록을 관심사로 묶어 셉니다. 습관 변형과 비교 빌드 분기가 들어 있습니다. 변형은 React 1개, Vue 2개, Angular 5개라 Angular 쪽 분기가 가장 많습니다.
- Angular는 목록·폼·앱 골격에서 길어졌습니다(React보다 90줄 많음). 템플릿 안의 `@for`·`@if` 블록, 컴포넌트 데코레이터, Signal Forms 연결, 티켓별로 상세를 새로 만드는 코드와 습관 변형 분기가 더해졌습니다. 서버 상태 모듈(29줄)은 습관 변형 분기 6줄을 빼면 23줄로, 저장과 되돌리기를 직접 쓰고도 React(25줄)와 비슷했습니다(직접 셈).
- 번들 크기는 같은 zlib gzip으로 잰 값입니다. React는 루트 빌드에서 다른 실험과 나눈 청크까지 이 진입점이 받는 파일을 모두 더했습니다.

## 런타임

macOS(Darwin 27.2.0) arm64 · Apple M2 · 8코어 · 24 GiB · Node v24.18.0 · Chrome 158.0.8127.108(헤드리스, `channel: 'chrome'`) · 1280×900 · React 19.3.1 · Vue 3.5.47 · Angular 22.3.2 · Vite 8.3.8 · `@angular/build` 22.3.0. 행 1,000건, CPU 4배 감속, 조건마다 새 컨텍스트에서 5회 로드했고 회차마다 조건 순서를 돌렸습니다. [측정 원본](evidence/framework-tickets-benchmark.json)

### 페이지 크기 1,000 · 가장 느린 Event Timing `duration`, ms

로드마다 같은 종류에서 가장 느린 Event Timing `duration`을 고른 뒤 5회의 중앙값(최소–최대)입니다. 8 ms 단위입니다.

| 후보 | 밀도 전환 | 티켓 열기 | 저장 | 검색어 입력 | 저장 후 목록 변경 |
|---|---:|---:|---:|---:|---:|
| React | 256 (248–288) | 192 (184–192) | 40 (32–40) | 80 (80–88) | 67.7 |
| React · memo | 224 (224–232) | 168 (160–168) | 32 (32–40) | 88 (80–96) | 48.5 |
| Vue | 208 (200–224) | **272** (256–280) | 72 (64–72) | 152 (144–152) | 25.2 |
| Vue · href 문자열 | 208 (200–216) | 200 (184–208) | 64 (56–64) | 152 (144–160) | 24.1 |
| Angular | 192 (184–200) | 216 (208–224) | 64 (56–88) | 120 (112–128) | 23.8 |

저장 후 목록 변경은 저장 버튼을 누른 때부터 표 본문의 DOM이 처음 바뀔 때까지의 중앙값(20회)입니다.

### 페이지 크기 1,000 · 상호작용 한 번에 다시 그린 행

| 후보 | 밀도 전환 | 티켓 열기 | 저장 | 검색어 입력 |
|---|---:|---:|---:|---:|
| React | 1,000 | 1,000 | 2,000 | 1,000 |
| React · memo | 0 | 2 | 2 | 1,000 |
| Vue | 0 | **1,000** | 2 | 1,000 |
| Vue · href 문자열 | 0 | 2 | 2 | 1,000 |
| Angular | 0 | 2 | 2 | 1,000 |

검색어 입력은 모든 후보에서 1,000행이 다시 그려집니다. 행 링크가 현재 검색어를 담고 있어 링크 주소가 모두 바뀌기 때문입니다(DOM 변경 1,000~1,008건).

### 페이지 크기 20 · 가장 느린 Event Timing `duration`, ms

| 후보 | 밀도 전환 | 티켓 열기 | 저장 | 다음 페이지 | 검색어 입력 |
|---|---:|---:|---:|---:|---:|
| React | 56 | 40 | 16 | 24 | 24 |
| React · memo | 56 | 40 | 16 | 24 | 24 |
| Vue | 56 | 48 | 32 | 32 | 40 |
| Vue · href 문자열 | 56 | 40 | 24 | 32 | 40 |
| Angular | 24 | 56 | 24 | 40 | 32 |

모든 후보·상호작용이 64 ms 이하였고 최소–최대는 [측정 원본](evidence/framework-tickets-benchmark.json)에 있습니다. 다음 페이지로 넘길 때 DOM 변경은 React 44건, Vue 42건, Angular 281건이었습니다. Angular는 새 행을 문서에 넣은 뒤 텍스트와 속성을 채우는 것으로 보이며(가설) 변경 기록이 많았지만, 시간 차이는 16 ms 이하였습니다.

### 읽는 법

- **다시 그린 행 수의 차이만큼 시간이 줄지는 않았습니다.** 밀도 전환에서 Vue·Angular는 다시 그린 행이 0개였지만 React(1,000행)보다 48~64 ms 빨랐을 뿐이고, 세 후보 모두 192 ms 이상이었습니다. 1,000행 표의 스타일·레이아웃 계산이 공통 비용으로 남는다고 봅니다(가설).
- **티켓 열기는 첫 번째가 가장 느립니다.** 페이지 크기 1,000의 로드 25회 모두에서 첫 열기가 그 로드의 다른 세 번보다 느렸습니다. 상세 패널이 처음 열리며 표가 두 칸 배치로 좁아져 1,000행을 다시 배치하는 비용으로 봅니다(가설). 네 번 모두의 중앙값으로 보면 React 64 ms, React · memo 48 ms, Vue 144 ms, Vue · href 문자열 80 ms, Angular 96 ms였습니다.
- **Vue의 검색어 입력(152 ms)이 React(80 ms)보다 느렸습니다.** 행마다 라우터가 링크 주소를 다시 계산하는 비용이라고 추정합니다(가설). Angular `RouterLink`도 행마다 주소를 다시 만듭니다.
- **저장은 두 값을 함께 봐야 합니다.** React의 `duration`(40 ms, React · memo 32 ms)은 Vue·Angular보다 낮지만, 목록은 67.7 ms(React · memo 48.5 ms)에 바뀌었습니다. TanStack Query가 구독자 알림을 `setTimeout(0)`으로 미루므로 `duration` 값에는 목록을 다시 그리는 시간이 빠질 수 있습니다. 같은 코어를 쓰는 Vue는 25.2 ms, 클릭 처리 안에서 signal을 바꾸는 Angular는 23.8 ms였습니다.
- 첫 행 표시(목록 응답 지연 150 ms 포함)는 페이지 크기 20에서 React 371 ms, Vue 300 ms, Angular 336 ms였습니다.

## 프레임워크 선택과 트레이드오프

React만 써 온 개발자가 Vue나 Angular를 고를 때 무엇을 얻고 무엇을 내주는지, 같은 기준에 세 프레임워크를 놓고 비교했습니다. React·Vue·Angular 칸은 이 실험 후보의 구현 방식이고, 트레이드오프 칸은 근거 칸의 결과에서 미루어 본 판단입니다.

### 기준별 비교

| 기준 | React | Vue | Angular | 트레이드오프 | 이 실험의 근거 |
|---|---|---|---|---|---|
| 다시 그리는 범위 | 부모가 다시 그리면 자식도 다시 그립니다. 건너뛰려면 `memo`를 직접 씁니다. | 컴포넌트가 읽은 반응형 값이 바뀔 때만 다시 그립니다. | 읽은 signal이 바뀐 뷰만 갱신합니다(`OnPush`·zoneless 기본). | React는 동작이 단순한 대신 큰 목록에서 최적화를 직접 해야 합니다. Vue·Angular는 자동으로 건너뛰는 대신 무엇이 '바뀐 값'으로 보이는지(새 객체, 같은 참조)를 알고 써야 합니다. | 1,000행 밀도 전환에서 다시 그린 행: React 1,000, Vue·Angular 0. 시간은 256·208·192 ms로 행 수만큼 줄지는 않음([읽는 법](#읽는-법)). Vue 링크 대상 객체는 티켓을 열 때마다 1,000행을 다시 그림 |
| 상태를 바꾸는 방법 | 새 값으로 바꿉니다(zustand `set`, TanStack `setQueryData`). | `ref`에 대입합니다(`density.value = …`). 서버 캐시는 TanStack 규칙대로 새 배열로 바꿉니다. | signal에 `set`·`update`로 새 값을 넣습니다. | Vue는 값을 대입만으로 바꿀 수 있는 대신, store를 구조분해하면 추적이 끊깁니다. Angular는 React처럼 새 참조를 만들어야 하고, 어기면 에러 없이 화면이 잘못 동작합니다. | `store-destructure`, `mutate-signal` 테스트 |
| 기본으로 주는 범위 | UI 라이브러리입니다. 라우터·서버 상태·폼은 따로 고르거나 만듭니다. | 코어와 공식 라우터·Pinia가 있고, 서버 상태는 따로 고릅니다. | 라우터·폼·HTTP가 한 버전으로 함께 옵니다. | React는 고를 자유가 큰 대신 직접 만든 부분이 빈틈이 됩니다. Angular는 고를 일이 적은 대신 설정이 길고 컴파일러가 TypeScript `>=6.0 <6.1`만 받습니다. Vue도 `vue-tsc`가 TypeScript 7에서 돌지 않아 패키지에 TypeScript 6을 고정했습니다. | React 후보가 직접 만든 URL 코드의 버그 2개(테스트). 프레임워크 전용 설정 0·26·55줄 |
| 템플릿 타입 검사 | JSX라 루트 빌드의 `tsc --noEmit`이 함께 검사합니다. | SFC 템플릿은 `vue-tsc`를 따로 넣어야 검사합니다. | `strictTemplates`가 기본이라 빌드가 검사합니다. | Vue는 도구를 하나 더 넣으면 같은 효과를 얻지만, 빠뜨리면 템플릿 타입 오류가 빌드를 통과합니다. | `ngc` TS2551(테스트). Vue의 `vite build` 통과(종료 코드 0)와 `vue-tsc` TS2362는 구현 중 수동 확인. React는 오류 probe 없이 빌드 설정만 확인 |
| 컴포넌트를 새로 만들기 | `key={id}` | `:key` | `key`가 없어 한 항목 목록을 `@for … track id`로 그립니다. | React·Vue는 의도가 속성 하나로 드러납니다. Angular는 우회 구조라 주석이 필요하고, 모르고 `@if`로 쓰면 앞 티켓의 상태가 남습니다. | `reuse-detail` 테스트 |
| React에서 옮기는 양 | 기준 295줄 | 289줄 | 381줄(29% 많음) | Vue는 옮길 양이 적은 대신, 모양이 같은 코드가 다른 규칙으로 동작하는 곳을 찾아야 합니다. Angular의 차이는 목록·폼·앱 골격에서 났고 습관 변형 분기와 Signal Forms 연결이 함께 들어 있습니다. 줄 수는 구현 시간의 대리 지표일 뿐이고 구현 시간은 미측정입니다. | [이식 비용](#이식-비용) 표 |
| JS 번들(gzip) | 84.0 kB | 53.3 kB | 101.2 kB | Angular가 가장 컸습니다. 기본으로 주는 범위가 넓어서라고 보지만 번들 구성은 분석하지 않았습니다(가설). Vue 번들에는 TanStack Query가 들어 있어, 다른 서버 상태 라이브러리를 고르면 값이 달라집니다(미측정). | 측정 |
| 런타임(CPU 4배 감속) | 페이지 크기 20에서 64 ms 이하. 1,000행에서 가장 느린 것은 밀도 전환 256 ms | 64 ms 이하. 티켓 열기 272 ms | 64 ms 이하. 티켓 열기 216 ms | 페이지를 나눈 화면에서는 고르는 기준이 되지 않았습니다. 1,000행에서는 상호작용마다 빠른 후보가 달랐습니다(예: 검색어 입력 React 80 ms, Vue 152 ms). | [런타임](#런타임) 표 |
| React 습관이 에러 없이 잘못 동작한 곳 | 해당 없음(기준) | 4가지: 반응성 2(store 구조분해, 새 객체를 만드는 computed), 한글 입력 1, 링크 1 | 6가지: 컴포넌트 수명 2(`@if` 재사용, `linkedSignal`), 제자리 수정 1, 위치 추적 1, `HttpClient` 구독 1, Signal Forms 규칙 1 | 개수는 만든 습관 변형 수(Vue 1개, Angular 5개)와 고른 API에 달려 있어 어느 쪽이 더 많다고 보지 않습니다. 위치 추적은 React의 index key와 같은 종류의 문제이고, 제자리 수정도 React 문서가 피하라고 하는 습관입니다(이 실험에서 React 쪽 변형은 만들지 않음). 프레임워크 자체의 차이로 볼 것은 Vue의 반응성·입력 규칙과 Angular에 `key`가 없는 점입니다. 익히는 데 드는 시간은 재지 않았습니다(미측정). | [에러 없이 잘못 동작하는 것](#에러-없이-잘못-동작하는-것) 표 |
| 생태계·채용·SSR·장기 유지보수 | 미측정 | 미측정 | 미측정 | 이 실험의 범위 밖입니다. | — |

### 선택 과정

위 기준을 하나씩 걸러, 남은 차이로 [결론](#결론)의 표를 만들었습니다.

1. **런타임은 기준에서 뺐습니다.** 페이지 크기 20에서는 세 후보의 모든 상호작용이 64 ms 이하였습니다. 1,000행에서는 상호작용마다 빠른 후보가 달랐습니다. 세 후보 기본 구현의 밀도 전환과 티켓 열기는 페이지 크기를 20에서 1,000으로 늘릴 때 152~224 ms 늘었습니다. 같은 1,000행에서 후보 사이 차이는 64~80 ms로 그보다 작았습니다. 저장과 검색어 입력에서는 두 차이가 비슷했습니다. 목록이 느리면 어느 프레임워크든 한 번에 그리는 행 수를 먼저 줄입니다.
2. **서버 상태·폼 라이브러리도 기준에서 뺐습니다.** 프레임워크마다 바꿔 끼울 수 있고(Vue: TanStack Query·Pinia Colada·VeeValidate, Angular: `httpResource`·TanStack Angular Query·Reactive Forms), 이 실험은 한 조합씩만 만들었습니다. 서버 상태 모듈은 25·25·29줄로 차이가 작았습니다. 라이브러리에 달린 결과는 [라이브러리를 바꾸면 달라지는 것](#라이브러리를-바꾸면-달라지는-것)에 있습니다.
3. **남은 차이는 프레임워크 자체에서 났습니다.**
   - 기본으로 정해 주는 범위: Angular는 라우터·폼·HTTP와 템플릿 타입 검사까지 정해 줍니다. Vue는 공식 라우터와 store가 있고 템플릿 타입 검사는 `vue-tsc`를 더해야 합니다. React는 모두 직접 고르거나 만듭니다.
   - React 습관이 잘못 동작하는 규칙: Vue는 반응형 값의 구조분해, 렌더마다 만드는 새 객체, 한글 조합 중 `v-model`입니다. Angular는 `key`가 없어 컴포넌트 수명(`@if` 재사용, `linkedSignal`)에서 잘못 동작했습니다. 잘못 동작한 개수(4·6가지)는 만든 변형 수에 달려 있어 비교에 쓰지 않았습니다.
   - 옮기는 양: 295·289·381줄. Angular의 차이는 목록·폼·앱 골격에서 났고 습관 변형 분기와 Signal Forms 연결이 함께 들어 있습니다. JS 번들(84.0·53.3·101.2 kB)은 고른 라이브러리가 함께 들어 있는 값입니다.
4. **그래서** 정해 주는 범위가 중요하면 **Angular**, 옮기는 양을 줄이고 컴포넌트 구조(`key` 초기화 등)를 React와 비슷하게 두려면 **Vue**, 둘 다 바꿀 이유가 되지 않으면 **React 유지**입니다. React를 유지할 때 `memo`로 다시 그리는 범위를 좁히면 1,000행에서 밀도 전환 32 ms, 티켓 열기 24 ms가 줄었습니다.

## 라이브러리 선택과 트레이드오프

도구는 세 가지 기준으로 골랐습니다.

1. **각 프레임워크의 idiomatic한 도구.** 실험을 설계할 때 정한 규칙입니다. 프레임워크가 직접 제공하거나 공식 문서가 권하는 도구를 먼저 썼습니다. Vue 공식 문서는 새 앱에 Pinia를, SFC 타입 검사에 `vue-tsc`를 권하고, IME 입력에는 `v-model` 대신 직접 `input` 이벤트와 값 바인딩을 쓰라고 안내합니다(2026-12-04 확인).
2. **직접 제공하는 도구가 없으면 React 후보와 같은 계열.** 차이가 라이브러리가 아니라 프레임워크에서 나오게 하려는 것입니다. Vue의 서버 상태가 여기에 해당합니다.
3. **비교 후보 밖의 의존성은 더하지 않기.**

그래서 서버 상태는 Angular가 프레임워크의 `httpResource`(기준 1), Vue가 React와 같은 TanStack Query(기준 2)로 서로 다른 라이브러리입니다. Vue와 Angular의 서버 상태 차이에는 프레임워크 차이와 라이브러리 차이가 섞여 있어, 프레임워크를 고르는 근거에서 뺐습니다.

React 후보의 도구(TanStack Query, zustand, 직접 만든 URL 상태)는 업무 코드에서 가져왔으므로 여기서 고르지 않았습니다. 그 비용은 [React 후보에서 드러난 것](#react-후보에서-드러난-것)에 있습니다.

아래 표의 "대안이 나을 때"는 각 라이브러리가 맡는 범위와 이 실험에서 생긴 비용으로 미루어 본 판단입니다. 대안의 버전은 2026-12-04 npm 레지스트리 기준이고, Angular API의 공개 단계는 설치한 22.3.2의 타입 선언에서 확인했습니다.

### Vue

| 관심사 | 고른 것 | 쓰지 않은 대안 | 고른 이유 | 이 선택으로 생긴 비용 | 대안이 나을 때 |
|---|---|---|---|---|---|
| 서버 상태 | `@tanstack/vue-query` 5.108 | Pinia Colada 2.0, 직접 만든 composable | Vue에는 Angular `httpResource` 같은 기본 데이터 계층이 없어 기준 2를 따랐습니다. key factory와 `onMutate` 되돌리기를 그대로 옮겨 서버 상태 코드가 React와 같은 25줄이었습니다. | 같은 코어라 낙관적 변경이 `setTimeout(0)` 뒤에 그려질 수 있습니다(라이브러리 소스). UI 상태(Pinia)와 서버 캐시가 다른 두 계층입니다. | 이미 Pinia를 쓰고 한 계층으로 묶고 싶으면 Pinia Colada. 요청이 몇 개뿐이고 캐시·되돌리기가 필요 없으면 composable |
| 공유 UI 상태 | Pinia 4.1 setup store | 모듈에 둔 `ref`·`reactive`, `provide`·`inject` | Vue 공식 상태 관리 라이브러리이고, zustand처럼 store 단위로 읽습니다. | 구조분해하면 값이 굳어 `storeToRefs`가 필요합니다(테스트). 값 하나에 7줄입니다. | 공유 상태가 한두 값이면 모듈 `ref`로 충분 |
| URL 상태 | vue-router 5.6 `query` | React처럼 직접 만든 `history` 코드 | 공식 라우터입니다. React 후보가 빠뜨린 수정 키 클릭과 같은 주소 이동을 라우터가 처리합니다(테스트). | 기본 `RouterLink`가 행 링크 전부에 `aria-current`를 붙여 `custom` 슬롯으로 우회했습니다. 링크 대상을 객체로 계산하면 탐색마다 모든 행을 다시 그립니다(1,000행 티켓 열기 272 ms). 검색어 입력이 React보다 느린 원인 후보입니다(가설). | 라우터가 없는 단일 화면. 수정 키 클릭과 중복 기록은 직접 처리해야 합니다 |
| 폼 | `ref` draft와 공통 `validateDraft` | VeeValidate 4.15 | React 패턴(`useState`와 순수 검증 함수)을 그대로 옮겨 비교하려고 골랐습니다. | 한글 조합 중에 `v-model`이 값을 바꾸지 않아 `:value`와 `@input`으로 직접 처리했습니다(테스트). | 필드가 많고 스키마 검증이나 필드별 상태가 필요할 때 |
| 템플릿 타입 검사 | 빌드 앞에 `vue-tsc` | `vite build`만 | `vite build`만으로는 템플릿 타입 오류가 통과했습니다(종료 코드 0). | `vue-tsc`가 TypeScript 7에 없는 JS API를 써서 패키지에 TypeScript 6을 고정했습니다. 설정이 26줄입니다. | 없음. 빼면 템플릿 타입 오류를 놓칩니다 |

### Angular

| 관심사 | 고른 것 | 쓰지 않은 대안 | 고른 이유 | 이 선택으로 생긴 비용 | 대안이 나을 때 |
|---|---|---|---|---|---|
| 서버 상태 | 읽기는 `httpResource`, 저장은 `HttpClient` | `@tanstack/angular-query` 5.108(Angular 20.1 이상), `HttpClient`와 RxJS, NgRx Signal Store 22.0 | 프레임워크가 직접 제공하고(22.0부터 `@publicApi`) 새 의존성이 없습니다. | `resource`는 읽기용이고 변경 작업용이 아니라고 문서 주석에 적혀 있어(`@angular/core` 타입 선언) 낙관적 저장과 되돌리기를 직접 썼습니다(서버 상태 29줄). 객체를 제자리에서 고치면 화면이 바뀌지 않는 함정이 있습니다(테스트). | React의 `onMutate` 패턴을 그대로 쓰고 싶으면 TanStack Angular Query(코드·번들 미측정). RxJS로 직접 다루면 구독마다 요청이 나가는 함정이 있습니다(테스트) |
| 공유 UI 상태 | 서비스에 둔 `signal` | NgRx Signal Store 22.0, NgRx Store 22.0 | 의존성 없이 DI 서비스 하나로 zustand와 같은 6줄이었습니다. | 상태를 바꾸는 규칙이나 기록을 강제하는 구조는 없습니다. | 상태가 커지고 여러 사람이 같은 갱신 규칙을 지켜야 할 때 |
| URL 상태 | Router `queryParamMap`과 `toSignal` | 직접 만든 코드 | 공식 라우터이고 세 후보 중 가장 짧은 20줄이었습니다. 수정 키 클릭과 같은 주소 이동을 처리합니다(테스트). | 행마다 `RouterLink`가 주소를 다시 만듭니다. 검색어 입력이 React보다 느린 원인 후보입니다(가설). | Vue와 같음 |
| 폼 | Signal Forms(`form`, `validate`, 22.0부터 `@publicApi`) | Reactive Forms | signal로 만든 컴포넌트와 같은 모델로 쓰려고 골랐습니다. | 내장 `required()`는 `''`만 빈 값으로 보고, `maxLength()`는 입력 자체를 막고, `touched()`로 오류를 보이면 칸만 벗어나도 오류가 떴습니다. 공통 `validateDraft`를 `validate()`로 연결해 맞췄습니다. 처리 폼은 115줄(React 76줄)이며 인라인 템플릿과 습관 변형 분기가 함께 들어 있습니다. | 이미 Reactive Forms를 쓰는 코드베이스. 다만 `Validators.required`도 길이 0만 빈 값으로 봐서(`@angular/forms` 소스) 공백 답변 문제는 같습니다 |
| 상세 초기화 | 한 항목 목록을 `@for … track ticket.id`로 | `@if`로 그리고 티켓이 바뀔 때 직접 초기화 | Angular에는 `key`가 없어, 티켓마다 컴포넌트를 새로 만들려고 골랐습니다. | 의도가 코드에 드러나지 않아 주석이 필요합니다. 그냥 `@if`로 쓰면 앞 티켓의 저장 결과가 새 폼에 들어갑니다(테스트). | 상세 컴포넌트가 무겁고 다시 만드는 비용을 피해야 할 때(미측정) |

### 라이브러리를 바꾸면 달라지는 것

이 실험의 결과 중 프레임워크보다 고른 라이브러리에 달린 것입니다.

| 결과 | 달린 라이브러리 | 다른 조합이면 |
|---|---|---|
| Vue는 서버 상태 코드를 React에서 거의 그대로 옮겼습니다(25줄). | TanStack Query(React와 같은 `useQuery`·`useMutation` API) | Pinia Colada나 직접 만든 composable이면 캐시 key와 되돌리기 코드를 그 API에 맞춰 다시 씁니다. |
| Angular는 낙관적 저장과 되돌리기를 직접 썼습니다(29줄). | `httpResource`(읽기용) | TanStack Angular Query를 쓰면 React의 `onMutate`·`onError` 구조로 쓸 수 있고, 의존성이 하나 늘어납니다. |
| JS 번들 Vue 53.3 kB, Angular 101.2 kB | Vue에는 vue-router·Pinia·TanStack Query, Angular에는 Router·Forms·HTTP | 라이브러리를 바꾼 번들은 재지 않았습니다. |
| Angular에서 공백 답변이 통과하고 500자를 넘겨 입력할 수 없었습니다. | Signal Forms 내장 `required()`·`maxLength()` | Reactive Forms의 `Validators.required`도 길이 0만 빈 값으로 봅니다(`@angular/forms` 소스). 이 실험은 공통 검증 함수를 `validate()`로 연결해 맞췄습니다. |

## 무엇을 고르나

[결론](#결론)의 선택에 더해, 상황별로 무엇을 고르거나 확인할지 정리했습니다.

| 상황 | 선택 | 이 실험의 근거 |
|---|---|---|
| React 컴포넌트(순수 검증 함수, `key` 초기화)를 가장 적게 바꿔 옮기고 싶을 때 | **Vue** | 설정을 뺀 코드 289줄(React 295줄), `:key`로 같은 초기화 |
| 서버 상태 코드를 React와 같은 구조로 두고 싶을 때 | 프레임워크와 따로 정함. Vue는 TanStack Vue Query(이 실험), Angular는 TanStack Angular Query(미측정) | Vue는 key factory와 `onMutate` 되돌리기를 그대로 옮겨 25줄. Angular `httpResource`는 읽기용이라 저장을 직접 씀 |
| 템플릿 타입 오류와 잘못된 바인딩을 빌드에서 막고 싶을 때 | **Angular**, Vue라면 빌드에 `vue-tsc`를 반드시 넣기 | `ngc`가 TS2551로 실패, `vite build`만으로는 Vue 템플릿 타입 오류가 통과 |
| 표가 길 때 | 프레임워크를 바꾸기 전에 **한 번에 그리는 행 수 줄이기**(페이지 나누기, 가상화) | 페이지 크기 20에서는 모든 후보·상호작용이 64 ms 이하. 1,000행에서 렌더 범위만 줄이면(React `memo`, Vue 원시값 computed) React 밀도 전환 256 → 224 ms, Vue 티켓 열기 272 → 200 ms로 줄지만 후보마다 가장 느린 상호작용이 200 ms 이상 남음. 가상화는 미측정 |
| 페이지를 나눈 보통 목록 | 런타임은 기준이 되지 않음 | 페이지 크기 20에서 모든 후보·상호작용이 64 ms 이하 |
| React만 써 온 팀이 Vue로 갈 때 | 리뷰 체크리스트에 **반응성 규칙과 입력 처리** 추가 | store는 `storeToRefs`, computed는 같은 값이면 같은 원시값, 한글 입력은 `:value` + `@input` |
| React만 써 온 팀이 Angular로 갈 때 | 리뷰 체크리스트에 **불변 갱신과 컴포넌트 수명** 추가 | signal은 새 객체로, `@for`는 id로 추적, 엔터티가 바뀌면 컴포넌트를 새로 만들기, `HttpClient`는 한 번만 구독 |

## 해석 한계와 미측정

- 번들러가 다릅니다. React는 루트 Vite 빌드(다른 실험과 청크를 나눔), Vue는 자체 Vite 빌드, Angular는 `@angular/build`입니다. 번들 크기는 같은 zlib gzip으로 다시 쟀지만 압축 전 코드 분할과 최소화 방식은 같지 않습니다.
- URL 상태는 React만 직접 만든 코드(`history`, `useSyncExternalStore`)이고 Vue·Angular는 공식 라우터입니다. 티켓 열기·검색어 입력의 차이에는 라우터 비용이 섞여 있습니다.
- 습관 변형은 한 사람이 React 습관을 상상해 옮긴 코드입니다. 실제 팀에서 그 실수가 얼마나 자주 나오는지는 모릅니다.
- 측정용 미리보기 서버는 React 파일만 gzip으로 보냅니다. Vue·Angular는 서버 플러그인이 압축 없이 보냅니다. 로컬 루프백이라 상호작용 측정에는 영향이 없다고 보지만, 첫 행 표시 시간은 비교하지 않았습니다.
- Event Timing `duration`에는 스타일·레이아웃·페인트가 들어 있어 프레임워크의 JS 비용만 떼어 볼 수 없습니다. 원인 설명에 '가설'로 적은 부분은 성능 트레이스로 확인하지 않았습니다.
- idiomatic 후보도 이 저장소에서 한 번 구현한 코드이며 각 프레임워크 전문가의 검토를 받지 않았습니다.
- "쓰지 않은 대안"과 다른 라이브러리 조합은 만들지도 재지도 않았습니다(미측정).
- [기준별 비교](#기준별-비교) 표에서 근거 칸이 비어 있거나 '가설'·'미측정'으로 적은 부분은 이 실험으로 확인하지 않았습니다.
- 다시 그리는 행이 똑같이 2개인 React · memo와 Vue의 저장 후 목록 변경이 두 배 가까이 차이 나는 원인은 확인하지 않았습니다.
- 생태계·채용·장기 유지보수는 재지 않았습니다(미측정).
- 구현 시간은 AI가 구현해 후보별로 재지 않았습니다(미측정). 줄 수는 이식 비용의 대리 지표일 뿐입니다.
- 한 대의 Mac, 헤드리스 Chrome, CPU 4배 감속, 로컬 모의 API입니다. 실기기·실서버·현장 INP(상호작용부터 다음 화면이 그려질 때까지의 지연)는 미측정입니다.
- SSR, 컴포넌트 단위 테스트 도구, 디자인 시스템, 가상화는 범위 밖입니다.

## 재실행

[실험 지침](README.md#재실행과-원본)에서 명령과 출력 위치를 확인할 수 있습니다. [Chrome 회차별 원본](evidence/framework-tickets-benchmark.json)
