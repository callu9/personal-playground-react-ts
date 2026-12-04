# 07. React 습관을 Vue·Angular로 옮기기

[실험 목차](../README.md) · [실험 지침](README.md) · [Playground](http://127.0.0.1:5173/experiments/framework-tickets/#playground) · [측정 원본](evidence/)

[비교 조건](#무엇을-비교했나) · [장점과 주의점](#장점과-주의점) · [이식 비용](#이식-비용) · [런타임](#런타임) · [해석 한계](#해석-한계와-미측정)

업무에서 쓰던 React 패턴으로 만든 티켓 처리 화면을 Vue와 Angular 관용구로 다시 만들고, React 습관을 그대로 옮긴 변형 여섯 개와 비교했습니다.

**옮기는 비용은 Vue가 가장 작았고, 페이지를 나눈 화면에서는 세 후보 모두 입력 반응이 64 ms 이하였습니다. 대신 두 프레임워크 모두 React 습관이 오류 없이 화면만 틀리게 만드는 지점이 있었습니다.**

- **이식 비용.** Vue는 같은 TanStack Query API 덕분에 서버 상태 코드를 거의 그대로 옮겼고, 설정을 뺀 코드가 React 295줄 대비 289줄, JS가 gzip 53.3 kB(React 84.0 kB)였습니다. Angular는 381줄과 101.2 kB였고, 저장 되돌리기와 티켓별 폼 초기화를 직접 설계해야 했습니다.
- **런타임.** CPU 4배 감속에서 페이지 크기 20이면 세 후보 모두 모든 상호작용의 입력 반응이 64 ms 이하였습니다. 행 1,000개를 한 번에 그리면 후보마다 가장 느린 곳이 달랐습니다. React는 밀도 전환 256 ms, Vue 기준 후보는 티켓 열기 272 ms, Angular는 티켓 열기 216 ms였습니다. React와 Vue는 이때 1,000행을 모두 다시 그렸지만, 다시 그리는 행을 2개 이하로 줄인 빌드도 224 ms(React · memo)와 200 ms(Vue · href 문자열)로 32 ms와 72 ms만 줄었습니다.
- **조용히 틀어지는 습관.** Vue는 store 구조분해, 탐색마다 새 객체를 만드는 computed, 한글 조합 중 `v-model`에서 틀어졌습니다. Angular는 signal 제자리 수정, `HttpClient` 이중 구독, `$index` 추적, `linkedSignal` source, `@if` 재사용에서 틀어졌습니다. `v-model`을 뺀 일곱 가지는 [Playwright](../../../tests/framework-tickets.spec.ts)가 틀어지는 코드와 고친 코드를 나란히 열어 재현합니다. `v-model`은 고치기 전에 검색어 테스트가 실패하는 것을 한 번 확인했고, 지금 테스트는 고친 상태만 확인합니다.

[장점과 주의점](#장점과-주의점) · [무엇을 고르나](#무엇을-고르나)

## 무엇을 비교했나

같은 티켓 처리 화면(목록·필터·정렬·페이지를 URL에 둠, 상세 처리 폼, 낙관적 저장과 되돌리기, 헤더의 행 밀도 전환)을 세 번 만들었습니다. React 후보는 업무에서 쓰던 패턴(TanStack Query key factory와 `onMutate` 되돌리기, zustand selector, `useState` draft와 순수 검증 함수, `key={id}` 초기화, `memo` 없음, `history`로 읽는 URL 상태)을 그대로 따랐고, Vue와 Angular 후보는 각 프레임워크의 관용구로 만들었습니다. React 습관을 그대로 옮긴 코드는 습관 변형으로 따로 두었습니다. 데이터·검증 함수·스타일시트·모의 API는 세 후보가 같습니다. [실험 지침](README.md#비교-설계)

## 장점과 주의점

**확인 방법**의 테스트 이름은 [Playwright 검증](../../../tests/framework-tickets.spec.ts)의 테스트입니다. 그중 일곱 개(`store-destructure`, Vue 기준 후보의 링크 객체, `mutate-signal`, `double-subscribe`, `track-index`, `reuse-detail`, `linked-source`)는 틀어지는 코드와 고친 코드를 나란히 엽니다. 두 개(`the compiler rejects…`, `passing a destructured prop…`)는 틀린 코드가 컴파일에서 거부되는지 보고, 나머지는 고친 상태나 후보별 동작을 확인합니다. 테스트 밖에서 확인한 것(런타임 측정, 구현 중 수동 확인, 라이브러리 소스)은 칸마다 따로 적었습니다.

### 그대로 옮겨지거나 더 나아진 것

| React에서 하던 일 | Vue | Angular | 확인 방법 |
|---|---|---|---|
| 서버 캐시와 낙관적 저장 | `@tanstack/vue-query`가 같은 `useQuery`·`useMutation` API여서 key factory와 `onMutate`·`onError` 되돌리기를 거의 그대로 옮겼습니다. | `httpResource`에는 mutation과 되돌리기 API가 없어 직접 썼습니다. 저장 중 목록이 먼저 바뀌고 실패하면 되돌아가는 동작은 같습니다. | `validates the reply, shows a save at once and rolls back a failed one` |
| 공유 UI 상태를 selector로 좁혀 읽기, 자식은 `memo`로 고정 | store에서 읽은 값만 추적해 selector가 필요 없고, props가 같은 자식 컴포넌트는 `memo` 없이 건너뜁니다. 밀도 전환에서 다시 그린 행이 0개였습니다(React는 `memo` 없이 보이는 행 전부). | 읽은 signal만 추적하고, `OnPush`가 기본이라 input이 같은 자식을 건너뜁니다. 밀도 전환에서 다시 그린 행이 0개였습니다. | [런타임](#런타임) 측정의 `rowRenders` |
| 템플릿 타입 오류 잡기 | `vite build`만으로는 템플릿 타입 오류가 통과했습니다(종료 코드 0). `vue-tsc`가 TS2362로 잡아서 빌드 스크립트 앞에 넣었습니다. | `ngc`가 모델에 없는 필드 바인딩을 TS2551로 막습니다. `strictTemplates`가 기본입니다. | Angular: `the compiler rejects a template binding…` · Vue: 구현 중 수동 확인 |
| 잘못된 반응성 사용을 빌드에서 막기 | 구조분해한 prop을 `watch()`에 바로 넘기면 SFC 컴파일러가 거부합니다. | — | `passing a destructured prop straight to watch()…` |
| URL 상태 | vue-router의 `query`로 읽고, 새로고침·뒤로 가기가 React 후보와 같게 동작합니다. 수정 키 클릭(새 탭)과 같은 주소로의 이동은 라우터가 알아서 처리합니다. | Router `queryParamMap`과 `queryParamsHandling: 'merge'`로 같은 동작이고, 수정 키 클릭과 같은 주소 이동도 라우터가 처리합니다. 새로고침 뒤 `<select [value]>`도 맞게 선택됐습니다(렌더 순서에 기대는지는 확인하지 않음). CPU 4배 감속에서 검색어를 빠르게 입력해도 글자가 빠지지 않았습니다. | `keeps page, filters and keyword in the URL…` · `leaves a modified click…` · `keeps every key of a keyword typed quickly…` |

### 조용히 틀어지는 것

모두 컴파일 오류나 콘솔 오류 없이 화면만 다르게 동작했습니다.

| 옮긴 React 습관 | 무엇이 틀어지나 | 고친 방법 | 확인 방법 |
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
| 직접 만든 링크(`preventDefault` 후 `history.pushState`) | Ctrl·Cmd·Shift 클릭까지 가로채 새 탭으로 열 수 없었습니다. vue-router와 Angular `RouterLink`는 이런 클릭을 브라우저에 넘깁니다. | 수정 키나 왼쪽이 아닌 버튼이면 브라우저에 맡김 | `leaves a modified click…` · 고치기 전 실패를 확인 |
| 같은 주소로 `pushState` | 열린 티켓을 다시 누르면 기록이 하나 더 쌓여 뒤로 가기를 두 번 눌러야 닫혔습니다. 두 라우터는 같은 주소로의 이동을 무시합니다. | 다음 주소가 지금 주소와 같으면 건너뜀 | 같은 테스트의 뒤로 가기 확인 |
| TanStack Query의 낙관적 갱신 | 구독자 알림이 기본으로 `setTimeout(0)`에 묶여(`@tanstack/query-core` `notifyManager`), 낙관적 변경이 클릭 직후의 페인트 뒤에 그려질 수 있습니다. 입력 반응 값은 낮게 나오지만 목록은 늦게 바뀝니다. Vue Query도 같은 코어를 씁니다. | 고치지 않음. 측정에 '저장 후 목록 변경'을 따로 둠 | [런타임](#런타임) |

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
- Angular는 목록과 폼에서 길어졌습니다. 템플릿 안의 `@for`·`@if` 블록, 컴포넌트 데코레이터, 직접 쓴 저장 되돌리기, 티켓별로 상세를 새로 만드는 코드가 더해졌습니다.
- 번들 크기는 같은 zlib gzip으로 잰 값입니다. React는 루트 빌드에서 다른 실험과 나눈 청크까지 이 진입점이 받는 파일을 모두 더했습니다.
- 구현 시간은 재지 않았습니다(미측정).

## 런타임

macOS(Darwin 27.2.0) arm64 · Apple M2 · 8코어 · 24 GiB · Node v24.18.0 · Chrome 158.0.8127.108(헤드리스, `channel: 'chrome'`) · 1280×900 · React 19.3.1 · Vue 3.5.47 · Angular 22.3.2 · Vite 8.3.8 · `@angular/build` 22.3.0. 행 1,000건, CPU 4배 감속, 조건마다 새 컨텍스트에서 5회 로드했고 회차마다 조건 순서를 돌렸습니다. [측정 원본](evidence/framework-tickets-benchmark.json)

### 페이지 크기 1,000 · 가장 느린 입력 반응, ms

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

### 페이지 크기 20 · 가장 느린 입력 반응, ms

| 후보 | 밀도 전환 | 티켓 열기 | 저장 | 다음 페이지 | 검색어 입력 |
|---|---:|---:|---:|---:|---:|
| React | 56 | 40 | 16 | 24 | 24 |
| React · memo | 56 | 40 | 16 | 24 | 24 |
| Vue | 56 | 48 | 32 | 32 | 40 |
| Vue · href 문자열 | 56 | 40 | 24 | 32 | 40 |
| Angular | 24 | 56 | 24 | 40 | 32 |

모든 후보·상호작용이 64 ms 이하였고 최소–최대는 [측정 원본](evidence/framework-tickets-benchmark.json)과 [Playground 검증 결과](http://127.0.0.1:5173/experiments/framework-tickets/#verification)에 있습니다. 다음 페이지로 넘길 때 DOM 변경은 React 44건, Vue 42건, Angular 281건이었습니다. Angular는 새 행을 문서에 넣은 뒤 텍스트와 속성을 채우는 것으로 보이며(가설) 변경 기록이 많았지만, 시간 차이는 16 ms 이하였습니다.

### 읽는 법

- **다시 그린 행 수의 차이만큼 시간이 줄지는 않았습니다.** 밀도 전환에서 Vue·Angular는 다시 그린 행이 0개였지만 React(1,000행)보다 48~64 ms 빨랐을 뿐이고, 세 후보 모두 192 ms 이상이었습니다. 1,000행 표의 스타일·레이아웃 계산이 공통 비용으로 남는다고 보지만(가설), 구간을 나눠 재지는 않았습니다.
- **티켓 열기는 첫 번째가 가장 느립니다.** 페이지 크기 1,000의 로드 25회 모두에서 첫 열기가 그 로드의 다른 세 번보다 느렸습니다. 상세 패널이 처음 열리며 표가 두 칸 배치로 좁아져 1,000행을 다시 배치하는 비용으로 보지만(가설) 트레이스로 확인하지 않았습니다. 네 번 모두의 중앙값으로 보면 React 64 ms, React · memo 48 ms, Vue 144 ms, Vue · href 문자열 80 ms, Angular 96 ms였습니다.
- **Vue의 검색어 입력(152 ms)이 React(80 ms)보다 느렸습니다.** 행마다 라우터가 링크 주소를 다시 계산하는 비용이라고 추정하지만(가설) 확인하지 않았습니다. Angular `RouterLink`도 행마다 주소를 다시 만듭니다.
- **저장은 두 값을 함께 봐야 합니다.** React의 입력 반응(40 ms, React · memo 32 ms)은 Vue·Angular보다 낮지만, 목록은 67.7 ms(React · memo 48.5 ms)에 바뀌었습니다. TanStack Query가 구독자 알림을 `setTimeout(0)`으로 미루므로 입력 반응 값에는 목록을 다시 그리는 시간이 빠질 수 있습니다. 같은 코어를 쓰는 Vue는 25.2 ms, 클릭 처리 안에서 signal을 바꾸는 Angular는 23.8 ms였습니다. 다시 그리는 행이 똑같이 2개인 React · memo와 Vue가 두 배 가까이 차이 나는 원인은 확인하지 않았습니다.
- 첫 행 표시(목록 응답 지연 150 ms 포함)는 페이지 크기 20에서 React 371 ms, Vue 300 ms, Angular 336 ms였습니다. 측정 서버가 React만 gzip으로 보내는 등 전송 조건이 달라 비교에 쓰지 않습니다.

## 무엇을 고르나

| 상황 | 선택 | 이 실험의 근거 |
|---|---|---|
| React 패턴(TanStack Query, 순수 검증 함수, key 초기화)을 가장 적게 바꿔 옮기고 싶다 | **Vue** | 설정을 뺀 코드 289줄(React 295줄), 서버 상태 코드 같은 줄 수, JS gzip 53.3 kB |
| 템플릿 타입 오류와 잘못된 바인딩을 빌드에서 막고 싶다 | **Angular**, Vue라면 빌드에 `vue-tsc`를 반드시 넣기 | `ngc`가 TS2551로 실패, `vite build`만으로는 Vue 템플릿 타입 오류가 통과 |
| 표가 길다 | 프레임워크를 바꾸기 전에 **한 번에 그리는 행 수 줄이기**(페이지 나누기, 가상화) | 페이지 크기 20에서는 모든 후보·상호작용이 64 ms 이하. 1,000행에서 렌더 범위만 줄이면(React `memo`, Vue 원시값 computed) React 밀도 전환 256 → 224 ms, Vue 티켓 열기 272 → 200 ms로 줄지만 후보마다 가장 느린 상호작용이 200 ms 이상 남음. 가상화는 미측정 |
| 페이지를 나눈 보통 목록 | 런타임은 기준이 되지 않음 | 페이지 크기 20에서 모든 후보·상호작용이 64 ms 이하 |
| React만 써 온 팀이 Vue로 간다 | 리뷰 체크리스트에 **반응성 규칙** 추가 | store는 `storeToRefs`, computed는 같은 값이면 같은 원시값, 한글 입력은 `:value` + `@input` |
| React만 써 온 팀이 Angular로 간다 | 리뷰 체크리스트에 **불변 갱신과 컴포넌트 수명** 추가 | signal은 새 객체로, `@for`는 id로 추적, 엔터티가 바뀌면 컴포넌트를 새로 만들기, `HttpClient`는 한 번만 구독 |

## 해석 한계와 미측정

- 번들러가 다릅니다. React는 루트 Vite 빌드(다른 실험과 청크를 나눔), Vue는 자체 Vite 빌드, Angular는 `@angular/build`입니다. 번들 크기는 같은 zlib gzip으로 다시 쟀지만 압축 전 코드 분할과 최소화 방식은 같지 않습니다.
- URL 상태는 React만 직접 만든 코드(`history`, `useSyncExternalStore`)이고 Vue·Angular는 공식 라우터입니다. 티켓 열기·검색어 입력의 차이에는 라우터 비용이 섞여 있습니다.
- 습관 변형은 한 사람이 React 습관을 상상해 옮긴 코드입니다. 실제 팀에서 그 실수가 얼마나 자주 나오는지는 모릅니다.
- 측정용 미리보기 서버는 React 파일만 gzip으로 보냅니다. Vue·Angular는 서버 플러그인이 압축 없이 보냅니다. 로컬 루프백이라 상호작용 측정에는 영향이 없다고 보지만, 첫 행 표시 시간은 비교하지 않았습니다.
- 입력 반응(`duration`)에는 스타일·레이아웃·페인트가 들어 있어 프레임워크의 JS 비용만 떼어 볼 수 없습니다. 원인 설명에 '가설'로 적은 부분은 성능 트레이스로 확인하지 않았습니다.
- 관용구 후보도 이 저장소에서 한 번 구현한 코드이며 각 프레임워크 전문가의 검토를 받지 않았습니다.
- 구현 시간은 AI가 구현해 후보별로 재지 않았습니다(미측정). 줄 수는 이식 비용의 대리 지표일 뿐입니다.
- 한 대의 Mac, 헤드리스 Chrome, CPU 4배 감속, 로컬 모의 API입니다. 실기기·실서버·현장 INP는 미측정입니다.
- SSR, 컴포넌트 단위 테스트 도구, 디자인 시스템, 가상화는 범위 밖입니다.

## 재실행

[실험 지침](README.md#재실행과-원본)에서 명령과 출력 위치를 확인할 수 있습니다. [Chrome 회차별 원본](evidence/framework-tickets-benchmark.json)
