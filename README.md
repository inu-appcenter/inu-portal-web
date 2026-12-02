# INTIP 웹 — 인천대 학생 2천 명이 매달 쓰는 종합정보 앱의 웹 화면

> 시간표·학식·학점계산기·버스·공지를 한곳에 모은 인천대학교 종합정보 서비스 **INTIP**의 웹 프론트엔드입니다.
> 브라우저에서 단독으로 동작하면서, Expo 앱([intip-mobile-app](https://github.com/inu-appcenter/intip-mobile-app)) 안에서는 여러 웹뷰가 하나의 앱처럼 동작하도록 만들었습니다.

**서비스**: https://intip.inuappcenter.kr/ · **운영**: 인천대 정보전산원 소속 동아리 INU 앱센터

## 핵심 성과

- 2026-10 로그인 회원 월 순접속 **2,104명** (관리자 API 일별 집계)
- 시간표 출시(2026-08) 후 18일 만에 시간표 **약 1,960개** 생성, `/api/timetables` 하루 평균 호출 9월 567회 → 11월 1,893회 (상위 20개 API만 집계해 실제보다 낮게 잡힌 값)
- 멀티 웹뷰 상태 동기화: 한 웹뷰에서 로그인하거나 필터를 바꾸면 뒤에 쌓인 웹뷰에도 바로 반영

## 기간 / 인원 / 기술 스택

- 기간: 2025-03 서비스 시작 · 3.0 개편 2026-03 · 현재 운영 중
- 인원: INU 앱센터 INTIP 팀
- 스택: `React 18` `TypeScript` `Vite 7` `Zustand` `TanStack Query 5 (+ broadcast client)` `styled-components` `Vitest` `zod` · 배포 Cloudflare

## 구조

```text
┌─────────────── intip-mobile-app (Expo 셸) ───────────────┐
│  네이티브 스택 (react-native-screens)                      │
│   ├─ WebView #1  ─┐                                       │
│   ├─ WebView #2  ─┼─ 이 저장소의 웹 화면                    │
│   └─ WebView #3  ─┘                                       │
│        ▲  postMessage (intip-bridge 스키마)                │
│        ▼                                                  │
│  푸시 · 위젯 · Live Activity · 공유 시트 · 전환 애니메이션   │
└───────────────────────────────────────────────────────────┘
   웹뷰끼리: BroadcastChannel (Zustand broadcastSync + TanStack Query broadcastQueryClient)
```

- **화면은 웹, 네이티브 기능은 셸**: 새 화면은 웹 페이지만 만들면 앱에서도 동작합니다. 웹이 `navigateTo`를 보내면 셸이 새 웹뷰를 네이티브 스택에 올려 스와이프 뒤로 가기와 네이티브 전환을 그대로 씁니다.
- **브릿지 계약 단일 소스**: 앱↔웹 메시지 스키마는 [`intip-bridge`](https://github.com/inu-appcenter/intip-bridge)를 git 서브모듈(`packages/intip-bridge`)로 두고 웹·앱이 같은 소스를 컴파일합니다. 버전은 semver가 아니라 git SHA로 고정합니다.

## 설계 판단

| 문제 | 고른 방법 | 검토하고 버린 대안 |
|---|---|---|
| 웹뷰 여러 개가 각자 상태를 들고 있어, 로그인 후 이전 화면이 로그아웃 상태로 보임 | 직접 만든 Zustand `broadcastSync` 미들웨어 + TanStack Query `broadcastQueryClient` (`src/stores/middleware/broadcastSync.ts`) | 상태를 네이티브에 모아 두고 매번 받아 오기 → 메시지 왕복이 늘고 웹 단독 실행이 깨짐 |
| 같은 메시지가 보낸 웹뷰로 되돌아오거나, 늦게 온 메시지가 최신 값을 덮음 | `senderId`로 자기가 보낸 메시지 무시, `updatedAt`보다 오래된 메시지는 버림 | 단순 덮어쓰기 → 필터가 이전 값으로 되돌아가는 현상 재현 |
| 마이크로태스크로 모아 보내는 브로드캐스트가 동기 `goBack`보다 늦어 유실 | 웹뷰를 떠나는 모든 지점에서 `flushAllBroadcastSync` 호출 | 스토어만 옮기는 방식 → 시뮬레이터에선 되고 실기기에서 실패 |
| iOS 15.4 미만 BroadcastChannel 미지원 대비로 넣은 네이티브 릴레이 경로 | Expo SDK 56의 최소 iOS가 16.4가 된 뒤, 재현 사례가 없는 것을 확인하고 **경로 제거** | 계속 유지 → 경로가 둘이라 디버깅이 어려움 |
| 구버전 앱이 새 브릿지 기능을 모름 | 네이티브가 `bridgeReady` 뒤 지원 기능 목록을 알리고, 2초 안에 안 오면 빈 목록으로 판단 (`src/utils/bridgeCapabilities.ts`) | 기능마다 응답 타임아웃으로 판단 → 공유 시트처럼 몇 분 열리는 기능에서 오판 |

## 핵심 기능

- **시간표**: 강의 검색·추가, 시간표 마법사(조합 생성), 초대 링크·QR로 친구 추가 → 친구 시간표 겹쳐 보기·같이 비는 시간, 테마 4종
- **학점계산기**: 포털 성적 붙여넣기 → 학과별 졸업요건 대비 이수 현황
- **학식·버스·공지**: 식당별 메뉴, 학교 인근 버스 도착 정보, 학과별 공지 알림 설정
- **커뮤니티·관리자**: 신고·차단·비속어 필터(App Store 심사 Guideline 1.2 대응), 관리자 예약 발송·학번 홀짝 타게팅·실패 회원 재발송

## 트러블슈팅

### 45분 수업이 시간표에서 15분씩 어긋남 (PR #238)
- **상황**: 행이 30분 단위라 09:00~09:45 수업이 09:00~10:00으로, 09:45~10:30 수업이 10:00~10:30으로 그려짐. 마법사 조합 생성기도 슬롯 문자열로 겹침을 판정해 09:00~09:45와 09:15~10:00의 겹침을 놓침
- **해결**: 행 단위를 5분(`ROW_MINUTES`)으로 바꾸고, 겹침 판정을 구간 교차 비교로 교체. 드래그 선택은 다른 화면과 공유하는 규약(0.5시간)이라 30분 그대로 유지
- **검증**: 헤드리스 Chromium으로 블록 위치를 픽셀 단위로 측정해 6개 케이스를 수정 전후로 비교

### 디자인 토큰을 Figma 한 곳에서 관리
- **상황**: 하드코딩 색이 화면마다 흩어져 있고, 시간표 테마 4종이 같은 토큰 이름을 써서 하나만 남음
- **해결**: Figma 변수를 단일 출처로 `tokens/` → `scripts/build-tokens.mjs` → `src/styles/variables.css`·`tokens.ts` 생성. 하드코딩 색은 CSS 속성의 역할(글자·배경·테두리·버튼)로 판별해 시맨틱 토큰으로 바꿈(364개 파일). 시간표 테마는 `[data-tt-theme]` 스코프로 분리
- **검증**: 텍스트 스타일 14개를 토큰으로 바꾸기 전후, 시간표 마법사 10개 화면이 픽셀 단위로 같은지 확인

### 에셋 85MB → 13MB
- 비트맵을 감싼 SVG 14종 5.56MB → 448KB(−92%), KaTeX 폰트 1.1MB → 292KB(−73%)

## 내가 한 일 (최경민, 2026-06 합류)

- 역할: 웹·앱 프론트엔드 담당, 필요할 때 백엔드·기획 참여 · 이 저장소 커밋 418/3,254, 앱 셸 255/369, 브릿지 19/19 (GitHub API, 2026-12-02)
- 웹뷰 래퍼였던 앱을 Expo 셸로 바꾸고 `intip-bridge`·멀티 웹뷰 상태 동기화 설계
- 시간표·학점계산기를 PM과 기획해 출시, 이벤트 로그 정의, QA 분배와 공통 동작·보안 검증 총괄
- 디자인 토큰 파이프라인 재구성 (최초 토큰 구조와 style-dictionary 도입은 다른 팀원)
- 개인정보: 포털 정보 [필수] / AI 채팅 학적 활용 [선택] 동의 분리, AI 채팅에 이름·학번 미전송
- 서버 쪽: 관리자 푸시 성공률 34.9% 장애 원인 규명과 복구 ([inu-portal-server](https://github.com/inu-appcenter/inu-portal-server))

> 시간표 이미지 AI 인식(#371), Mixpanel 트래킹은 다른 팀원의 작업입니다.

## 실행 방법

브릿지가 git 서브모듈이라 서브모듈까지 받아야 합니다. `npm install` 시 `postinstall`이 자동으로 초기화합니다.

```bash
git clone --recurse-submodules https://github.com/inu-appcenter/inu-portal-web.git
cd inu-portal-web
npm install
npm run dev          # Vite 개발 서버
npm run dev:mock     # 목 API 모드
npm test             # Vitest
npm run build        # tsc && vite build
npm run build:tokens # tokens/ → variables.css · tokens.ts
```

브릿지 계약을 바꾸면 `intip-bridge`에 먼저 커밋한 뒤 각 앱에서 핀을 갱신합니다.

```bash
git submodule update --remote packages/intip-bridge && git add packages/intip-bridge
```

작업 규칙(토큰 사용, React 18 고정 등)은 [CLAUDE.md](./CLAUDE.md)에 있습니다.
