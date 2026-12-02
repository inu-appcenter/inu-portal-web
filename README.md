<div align="center">

<img src="./public/icon.svg" alt="INTIP" width="120" />

### 인천대학교 학생을 위한 학교생활 도우미, INTIP

시간표 · 학식 · 셔틀버스 · 공지 · 커뮤니티 · 학점계산기를 한 곳에서.<br/>
이 저장소는 그 포털의 **화면 전부를 담당하는 웹(React SPA)** 입니다.

<a href="https://intip.inuappcenter.kr/">
  <img src="https://img.shields.io/badge/웹-intip.inuappcenter.kr-1E6FF1" alt="INTIP 웹" />
</a>
<a href="https://apps.apple.com/us/app/intip-%EC%9D%B8%ED%8C%81-%EC%9D%B8%EC%B2%9C%EB%8C%80-%EA%B3%B5%EC%A7%80%EC%95%8C%EB%A6%AC%EB%AF%B8-%EC%9D%B8%EC%9E%85%EB%9F%B0-%EC%A0%84%ED%99%94%EB%B2%88%ED%98%B8%EB%B6%80/id6740070975?l=ko">
  <img src="https://img.shields.io/badge/App%20Store-다운로드-0D96F6?logo=apple&logoColor=white" alt="App Store" />
</a>
<a href="https://play.google.com/store/apps/details?id=inu.appcenter.intip_android">
  <img src="https://img.shields.io/badge/Google%20Play-다운로드-414141?logo=googleplay&logoColor=white" alt="Google Play" />
</a>

<br/><br/>

![React 18](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Vite 7](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-4-433E38)
![TanStack Query](https://img.shields.io/badge/TanStack%20Query-5-FF4154?logo=reactquery&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?logo=vitest&logoColor=white)
![Cloudflare Pages](https://img.shields.io/badge/Cloudflare%20Pages-F38020?logo=cloudflare&logoColor=white)

<table>
  <tr>
    <td><img src="https://raw.githubusercontent.com/inu-appcenter/intip-mobile-app/main/docs/assets/01-main.jpg" width="230" alt="홈" /></td>
    <td><img src="https://raw.githubusercontent.com/inu-appcenter/intip-mobile-app/main/docs/assets/02-timetable.jpg" width="230" alt="시간표" /></td>
    <td><img src="https://raw.githubusercontent.com/inu-appcenter/intip-mobile-app/main/docs/assets/03-bus.jpg" width="230" alt="인입런(셔틀버스)" /></td>
  </tr>
  <tr>
    <td><img src="https://raw.githubusercontent.com/inu-appcenter/intip-mobile-app/main/docs/assets/04-notice.jpg" width="230" alt="공지 알림" /></td>
    <td><img src="https://raw.githubusercontent.com/inu-appcenter/intip-mobile-app/main/docs/assets/05-campus-map.jpg" width="230" alt="캠퍼스맵" /></td>
    <td><img src="https://raw.githubusercontent.com/inu-appcenter/intip-mobile-app/main/docs/assets/06-chatfire.jpg" width="230" alt="챗불이" /></td>
  </tr>
</table>

</div>

---

### 목차

- [한 줄 요약](#한-줄-요약)
- [이 저장소가 맡는 일](#이-저장소가-맡는-일)
- [브라우저와 앱, 한 벌의 코드](#브라우저와-앱-한-벌의-코드)
- [이런 문제를 이렇게 풀었습니다](#이런-문제를-이렇게-풀었습니다)
- [디자인 토큰](#디자인-토큰--figma가-단일-출처)
- [프로젝트 구조](#프로젝트-구조)
- [시작하기](#시작하기)
- [함께 만들기](#함께-만들기)
- [관련 저장소와 문서](#관련-저장소와-문서)

---

## 한 줄 요약

INTIP은 **하이브리드 앱**입니다. 화면과 비즈니스 로직은 전부 이 저장소의 웹(SPA)에
있고, 네이티브 앱([`intip-mobile-app`](https://github.com/inu-appcenter/intip-mobile-app))은
이 웹을 여러 개의 웹뷰로 띄워 네이티브처럼 보이게 합니다.

같은 코드가 **브라우저에서는 일반 웹사이트로, 앱 안에서는 멀티 웹뷰의 한 화면으로** 동작합니다.

---

## 이 저장소가 맡는 일

INTIP의 프론트엔드는 세 개의 저장소로 나뉘어 있고, 이 저장소는 그중 **포털 UI 전체**입니다.

```mermaid
flowchart LR
    subgraph web["🌐 inu-portal-web (이 저장소)"]
        direction TB
        W1["포털 UI 전체 · 라우팅"]
        W2["서버 상태 (TanStack Query) · 클라이언트 상태 (Zustand)"]
        W3["웹뷰 간 상태 동기화"]
        W4["디자인 토큰 · 링크 미리보기(edge)"]
    end

    subgraph bridge["🔗 intip-bridge (서브모듈)"]
        B1["Zod 스키마 단일 소스<br/>PlatformChannel"]
    end

    shell["📱 intip-mobile-app"]
    server["🗄️ inu-portal-server"]

    web <-->|"타입이 강제되는 메시지"| bridge
    bridge <--> shell
    web -->|REST| server
```

| 영역 | 내용 |
| --- | --- |
| **화면** | 홈 · 시간표(마법사 · 친구 시간표 · 테마) · 학점계산기(학과별 졸업요건) · 학식 · 버스 · 공지 · 커뮤니티 · 캠퍼스맵 · AI 챗봇 |
| **상태** | 서버 상태는 TanStack Query, 클라이언트 상태는 Zustand. 둘 다 웹뷰끼리 동기화 |
| **앱 연동** | 앱 감지, 서브페이지 이동 요청(`navigateTo`), 뒤로가기 응답, 토큰 동기화, 공유 · 다운로드 요청 |
| **링크 미리보기** | Cloudflare Pages Functions로 공유 링크의 OG 태그를 edge에서 치환 |
| **관리자** | 공지 푸시 예약 발송 · 대상 지정 · 실패 회원 재발송, 신고 처리 |

---

## 브라우저와 앱, 한 벌의 코드

```mermaid
flowchart TD
    A["링크 클릭"] --> B{"앱 안인가?<br/>(UA INTIPApp/* + 브릿지 객체)"}
    B -->|"아니오 (브라우저)"| C["SPA 라우팅"]
    B -->|"예"| D{"목적지가 메인 탭인가?"}
    D -->|"예"| C
    D -->|"아니오"| E["브릿지 navigateTo(path, url)"]
    E --> F["앱이 새 웹뷰를 네이티브 스택에 push"]
```

앱 안에서는 서브페이지마다 웹뷰가 하나씩 쌓입니다. 웹뷰마다 JS 런타임이 따로라서,
**상태도 웹뷰 수만큼 따로 존재**하게 됩니다. 아래 문제들은 대부분 여기서 나왔습니다.

---

## 이런 문제를 이렇게 풀었습니다

### 1. 웹뷰가 여러 개면 상태도 여러 벌

#### **문제**
서브페이지에서 로그인하고 돌아오면, 뒤에 있던 화면은 여전히 로그아웃 상태로 보였습니다.
필터를 바꾸고 돌아와도 이전 화면에는 반영되지 않았습니다.

#### **해결**
같은 오리진의 웹뷰끼리 **BroadcastChannel**로 상태를 주고받습니다.

- 서버 상태: TanStack Query `broadcastQueryClient`로 쿼리 캐시 동기화
- 클라이언트 상태: Zustand 미들웨어 `broadcastSync` (`src/stores/middleware/broadcastSync.ts`)
  - 스토어 액션의 `set`은 브로드캐스트를 보내고, 원격 메시지를 반영하는 `api.setState`는 보내지 않습니다. 둘을 나누는 것만으로 재전송 루프가 생기지 않습니다.
  - `partialize`로 직렬화 가능한 필드만 보냅니다.

메시지는 모두 봉투(`src/utils/multiWebViewChannel.ts`)에 담깁니다.

```ts
interface SyncMessageEnvelope {
  senderId: string;   // 보낸 웹뷰 식별자 — 자기가 보낸 메시지는 무시
  updatedAt: number;  // 단조 증가 — 순서가 뒤바뀐 늦은 메시지는 버림
  payload: unknown;
}
```

예전에는 iOS 15.4 미만 WKWebView에 BroadcastChannel이 없어 네이티브 릴레이 경로를
같이 두었습니다. 앱이 Expo SDK 56으로 최소 iOS를 16.4로 올린 뒤, 지원 버전에서
릴레이가 필요한 사례가 재현되지 않아 **경로를 하나로 줄였습니다.**

### 2. 상태를 바꾸고 바로 떠나면 메시지가 사라진다

#### **문제**
필터를 저장하고 곧바로 뒤로 가면, 이전 화면에 필터가 반영되지 않았습니다.
시뮬레이터에서는 되고 실기기에서만 실패했습니다.

#### **원인**
`broadcastSync`는 한 틱의 `set()`들을 마이크로태스크로 모아 한 번만 보냅니다.
그런데 `goBack`은 동기적으로 먼저 네이티브에 도착해 웹뷰가 pop되고,
뒤늦게 나가려던 브로드캐스트는 사라졌습니다.

#### **해결**
웹뷰를 떠나는 모든 지점에서 `flushAllBroadcastSync()`로 대기 중인 메시지를 먼저 내보냅니다.
브릿지 메시지는 FIFO라 순서가 보장됩니다. 캐시에 아직 없는 쿼리 키는 `invalidate`가
fetch를 일으키지 않으므로, 떠나기 전에 필요한 쿼리는 직접 fetch합니다.

### 3. 구버전 앱과 신버전 웹이 공존한다

웹은 배포 즉시 바뀌지만 앱은 사용자가 업데이트해야 바뀝니다. 그래서 "앱이 이 기능을 아는가"를
웹이 알아야 합니다.

앱이 `bridgeReady` 뒤에 **지원 기능 목록을 알리고**, 2초 안에 오지 않으면 빈 목록으로
판단합니다(`src/utils/bridgeCapabilities.ts`). 기능마다 응답 타임아웃으로 판단하지 않는 이유는,
공유 시트처럼 몇 분씩 열려 있는 기능이 있어 "응답 없음"이 "지원 안 함"을 뜻하지 않기 때문입니다.

### 4. SPA라서 링크 미리보기가 전부 똑같다

#### **문제**
카카오톡 등 링크 미리보기 크롤러는 JS를 실행하지 않고 서버가 준 HTML만 봅니다.
SPA의 `index.html`에는 OG 태그가 하나뿐이라, 어떤 링크를 공유해도 같은 카드가 떴습니다.

#### **해결**
Cloudflare Pages Functions(`functions/_middleware.ts`)가 응답 HTML의 OG 메타를 edge에서
경로별 카드로 바꿔 내려줍니다. og 태그는 검색엔진과 미리보기 봇이 그대로 긁어가 캐싱할 수 있어서,
**게시글 제목이나 닉네임 같은 개별 콘텐츠는 넣지 않고** "무슨 종류의 링크인지"만 알리는
고정 문구를 씁니다.

### 5. 45분 수업이 시간표에서 15분씩 어긋났다

#### **문제**
시간표 행이 30분 단위라 09:00~09:45 수업이 09:00~10:00으로, 09:45~10:30 수업이
10:00~10:30으로 그려졌습니다. 시간표 마법사의 조합 생성기도 슬롯 문자열로 겹침을 판정해서
09:00~09:45와 09:15~10:00이 겹치는 것을 놓쳤습니다.

#### **해결**
행 단위를 5분(`ROW_MINUTES`)으로 바꾸고, 겹침 판정을 **구간 교차 비교**로 바꿨습니다.
드래그 선택은 다른 화면과 공유하는 규약(0.5시간)이라 30분 그대로 둡니다.
수정 전후 블록 위치는 헤드리스 브라우저로 픽셀 단위로 측정해 비교했습니다. (PR #238)

---

## 디자인 토큰 — Figma가 단일 출처

```mermaid
flowchart LR
    F["Figma 변수 · 텍스트/효과 스타일"] --> T["tokens/<br/>(Tokens Studio 폴더 형식)"]
    T --> S["scripts/build-tokens.mjs"]
    S --> C["src/styles/variables.css"]
    S --> J["src/styles/tokens.ts"]
    T -.->|"push 시"| A["GitHub Actions<br/>sync-tokens.yml"]
    A -.-> S
```

- 디자이너는 Figma만 고칩니다. `tokens/`가 바뀌면 Actions가 CSS 변수와 TS 상수를 다시 생성해 커밋합니다.
- 생성 파일(`variables.css`, `tokens.ts`)은 직접 수정하지 않습니다.
- 색은 역할에 맞는 시맨틱 토큰을 씁니다: 글자 `--text-*`, 배경 `--bg-*`, 테두리 `--border-*`, 버튼 `--interactive-*`.
- 시간표 테마 4종(default · pastelWarm · pastelCool · monotone)은 같은 토큰 이름을 재정의하므로 `[data-tt-theme="..."]` 스코프로 분리해 출력합니다.

자세한 규칙은 [`CLAUDE.md`](./CLAUDE.md)의 디자인 토큰 절에 있습니다.

---

## 프로젝트 구조

```
src/
├── apis/            # 서버 API (서비스별)
├── components/      # 공통 UI · 화면별 컴포넌트 (mobile / desktop)
├── containers/      # 페이지 단위 로직
├── constants/       # 라우트 경로 · 엔드포인트
├── hooks/           # 데이터 · 인터랙션 훅
├── layout/          # 루트 · 메인 탭 · 서브 레이아웃
├── lib/queryClient.ts
├── mocks/           # 목 API 스토어 (npm run dev:mock)
├── pages/           # 페이지 (mobile / desktop)
├── stores/          # Zustand 스토어
│   └── middleware/broadcastSync.ts   # 웹뷰 간 스토어 동기화
├── styles/          # variables.css · tokens.ts (생성) · typography · effects
└── utils/
    ├── bridgeChannel.ts          # intip-bridge 채널 결선
    ├── bridgeCapabilities.ts     # 앱 지원 기능 판단
    ├── multiWebViewChannel.ts    # 동기화 메시지 봉투
    └── …

functions/_middleware.ts   # Cloudflare Pages — OG 태그 edge 주입
packages/intip-bridge/     # 브릿지 계약 (git 서브모듈, 소스째 컴파일)
tokens/                    # 디자인 토큰 원본
scripts/                   # 토큰 빌드 · 에셋 점검 · 세이프에어리어 검증
docs/                      # 기능 명세 · QA 체크리스트 · 분석 보고서
```

---

## 시작하기

```bash
# 1. 서브모듈까지 클론 (npm install 시 postinstall이 자동 초기화도 함)
git clone --recurse-submodules https://github.com/inu-appcenter/inu-portal-web.git
cd inu-portal-web

# 2. 설치 · 실행
npm install
npm run dev          # Vite 개발 서버
npm run dev:mock     # 서버 없이 목 API로 실행

# 3. 검증
npm test && npm run lint && npm run build
```

| 스크립트 | 내용 |
| --- | --- |
| `npm run build:tokens` | `tokens/` → `variables.css` · `tokens.ts` 생성 |
| `npm run assets:audit` | 정적 에셋 크기 점검 |
| `npm run verify:safe-area` | 세이프에어리어 처리 검증 |

브릿지 계약을 바꿀 때는 `intip-bridge`에 먼저 커밋한 뒤, 각 앱에서 핀을 갱신합니다.
버전은 semver가 아니라 git SHA입니다.

```bash
git submodule update --remote packages/intip-bridge && git add packages/intip-bridge
```

---

## 함께 만들기

INU App Center에서 인천대 학생들이 만들고 운영합니다. 기여를 환영합니다.

**이런 걸 만져볼 수 있습니다**

- **실사용자가 있는 제품** — 학우들의 제보("학식이 안 떠요", "졸업요건이 틀려요")가 곧 이슈입니다
- **멀티 웹뷰 상태 동기화** — BroadcastChannel, 메시지 순서, 유실
- **디자인 시스템** — Figma 변수 → 토큰 → CSS, 테마
- **edge 렌더링** — Cloudflare Pages Functions

**시작하기 좋은 지점**

1. [`CLAUDE.md`](./CLAUDE.md)로 저장소 규칙(브릿지 서브모듈, 토큰, React 18 고정)을 먼저 읽고,
2. `npm run dev:mock`으로 서버 없이 화면을 띄워 보세요.
3. 브릿지 계약을 바꾸는 작업이라면 저장소 세 곳이 함께 움직입니다 — [`intip-mobile-app`](https://github.com/inu-appcenter/intip-mobile-app)의 README도 같이 확인하세요.

**규칙 몇 가지**

- 브랜치는 `feat/issue-<번호>-…`, `fix/issue-<번호>-…` 형식으로 만들고 `dev`로 PR을 올립니다.
- 색 · 글자 · 그림자는 토큰을 씁니다. 토큰에 없는 값이 필요하면 Figma부터 맞춥니다.
- 커밋 메시지는 `feat:` / `fix:` / `docs:` / `chore:` 접두사를 씁니다.

---

## 관련 저장소와 문서

| 저장소 | 역할 |
| --- | --- |
| [`intip-mobile-app`](https://github.com/inu-appcenter/intip-mobile-app) | iOS · Android 네이티브 셸 — 이 웹을 멀티 웹뷰로 감쌈 |
| [`intip-bridge`](https://github.com/inu-appcenter/intip-bridge) | 네이티브↔웹 메시지 계약 (Zod 단일 소스) |
| [`inu-portal-server`](https://github.com/inu-appcenter/inu-portal-server) | 백엔드 API |

| 문서 | 내용 |
| --- | --- |
| [`docs/figma-timetable-wizard/`](docs/figma-timetable-wizard) | 시간표 마법사 화면 명세 |
| [`docs/qa-timetable-checklist.md`](docs/qa-timetable-checklist.md) | 시간표 QA 체크리스트 |
| [`docs/graduation-requirements/`](docs/graduation-requirements) | 학과별 졸업요건 데이터와 신뢰도 |
| [`docs/bus-accuracy/`](docs/bus-accuracy) | 버스 도착 정보 정확도 분석 |
| [`docs/PORTAL_TRANSACTION_GUIDE.md`](docs/PORTAL_TRANSACTION_GUIDE.md) | 포털 연동 가이드 |
| [`CLAUDE.md`](CLAUDE.md) | 저장소 규칙 — 서브모듈, 디자인 토큰, 제약 |

<div align="center">

**INTIP** · 인천대학교 App Center

</div>
