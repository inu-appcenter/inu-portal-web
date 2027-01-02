# inu-portal-web

인천대학교 INU 포털 웹 (Vite + React 18 + TypeScript). 네이티브 앱(intip-mobile-app, Expo)의 WebView 안에서도 구동되며, 네이티브↔웹 메시지 계약(intip-bridge)으로 통신한다. 그 브릿지는 **git 서브모듈**(`packages/intip-bridge`)로 소스째 컴파일한다(아래 참고).

## Commands

- `npm run dev` — Vite dev server
- `npm run build` — `tsc && vite build`
- `npm run lint` — ESLint (max-warnings 0)
- `npm run verify:navigation` — 멀티 웹뷰 `location.state` 전달 및 `useCourseOfferings` 누락 정적 검사

## 공유 브릿지 — git 서브모듈 (npm 패키지 아님)

네이티브↔웹 메시지 계약(`inu-appcenter/intip-bridge`)은 **git 서브모듈** `packages/intip-bridge`로 두고 **소스를 직접 컴파일**한다(`src/utils/bridgeChannel.ts`의 상대경로 import). 더 이상 GitHub Packages에서 설치하지 않는다. `intip-mobile-app`도 동일하게 사용한다.

- **클론**: `git clone --recurse-submodules …`, 또는 일반 클론 후 `git submodule update --init`. CI/Cloudflare도 서브모듈 init 필요(비공개 레포라 git 인증 필요).
- `zod`는 브릿지 소스를 앱에서 컴파일하므로 **직접 의존성**이다(`messages.ts`가 사용).
- vite·tsc는 상대경로 import를 그대로 해석하고, tsc는 import를 따라가며 그 소스만 타입체크한다(서브모듈의 자체 테스트/설정 파일은 `include: ["src"]` 밖이라 컴파일 대상 아님).
- **계약 변경**: 브릿지 레포에서 수정·커밋·push → 각 앱에서 핀 갱신 `git submodule update --remote packages/intip-bridge && git add packages/intip-bridge`. npm publish·버전범프·`npm update` 없음(핀은 semver가 아니라 git SHA).
- 브릿지 소스는 이 웹의 strict tsconfig(`noUnusedLocals` 등)에서도 컴파일돼야 한다.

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
## UI 컴포넌트·토큰·시각 검증 불변 원칙

1. **실제 토큰·공통 컴포넌트 우선 사용**
   - 새 UI 구현 전 `src/styles/variables.css`의 실제 토큰(`--interactive-primary`, `--bg-brand`, `--border-brand`, `--text-brand`, `--border-default`, `--bg-subtle` 등)과 공통 컴포넌트(`BottomSheet`, `CapsuleButton`, `Box`, `Modal`, `Switch`, `Skeleton`)를 먼저 확인하고 재사용한다. 존재하지 않는 CSS 변수(`var(--primary)` 등)나 커스텀 시트/버튼을 임의로 만들지 않는다.

2. **`Box`·`BottomSheet` 레이아웃 계약 준수**
   - `Box`는 `align-items: flex-start`이므로 내부 직계 자식 행·배너에 반드시 `width: 100%; box-sizing: border-box;`를 주고, 배경색이 있는 자식을 포함할 때는 `Box`에 `overflow: hidden`을 지정한다.
   - `BottomSheet`가 이미 좌우 `20px` 패딩과 하단 `calc(16px + SAFE_AREA.BOTTOM)`을 처리하므로 내부 컨텐츠에 중복 패딩을 넣지 않는다.

3. **`Modal` 버튼 반응형 가로·세로 전환 규격**
   - 기본 가로 50:50(`Secondary` 왼쪽 / `Primary` 오른쪽) + 공간 부족 시 세로 자동 전환(`Primary` 위 / `Secondary` 아래)을 위해 `flex-wrap: wrap-reverse`, `flex: 1 0 calc(50% - 6px)`, `min-width: max-content`(`min-width: 0` 금지), `white-space: nowrap`, 표준 좌우 패딩(`20px`)을 유지한다.

4. **브라우저 검증 시 스크린샷 직접 확인**
   - 브라우저 서브에이전트로 UI를 확인한 뒤에는 텍스트 보고만 믿지 말고 `BROWSER_HOST_FACTS`의 `latest_screenshot`을 `read_file`로 직접 열어 시각적으로 검수한 뒤 보고한다.

## 태블릿·PC 반응형 레이아웃 불변 원칙

1. **단일 브레이크포인트·폭 토큰 사용 (`src/styles/responsive.ts`)**
   - 반응형 분기(`TABLET_MEDIA`, `TABLET_ONLY_MEDIA`, `WIDE_DESKTOP_MEDIA`), 사이드바/레일 폭(`TABLET_RAIL_WIDTH`, `DESKTOP_SIDEBAR_WIDTH`), 공통 여백(`MAIN_PAGE_GUTTER`), 컨테이너 최대 폭(`MAIN_*_MAX_WIDTH`)은 반드시 `src/styles/responsive.ts`에서 가져온다. 개별 페이지에 임의의 `760px`, `clamp(20px, 3vw, 32px)` 리터럴을 중복 선언하지 않는다.

2. **모바일 DOM/시각 순서 보존**
   - PC 2단 레이아웃을 위해 JSX를 좌·우 컬럼으로 묶을 때 모바일(`390px`)·태블릿(`834px`)에서 검색창이나 핵심 CTA의 노출 순서가 뒤로 밀리지 않아야 한다. 순서가 달라져야 하면 `<1024px`에서 `display: contents` + `order` 등으로 기존 모바일 순서를 유지한다.

3. **`display: none` 기반 무거운 컴포넌트 중복 마운트 금지**
   - 타이머(`useNow`), 쿼리, 스와이퍼가 들어 있는 보조 패널을 모바일/태블릿에서 `display: none`으로 숨긴 채 여러 슬라이드에 중복 마운트하지 않는다. `matchMedia` 조건부 렌더링 또는 `Swiper` 바깥 단일 마운트로 처리한다.

4. **CSS `!important` 및 자식 내부 클래스 셀렉터 결합 금지**
   - 인라인 `style`로 CSS 변수를 넣고 미디어쿼리에서 `!important`로 덮어쓰지 말고 styled-components prop으로 관리한다.
   - 상위 레이아웃에서 자식 컴포넌트의 내부 클래스명(`.logo` 등)을 직접 제어하지 말고 명시적 prop(`hideLogoOnDesktop` 등)을 전달한다.

5. **태블릿 전용 플로팅/오버레이 상태 자동 초기화**
   - 태블릿(`768~1023px`)에서만 열리는 플로팅 메뉴·오버레이 상태(`isExpanded` 등)는 `matchMedia(WIDE_DESKTOP_MEDIA)` 전환 시 자동으로 초기화해 PC→태블릿 리사이즈 시 갑자기 펼쳐지는 현상을 막는다.

6. **3개 뷰포트 실화면 검수**
   - 반응형 레이아웃을 변경한 뒤에는 모바일(`390×844`), 태블릿(`834×1194`), PC(`1280×800`) 3개 뷰포트에서 가로 스크롤(`0px`), 헤더·사이드바 겹침, 텍스트 말줄임을 확인하고 스크린샷을 `read_file`로 직접 검수한다.
