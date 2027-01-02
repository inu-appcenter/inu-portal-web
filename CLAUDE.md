# inu-portal-web

인천대학교 INU 포털 웹 (Vite + React 18 + TypeScript). 네이티브 앱(intip-mobile-app, Expo)의 WebView 안에서도 구동되며, 네이티브↔웹 메시지 계약(intip-bridge)으로 통신한다. 그 브릿지는 **git 서브모듈**(`packages/intip-bridge`)로 소스째 컴파일한다(아래 참고).

## Commands

- `npm run dev` — Vite dev server
- `npm run build` — `tsc && vite build`
- `npm run lint` — ESLint (max-warnings 0)
- `npm run verify:navigation` — 멀티 웹뷰 `location.state` 전달 및 `useCourseOfferings` 누락 정적 검사
- `npm run verify:mixpanel` — Mixpanel 매니페스트·라우트 매핑·한국어 이벤트/속성 키·중복 `trackPageView`·PII·순환참조 정적 검사

## 공유 브릿지 — git 서브모듈 (npm 패키지 아님)

네이티브↔웹 메시지 계약(`inu-appcenter/intip-bridge`)은 **git 서브모듈** `packages/intip-bridge`로 두고 **소스를 직접 컴파일**한다(`src/utils/bridgeChannel.ts`의 상대경로 import). 더 이상 GitHub Packages에서 설치하지 않는다. `intip-mobile-app`도 동일하게 사용한다.

- **클론**: `git clone --recurse-submodules …`, 또는 일반 클론 후 `git submodule update --init`. CI/Cloudflare도 서브모듈 init 필요(비공개 레포라 git 인증 필요).
- `zod`는 브릿지 소스를 앱에서 컴파일하므로 **직접 의존성**이다(`messages.ts`가 사용).
- vite·tsc는 상대경로 import를 그대로 해석하고, tsc는 import를 따라가며 그 소스만 타입체크한다(서브모듈의 자체 테스트/설정 파일은 `include: ["src"]` 밖이라 컴파일 대상 아님).
- **계약 변경**: 브릿지 레포에서 수정·커밋·push → 각 앱에서 핀 갱신 `git submodule update --remote packages/intip-bridge && git add packages/intip-bridge`. npm publish·버전범프·`npm update` 없음(핀은 semver가 아니라 git SHA).
- 브릿지 소스는 이 웹의 strict tsconfig(`noUnusedLocals` 등)에서도 컴파일돼야 한다.

## 디자인 토큰 (Figma 기준)

- **기준은 Figma 파일(`635X030vnouskAJO8gMsee`)의 로컬 변수·텍스트 스타일·효과 스타일**이다. Tokens Studio는 더 이상 쓰지 않는다. 디자이너는 Figma만 고치고, "동기화"를 요청받으면 Figma MCP(`use_figma`, 읽기 전용)로 읽어 `tokens/`를 갱신한 뒤 `npm run build:tokens`.
- `tokens/`는 Tokens Studio "Export to folder" 형식을 그대로 유지한다(빌드 스크립트가 이 형식을 읽음). Figma → 파일 대응:
  - 변수 컬렉션 `Primitive Token`·`Alias Token`(모드 Light)·`Sizing` → 같은 이름 폴더의 `Value.json`/`Light.json`. 변수 이름 `/` = JSON 중첩, alias는 `{group.step}`, 색은 소문자 hex(알파 있으면 8자리), 기존 `$extensions`(`com.figma.scopes`)는 Figma 변수의 scopes로 맞춘다.
  - `Timetable Theme` 컬렉션의 모드(default·pastelWarm·pastelCool·monotone) → `Timetable Theme/<모드>.json`.
  - 텍스트 스타일(`title/1` 등) → `Primitive Token/Value.json`의 typography 토큰과 그 재료(fontSize·lineHeights·letterSpacing·fontWeights). 효과 스타일(`elevation/1`·`Bottom_Sheet`·`Bubble`) → 같은 파일의 boxShadow 토큰.
  - Figma에서 지워진 변수는 `tokens/`에서도 지운다. 동기화 후 Figma 값과 `tokens/`가 1:1로 같은지 대조해 보고한다.
- `scripts/build-tokens.mjs`가 `src/styles/variables.css`(CSS 변수)와 `src/styles/tokens.ts`(JS에서 실제 값이 필요할 때: 시간표 팔레트 등)를 생성한다. 둘 다 직접 수정 금지.
- 텍스트·효과 스타일은 `src/styles/typography.ts`·`effects.ts`의 css 조각으로 쓴다(`--title-2-font-size`, `--bottom-sheet-shadow` 등). 토큰에 없는 스타일(Floating_Button·Dim, 배경 흐림이 있어 boxShadow 하나로 표현 불가)은 거기 값을 직접 두었다.
- 시간표 테마 세트(`Timetable Theme/*`)는 같은 토큰명을 재정의하므로 `[data-tt-theme="..."]` 스코프 + `timetableThemes`로 분리 출력. 새 테마 세트를 추가하면 스크립트의 `TIMETABLE_THEME_KEYS`에 매핑 필요.
- 색은 역할에 맞는 시맨틱 토큰을 쓴다: 글자 `--text-*`, 배경 `--bg-*`, 테두리 `--border-*`, 버튼 `--interactive-*`. 시맨틱이 없을 때만 원시값(`--gray-600` 등). 토큰은 항상 로드되므로 `var(--x, #fallback)` 폴백은 쓰지 않는다.
  - 파란 채움(버튼·선택 상태·체크박스·배지·진행바)은 전부 `--interactive-primary`(피그마 기준값). `:hover`→`-hover`, `:active`→`-pressed`, `:disabled`→`-disabled`. `-pressed`를 선택 상태 기본색으로 쓰지 않는다. 채움 + 테두리 조합은 `--interactive-primary` + `--border-brand`.

## 제약

- 이 프로젝트는 React 18 고정. react-native / react-native-webview가 의존성 트리에 나타나면 안 된다.

## 프론트엔드 서브페이지(SubLayout) 3대 레이아웃/스타일 불변 원칙

1. **상단 헤더 여백 이중 적용 금지 (`padding-top: 0` 필수)**
   - `SubLayout`의 `ContentArea`에서 이미 `--header-height + 12px` 만큼의 `padding-top`을 자동으로 적용하고 있습니다.
   - 개별 서브페이지의 최상단 래퍼(`PageWrapper` 등)에서 `calc(var(--header-height) + ...)`나 임의의 상단 마진/패딩을 추가하면 상단 여백이 2배로 벌어져 콘텐츠가 비정상적으로 밑에서 시작합니다. 서브페이지 최상단 패딩은 반드시 `padding: 0 ...`으로 시작하세요 (`src/pages/mobile/timetable/MobileSyllabusPage.tsx` 참고).

2. **페이지 배경색 개별 하드코딩 금지 및 전역 레이아웃 위임**
   - 페이지 배경색은 `RootLayout` 및 `SubLayout`(`LayoutContainer`)에서 전역 테마 토큰(`var(--bg-muted)`, `var(--bg-base)` 등)으로 일괄 관리합니다.
   - 개별 페이지의 최상단 컨테이너에 `background: var(--bg-base)` 등을 이중으로 덧칠하지 마세요. 특정 페이지에만 전용 배경색이 필요하다면 `useHeader({ pageBgColor })`를 통해 선언하세요.

3. **하단 고정 CTA(Bottom Floating Button) 규격: `z-index: 100` 및 페이드 제외 필수**
   - 전역 레이아웃(`RootLayout`)에 스크롤 엣지 페이드 효과(`BottomScrollEdgeFade`, `z-index: 45`)가 동작하고 있습니다.
   - 하단 고정 CTA 컨테이너(`BottomActionWrapper`, `FixedBottomCTA` 등)는 반드시 **`z-index: 100`** 이상을 주어야 하단 그라디언트에 덮이지 않습니다.
   - 또한 `src/components/common/BottomScrollEdgeFade.tsx`의 `isBottomEdgeFadeExcluded` 함수에 해당 페이지 경로를 제외 항목으로 등록하여 불필요한 하단 페이드 오버레이가 생기지 않도록 하세요.

## 멀티 웹뷰 라우팅 & 개설강좌 조회 불변 원칙

1. **비-메인탭 이동 시 `location.state`로 필수 데이터 전달 금지**
   - 앱(멀티 웹뷰) 환경에서는 `src/router.tsx`가 메인 탭이 아닌 경로 이동을 가로채 `appBridge.navigateTo(fullPath)`로 새 네이티브 웹뷰를 엽니다. 브릿지에는 URL만 전달되므로 `location.state`는 항상 유실됩니다.
   - `isTabNavigation: true` 외의 데이터(교수명, 과목명, 학기, ID 등)는 반드시 URL 쿼리 파라미터(`buildCourseReviewListUrl`, `buildCourseReviewWriteUrl`, `buildSyllabusPath` 등)로 전달하고, 목적지 페이지에서 `useSearchParams()`로 읽으세요.
   - 라우팅 코드를 수정한 뒤에는 반드시 `npm run verify:navigation`을 실행해 위반이 없는지 확인하세요.

2. **`useCourseOfferings` 호출 시 `year`·`term` 필수 전달 및 단건 조회 시 `keyword` 필터 사용**
   - `useCourseOfferings`는 `year`와 `term` 중 하나라도 `undefined`이면 쿼리가 비활성화되어 빈 배열(`[]`)만 반환합니다.
   - 페이지당 50건 페이징 API이므로 특정 강의의 개설강좌(교수명, ID 등)를 찾을 때는 반드시 `{ keyword: courseTitle }` 필터를 함께 전달하세요.

## Mixpanel 계측 불변 원칙

1. **한국어 이벤트명·속성 키·속성값 통일**: 새 페이지·컴포넌트·기능 추가 또는 인터랙션 수정 시 `[도메인] 대상 행동` 형식의 한국어 이벤트명과 한국어 속성 키·속성값으로 계측한다(동적 값은 속성으로 분리).
2. **전역 `페이지 조회` 단일화**: `src/router.tsx`에 라우트를 추가하면 `src/utils/mixpanelPageMap.ts`에 한국어 화면명·도메인을 반드시 등록하고, `RootLayout.tsx` 외 파일에서 `trackPageView()`를 중복 호출하지 않는다.
3. **App Bridge 오류 디버깅 수집**: 포털·이러닝·도서관·신입생·온보딩·기숙사·스마트 감시·나우바·에이전트·네이티브 유틸 오류 분기에는 `buildBridgeDebugProps` + `classifyBridgeFailureStage`로 실패 단계·오류 코드·마스킹 메시지·소요 시간을 수집한다.
4. **PII 금지 & TDZ 방지**: 학번 원문·비밀번호·수험번호 원문·주민번호·실명·본문·토큰은 전송하지 않는다(`sanitizeErrorMessage` 사용). `src/utils/mixpanel.ts`는 leaf 모듈로 유지한다.
5. **제외 대상**: 관리자 페이지(`/admin*`, `Admin/*`, `components/admin/*`, `components/mobile/admin/*`) 및 제거 예정 페이지(`AgentPage.tsx`, `/agent`, `/assistant`)는 수집하지 않는다.
6. **검증 필수**: 페이지·컴포넌트·브릿지 파일 변경 후 `docs/mixpanel-manifest.json`을 갱신하고 `npm run verify:mixpanel` 통과를 확인한다.
