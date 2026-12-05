<div align="center">

<img src="public/icon.webp" width="80" alt="INTIP" />

# INTIP (인팁)

인천대학교 학생을 위한 학교생활 도우미 웹입니다.<br />
버스 도착, 시간표, 학식, 학사 공지, 캠퍼스 지도처럼 흩어진 학교 정보를 한곳에 모았습니다.

[intip.inuappcenter.kr](https://intip.inuappcenter.kr)

![React](https://img.shields.io/badge/React_18-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite_7-646CFF?style=flat-square&logo=vite&logoColor=white)
![TanStack Query](https://img.shields.io/badge/TanStack_Query-FF4154?style=flat-square&logo=reactquery&logoColor=white)
![Cloudflare Pages](https://img.shields.io/badge/Cloudflare_Pages-F38020?style=flat-square&logo=cloudflare&logoColor=white)

</div>

<br />

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/images/home.png" alt="홈" /></td>
    <td align="center" width="25%"><img src="docs/images/bus.png" alt="버스" /></td>
    <td align="center" width="25%"><img src="docs/images/campus.jpg" alt="캠퍼스맵" /></td>
    <td align="center" width="25%"><img src="docs/images/notice.png" alt="학교 공지사항" /></td>
  </tr>
  <tr>
    <td align="center"><sub>홈: 오늘 시간표, 버스, 학식</sub></td>
    <td align="center"><sub>인입런: 학교 오가는 버스</sub></td>
    <td align="center"><sub>캠퍼스맵: 건물·휴게실·카페</sub></td>
    <td align="center"><sub>학교 공지사항</sub></td>
  </tr>
</table>

## 주요 기능

| 분류 | 기능 |
|---|---|
| **교통** | 학교 주변 정류장 버스 도착 정보, 셔틀버스(헬로버스) 노선 |
| **학사** | 시간표 작성과 친구 시간표 비교, 학점 계산기, 학사 일정, 학교·학과 공지와 학과별 알림 |
| **캠퍼스** | 캠퍼스맵(건물, 휴게실, 카페, 식당), 학식, 교내 전화번호부, 총학생회·동아리 소식 |
| **커뮤니티** | 게시판, 분실물·물품 대여·벼룩시장, 채팅, 건의함, 일정 맞추기 투표 |
| **개인화** | 데일리 브리핑, 키워드 알림, 스크랩 폴더, 친구 추가(QR) |
| **AI** | 챗불이 에이전트 연결, 횃불이 이미지 생성 |
| **포털 연동** | 인천대 포털에서 학적·시간표·생활원 정보를 불러오기 (앱 또는 확장 프로그램 필요) |

## 앱과의 관계

이 웹은 브라우저에서도 돌고, [INTIP 앱](https://play.google.com/store/apps/details?id=inu.appcenter.intip_android)(intip-mobile-app) 안의 웹뷰에서도 돕니다.

- 웹과 앱은 `packages/intip-bridge`(git 서브모듈)에 정의된 zod 스키마로 메시지를 주고받습니다. npm 패키지가 아니라 소스를 직접 컴파일합니다.
- 포털 학적 조회처럼 학생 계정이 필요한 일은 서버가 비밀번호를 받지 않도록 학생 기기에서 합니다. 앱에서는 숨은 웹뷰가, PC에서는 [Chrome 확장](https://github.com/inu-appcenter/inu-campus-extension)이 실행하고, 웹은 [`@inu-appcenter/inu-action-core/web`](https://github.com/inu-appcenter/inu-action-core)으로 요청을 넘깁니다. 자세한 흐름은 [`docs/PORTAL_TRANSACTION_GUIDE.md`](docs/PORTAL_TRANSACTION_GUIDE.md)에 있습니다.
- Cloudflare Pages Functions(`functions/_middleware.ts`)가 공유 링크의 미리보기(OG) 태그를 경로별로 바꿔 줍니다. 게시글 제목 같은 개별 내용은 미리보기에 넣지 않습니다.

## 프로젝트 구조

```
src
├── pages
│   ├── mobile        # 화면 대부분 (홈, 버스, 시간표, 공지, 채팅, 마이페이지 …)
│   └── desktop       # 데스크톱 전용 화면
├── components        # 도메인별 컴포넌트
├── apis              # API 함수
├── hooks, stores     # 커스텀 훅, Zustand
├── mocks             # 서버 없이 화면을 띄우는 목 데이터 (VITE_MOCK_API)
├── router.tsx
└── utils             # 앱 브릿지 채널 등
packages/intip-bridge # 앱과 주고받는 메시지 스키마 (서브모듈)
functions             # Cloudflare Pages Functions
docs                  # 포털 연동, 버스 정확도 분석, 졸업 요건 데이터
```

## 시작하기

```bash
git clone --recurse-submodules https://github.com/inu-appcenter/inu-portal-web.git
cd inu-portal-web
npm install
npm run dev          # 실제 API 연결
npm run dev:mock     # 목 데이터로 실행
```

브릿지 서브모듈은 비공개 저장소라 접근 권한이 필요합니다. 이미 클론했다면 `git submodule update --init`을 실행합니다.

| 변수 | 용도 |
|---|---|
| `VITE_API_BASE_URL`, `VITE_API_KEY` | INTIP API 서버 |
| `VITE_AGENT_WEB_URL` | 챗불이 에이전트 화면 |
| `VITE_INUCHAT_URL`, `VITE_INUCHAT_CONSOLE_URL` | 챗봇 연결 |
| `VITE_GEN_TORCHY_URL` | 횃불이 이미지 생성 서버 |
| `VITE_GOOGLE_API_KEY`, `VITE_MIXPANEL_TOKEN` | Google API, 사용 분석 |
| `VITE_MOCK_API` | 목 모드 |

| 명령어 | 설명 |
|---|---|
| `npm run build` | 타입 검사 후 빌드 |
| `npm test` | 테스트 |
| `npm run lint` | ESLint (경고 0개) |
| `npm run verify:routes`, `verify:safe-area` | 라우트, Safe Area 적용 검사 |

## 관련 저장소

| 저장소 | 역할 |
|---|---|
| [inu-portal-server](https://github.com/inu-appcenter/inu-portal-server) | API 서버 |
| [inu-agent-web](https://github.com/inu-appcenter/inu-agent-web) | 챗불이 에이전트 화면 |
| [inu-action-core](https://github.com/inu-appcenter/inu-action-core) | 포털 연동 실행 코어 |

<br />

<div align="center">
  <sub>인천대학교 앱센터 · <a href="https://github.com/inu-appcenter">inu-appcenter</a></sub>
</div>
