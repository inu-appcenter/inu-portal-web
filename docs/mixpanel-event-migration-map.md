# Mixpanel 이벤트·속성 한국어 전환 매핑표

`dev` 브랜치(`bb18b7d3`) 기준으로 기존 영문 이벤트명 및 속성 키를 모두 한국어 표준으로 통일했습니다.

## 1. 전역 Super Properties

| 기존 영문 키 | 신규 한국어 키 | 값 예시 |
| :--- | :--- | :--- |
| `platform` | `플랫폼` | `"iOS 앱"`, `"iOS 브라우저"`, `"Android 앱"`, `"Android 브라우저"`, `"기타"` |
| `service_name` | `서비스명` | `"INTIP"` |
| `design_version` | `디자인_버전` | `"v2"` |
| *(신규)* | `앱_환경` | `"신버전 앱"`, `"구버전 앱"`, `"웹 브라우저"` |
| *(신규)* | `앱_버전` | `"3.0.18"`, `"없음"` |
| *(신규)* | `브릿지_채널` | `"RN 단일 채널"`, `"구 Android"`, `"구 iOS"`, `"없음"` |

## 2. 이벤트명 변경 매핑표

| 기존 영문 이벤트명 | 신규 한국어 이벤트명 | 비고 |
| :--- | :--- | :--- |
| `feature_first_used` | `기능 최초 사용` | `feature_name` → `기능_이름` |
| `content_created` | `콘텐츠 생성` | `service` → `서비스`, `content_type` → `콘텐츠_유형` |
| `notification_clicked` | `알림 클릭` | `source` → `유입_출처`, `target_screen` → `대상_화면` |
| `sign_up` | `[인증] 회원가입 완료` | `method` → `가입_방식`, `student_year` → `입학_연도` |
| `login_attempted` | `[인증] 로그인 시도` | - |
| `login_succeeded` | `[인증] 로그인 성공` | `is_new_member` → `신규_회원_여부` |
| `login_failed` | `[인증] 로그인 실패` | `reason` → `실패_사유`, `http_status` → `http_상태코드` |
| `onboarding_profile_completed` | `[온보딩] 프로필 설정 완료` | `has_department` → `학과_입력_여부` |
| `onboarding_first_home_viewed` | `[온보딩] 첫 홈 진입` | - |
| `onboarding_step_viewed` | `[온보딩] 단계 진입` | `step` → `단계`, `member_type` → `회원_유형` |
| `onboarding_portal_skipped` | `[온보딩] 포털 연동 건너뛰기` | `reason` → `건너뛰기_사유` |
| `onboarding_completed` | `[온보딩] 완료` | `is_academic_verified` → `학적_인증_여부` |
| `onboarding_failed` | `[온보딩] 저장 실패` | `http_status` → `http_상태코드`, `error_message` → `오류_메시지` |
| `academic_sync_started` | `[포털 연동] 학적 인증 시작` | `entry_point` → `진입_경로` |
| `academic_sync_succeeded` | `[포털 연동] 학적 인증 성공` | `duration_ms` → `소요_시간_ms` |
| `academic_sync_failed` | `[포털 연동] 학적 인증 실패` | 공통 브릿지 진단 속성 포함 |
| `academic_sync_banner_dismissed` | `[포털 연동] 학적 인증 배너 닫기` | `member_type` → `회원_유형` |
| `portal_account_link_started` | `[포털 연동] 계정 연동 시작` | `mode` → `화면_방식`, `is_relink` → `재연동_여부` |
| `portal_account_link_succeeded` | `[포털 연동] 계정 연동 성공` | `verified_academic` → `학적_검증_여부` |
| `portal_account_link_failed` | `[포털 연동] 계정 연동 실패` | 공통 브릿지 진단 속성 포함 |
| `freshman_convert_started` | `[신입생 전환] 시작` | - |
| `freshman_convert_succeeded` | `[신입생 전환] 성공` | `portal_saved` → `포털_저장_여부` |
| `freshman_convert_failed` | `[신입생 전환] 실패` | `error_message` → `오류_메시지` (마스킹) |
| `freshman_login_opened` | `[신입생 로그인] 모달 열기` | `is_app_env` → `앱_환경_여부` |
| `freshman_login_closed` | `[신입생 로그인] 모달 닫기` | `had_error` → `오류_발생_여부`, `attempt_count` → `시도_횟수` |
| `freshman_login_started` | `[신입생 로그인] 시도` | `exam_no_length` → `수험번호_길이` |
| `freshman_login_bridge_succeeded` | `[신입생 로그인] 브릿지 인증 성공` | `has_app_check_token` → `앱체크_토큰_유무` |
| `freshman_login_succeeded` | `[신입생 로그인] 성공` | `total_duration_ms` → `전체_소요_시간_ms` |
| `freshman_login_failed` | `[신입생 로그인] 실패` | 공통 브릿지 진단 속성 포함 |
| `poll_create` | `[시간 맞추기] 생성` | `poll_id` → `투표_id`, `entry` → `진입_경로` |
| `poll_link_open` | `[시간 맞추기] 링크 열기` | `logged_in` → `로그인_여부` |
| `poll_join` | `[시간 맞추기] 참여` | `join_source` → `참여_출처` |
| `poll_overlay_toggle_course` | `[시간 맞추기] 내 시간표 겹쳐보기 토글` | `included` → `포함_여부` |
| `poll_mode_toggle` | `[시간 맞추기] 입력 모드 전환` | `to_mode` → `변경_모드` |
| `poll_submit` | `[시간 맞추기] 제출` | `available_count` → `가능_시간_수` |
| `poll_share` | `[시간 맞추기] 공유` | `kind` → `공유_유형` |
| `poll_add_to_timetable` | `[시간 맞추기] 시간표에 추가` | `version` → `결과_버전` |
| `real_name_prompt_shown` | `[내정보] 실명 입력 유도 노출` | `source` → `출처` |
| `real_name_saved` | `[내정보] 실명 저장 완료` | `source` → `출처` |
| `suggestion_form_opened` | `[건의사항] 작성 화면 열기` | `location` → `위치` |
| `suggestion_submitted` | `[건의사항] 제출` | `category` → `카테고리`, `success` → `성공_여부` |
| `suggestion_list_viewed` | `[건의사항] 목록 조회` | `total` → `전체_개수` |
| `suggestion_detail_viewed` | `[건의사항] 상세 조회` | `suggestion_id` → `건의_id` |
| `suggestion_deleted` | `[건의사항] 삭제` | 관리자 삭제는 제외 |
| `admin_suggestion_status_changed` | *(수집 제외)* | 일반 사용자 지표 오염 방지 |
| `[Daily Brief] ...` (직접 호출) | `[데일리 브리프] ...` | 모든 속성 키 한국어 통일 |
| `[Routine+] ...` (직접 호출) | `[루틴] ...` | 모든 속성 키 한국어 통일 |

## 3. 신규 App Bridge 공통 진단 속성 (`buildBridgeDebugProps`)

- `브릿지_액션`, `실패_단계`, `오류_코드`, `http_상태코드`, `요청_오류_코드`, `오류_메시지` (학번·Bearer·JWT·비밀번호·이메일 마스킹 후 200자 절삭)
- `소요_시간_ms`, `타임아웃_여부`, `타임아웃_설정_ms`, `재시도_횟수`, `포털_동의_여부`, `브릿지_지원_여부`, `온라인_여부`, `현재_경로`

## 4. 수집 제외 대상

- **관리자 경로·컴포넌트**: `/admin`, `/admin/*`, `src/pages/mobile/Admin/*`, `src/components/admin/*`, `src/components/mobile/admin/*`
- **제거 예정 페이지**: `/agent`, `/assistant`, `src/pages/AgentPage.tsx`
