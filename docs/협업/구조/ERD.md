# ERD (데이터 구조)

테이블 36개 중 핵심 관계만 그린 그림과, 전체 테이블 목록입니다. 근거: `supabase/migrations/`

## 모든 행에 공통으로 있는 것

| 칸 | 뜻 |
|---|---|
| `company_id` · `project_id` | 어느 업체 · 프로젝트의 데이터인지. RLS 가 이 값으로 볼 수 있는 사람을 가린다 |
| `archived_at` | 보관한 시각. 데이터는 지우지 않고 보관한다 (삭제 없음) |
| `version` | 동시에 고칠 때 덮어쓰기를 막는 번호 (낙관적 잠금) |
| `created_by` · `created_at` | 누가 언제 만들었는지 |

## 핵심 관계

![모든 데이터는 업체 아래 프로젝트 또는 홈페이지에 속한다](images/핵심관계도.svg)

- 버전 · 비교 이미지 · 덧붙임 · 답변 · 댓글 · 사례 사진은 각 박스 아래에 붙는 테이블이다 (`design_versions` · `design_previews` · `estimate_versions` · `request_corrections` · `request_replies` · `photo_comments` · `portfolio_images`).
- 올린 파일은 모두 `files` 에 기록되고, 각 자료가 이를 가리킨다.
- 그림은 손으로 그린 SVG 다. 테이블 관계가 바뀌면 그림도 다시 만든다.

## 전체 테이블 (36개)

| 묶음 | 테이블 | 하는 일 |
|---|---|---|
| 계정 · 업체 | `profiles` | 사용자 이름 · 언어 · 임시 비밀번호 상태 |
| | `companies` · `company_settings` · `company_members` | 업체, 업체 기본 설정, 구성원(소유자 · 관리자 · PM) |
| | `company_quotas` | 업체별 저장공간 · 업로드 한도 |
| 프로젝트 · 참여 | `projects` · `project_participants` | 프로젝트, 참여자(역할 · 기간 · 확정권) |
| | `invitations` | 구성원 초대 링크 |
| | `clients` · `client_projects` | 고객 관리(업체 쪽 고객 명부)와 프로젝트 연결 |
| | `project_create_requests` · `project_field_settings` | PM 의 프로젝트 생성 권한 요청, 시공팀 공개 범위 |
| 자료 | `files` | 올린 모든 파일의 기록(상태: 대기 · 완료 · 거부) |
| | `designs` · `design_versions` · `design_previews` | 도안, 버전, 비교 이미지 |
| | `materials` | 자재 |
| | `estimates` · `estimate_versions` | 견적서, 버전 |
| | `confirmations` | 고객 확정과 재확정 기록 |
| 소통 | `requests` · `request_corrections` · `request_replies` | 고객 메모, 고객 덧붙임, 업체 답변 |
| | `photos` · `photo_comments` | 현장 사진, 사진 댓글 |
| | `schedule_events` | 일정 |
| | `notifications` | 알림 |
| 홈페이지 | `company_portfolios` | 홈페이지 설정(공개 · 로고 · 문구 · 색 · 글꼴) |
| | `portfolio_works` · `portfolio_images` | 시공 사례, 사례 사진(공개 사본) |
| | `portfolio_main_photos` | 메인 사진(위 슬라이드 · 미분류) |
| | `portfolio_access_requests` | PM 의 포트폴리오 권한 요청 |
| 기록 · 관리 | `audit_events` | 업체 안의 변경이력 |
| | `platform_admins` · `site_settings` · `admin_audit_events` | 사이트 관리자, 사이트 전체 설정, 관리자 작업 기록 |

## 상태 값

| 이름 | 값 |
|---|---|
| 구성원 역할 | owner(소유자) · manager(관리자) · pm |
| 참여 역할 | pm · customer(고객) · field(시공팀) |
| 프로젝트 상태 | planned(예정) · active(진행 중) · on_hold(보류) · completed(완료) |
| 메모 상태 | open(접수) · in_progress(처리 중) · resolved(완료) |
| 확정 상태 | none · confirmed(확정) · needs_reconfirm(재확정 필요) |
| 파일 상태 | pending · ready · rejected |
