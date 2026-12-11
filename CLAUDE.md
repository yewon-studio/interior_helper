# CLAUDE.md

## 원본(SoT)

원본은 `INTENT.md`(무엇을·왜), `SPEC.md`(기술 구조), 소스코드 셋이다. 서로 다르면 소스코드 → `SPEC.md` → `INTENT.md` 순으로 우선한다.

## 규칙

- 문서 길이: `CLAUDE.md`·`INTENT.md` 는 100줄, `SPEC.md` 는 300줄 이내로 유지한다.
- 커밋 메시지는 Conventional Commits: `<type>: <한국어 메시지>` (예: `fix: 고객 메모 보관 시 열람 조건 수정`). PR 제목도 같은 형식으로 쓴다.
- 커밋 메시지·PR 본문에 `Co-Authored-By: Claude …` 줄을 넣지 않는다.
- 커밋 전에 정적 검사를 돌리고 통과한 것만 커밋한다:
  `npm run lint && npm run typecheck && npm run format:check && npm run check:messages`

## 컨텍스트 맵

### 작업별로 먼저 열 곳

| 하려는 일 | 먼저 볼 파일 |
|---|---|
| 제품 의도·정책 확인 | `INTENT.md` |
| 구조·흐름·권한·데이터 규칙 확인 | `SPEC.md` (§4 요청 흐름, §6 접근 제어, §7 데이터, §10 확장 체크리스트) |
| 화면 추가·수정 | `src/app/<영역>/…/page.tsx` → `src/features/<기능>/components/` |
| URL 만들기 | `src/shared/contracts/routes.ts` (문자열로 경로를 조립하지 않는다) |
| 화면 등록(`data-screen-id`) | `src/shared/contracts/screens.ts` + `src/features/core/registry.test.ts` |
| 쓰기 동작(서버 액션) | `src/features/<기능>/server/*actions.ts` + 입력 스키마 `schema.ts` |
| 조회 | `src/features/<기능>/server/queries.ts` (또는 `*-queries.ts`) |
| 접근 검사 | `src/features/core/server/access.ts`, 관리자는 `src/features/admin/server/guard.ts` |
| 상수·열거형·파일 규격 | `src/shared/contracts/domain.ts` |
| 오류 코드·액션 결과 | `src/shared/contracts/errors.ts`, `src/shared/lib/action.ts` |
| Supabase 클라이언트 | `src/shared/lib/supabase/` (server·admin·browser 3종) |
| 화면 문구 | `messages/ko/<ns>.json`·`messages/en/<ns>.json`, 새 네임스페이스는 `src/i18n/request.ts` |
| 권한·RLS·트리거·RPC | `supabase/migrations/*.sql` (grep 으로 함수·정책 이름 검색) |
| DB 테스트 | `supabase/tests/*.sql` (pgTAP) |
| 파일 업로드·다운로드 | `src/features/files/server/`, `src/app/api/files/[fileId]/` |
| 보안 헤더·세션 갱신 | `src/proxy.ts` |

### 라우트 → 사용자

| 경로 | 사용자 | 기능 코드 |
|---|---|---|
| `src/app/(public)/` — `/`, `/terms`, `/privacy`, `/c/[slug]` | 누구나 | `portfolio` |
| `src/app/(auth)/` — 로그인·가입·초대·비밀번호·영역 선택·관리자 로그인 | 비로그인 | `core` |
| `src/app/app/[company]/` — 대시보드·프로젝트·고객·캘린더·이력·알림·설정 | 업체 구성원 | 전 기능 |
| `src/app/portal/` | 고객 | `core` + 프로젝트 탭 기능 |
| `src/app/field/` | 시공팀 | `field`, `photos` |
| `src/app/admin/` | 플랫폼 관리자 | `admin` |
| `src/app/account/`, `auth/`, `api/`, `portfolio-preview/` | 탈퇴, 인증 콜백, 파일·헬스, 포트폴리오 미리보기 | — |

### 기능 모듈 (`src/features/<기능>/{components,server,lib,schema.ts}`)

- `core` — 인증·계정, 접근 판정, 프로젝트, 참여자, 고객 카드, 대시보드, 알림, 변경이력, 업체 설정
- `files` — 업로드 의도·완료 처리·다운로드
- `designs`·`materials`·`estimates`·`requests`·`photos`·`schedule` — 프로젝트 탭
- `field` — 시공팀 화면, `portfolio` — 공개 홈페이지·관리, `admin` — 사이트 관리 콘솔

### 손대기 전에 알아 둘 것

- 권한의 최종 판정은 DB(RLS·트리거)다. 앱 검사만 고치고 끝내지 않는다.
- 적용된 마이그레이션은 고치지 않는다. 항상 새 파일을 추가한다.
- `src/shared/contracts/database.types.ts` 는 생성 파일이다. 직접 고치지 말고 `npm run db:types`.
- 단위 테스트는 소스 옆 `*.test.ts(x)`. `tests/` 에는 setup, server-only 스텁, `e2e/`(Playwright)만 있다.
- 로컬 Supabase 는 없다. `db:push`·`db:test` 는 연결된 원격 개발 프로젝트를 대상으로 한다.
- 전체 검사: `npm run check` (정적 검사 + test + build).
