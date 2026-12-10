# SPEC — 인테리어 서포터 (기술 큰그림)

> 기준: 2026-12 소스 코드. 원본은 코드이며, 이 문서는 구조와 원칙을 요약한다. 다르면 코드가 맞다.
> 무엇을·왜는 `INTENT.md`. 세부 동작은 각 기능 폴더의 `server/`·`schema.ts` 와 `supabase/migrations/` 를 본다.

## 1. 한눈에 보기

```
브라우저 ──▶ Next.js (Vercel)
              ├─ proxy.ts      : CSP·보안 헤더, 세션 갱신 (권한 판단 안 함)
              ├─ Server Component : 조회 (사용자 세션으로 Supabase 호출)
              ├─ Server Action    : 쓰기 (zod 검증 → 접근 검사 → DB/RPC → ActionResult)
              └─ Route Handler    : 파일 다운로드·헬스·인증 콜백 등 6개
                       │
                       ▼
             Supabase (서울)
              ├─ Postgres : 테이블 36개 · RLS · 트리거 · RPC (권한의 최종 판정)
              ├─ Auth     : 이메일·비밀번호, 쿠키 세션
              └─ Storage  : project-files(비공개) · portfolio-public(공개)
```

핵심 결정:
- **권한의 원본은 DB다.** 앱은 화면·액션 입구에서 1차로 막고(존재 숨김 404), 실제 보호는 RLS·트리거·SECURITY DEFINER RPC 가 한다.
- **별도 API 서버가 없다.** 조회는 서버 컴포넌트, 쓰기는 서버 액션. 외부용 REST 는 만들지 않는다.
- **브라우저는 DB 에 직접 접근하지 않는다.** 브라우저용 Supabase 클라이언트는 서명 URL 업로드 전용.
- **삭제하지 않는다.** 업무 테이블에 DELETE 권한이 없고 `archived_at` 으로 보관한다.

## 2. 기술 스택

| 영역 | 선택 |
|---|---|
| 런타임 | Node 24, npm 11, ESM |
| 프레임워크 | Next.js 16 (App Router, `src/proxy.ts`), React 19 |
| 언어 | TypeScript strict (`noUncheckedIndexedAccess`), 경로 별칭 `@/*` |
| 백엔드 | Supabase — Postgres·Auth·Storage, `@supabase/ssr` 쿠키 세션 |
| 검증·폼 | zod 4, react-hook-form |
| UI | Tailwind CSS 4, shadcn(Base UI), lucide 아이콘, sonner 토스트, Pretendard 자체 호스팅(subset) |
| 다국어 | next-intl 4 — ko 기본·en, URL 접두어 없이 쿠키 `NEXT_LOCALE`, 시간대 Asia/Seoul 고정 |
| 날짜 | date-fns + @date-fns/tz (`src/shared/lib/dates.ts`) |
| 파일 처리 | sharp(서버 이미지 재인코딩·썸네일), exifr(촬영일), pdf.js(브라우저 PDF→PNG·미리보기) |
| 메일(선택) | Resend HTTP API — 키가 있을 때만 계정 안내 메일 |
| 테스트 | Vitest(jsdom) 121개 파일, Playwright E2E, pgTAP(DB) 18개 파일 |
| 정적 검사 | ESLint 9(next 규칙 + 구조 규칙), Prettier, `check:messages` |
| 배포 | Vercel(GitHub 연동, main 푸시 시 배포) + Supabase 클라우드 |

ESLint 가 강제하는 구조 규칙: 금지 패키지(상태관리·ORM·데이터 패칭·CSS-in-JS·다른 UI 키트 등), `any` 금지, `eval` 금지, `../../` 상대 import 금지, service_role 클라이언트 import 는 허용 목록 파일만.

## 3. 코드 구조

```
src/
  app/                 라우트 (화면·레이아웃·route handler)
  features/<기능>/      기능 단위 모듈
    components/        화면 조각 (클라이언트·서버 컴포넌트)
    server/            조회 함수, 서버 액션 ('use server'), 접근 검사
    lib/               순수 함수 (파싱·매핑·계산)
    schema.ts          zod 입력 스키마
    types.ts           기능 타입
  shared/
    contracts/         기능 간 계약 — 도메인 상수, 오류 코드, 라우트, 화면 레지스트리, 연동 인터페이스, DB 타입
    lib/               supabase 클라이언트 3종, 날짜·금액, 로거, 요청 제한, 액션 헬퍼
    ui/                공통 UI (shadcn 기반 + 상태 표시·시트·확인 대화상자·폼 부품)
  i18n/request.ts      로캘·메시지 로딩
  proxy.ts             요청 전처리
messages/{ko,en}/      네임스페이스 18개 JSON
supabase/migrations/   스키마 원본 (파일명 순서 적용, 이미 적용된 파일은 고치지 않음)
supabase/tests/        pgTAP
tests/                 Vitest 설정, Playwright E2E
scripts/               env 초기화, DB 타입 생성, 메시지 키 검사
```

기능 모듈:

| 모듈 | 책임 |
|---|---|
| `core` | 인증·계정, 접근 판정, 업체 대시보드, 프로젝트, 참여자·계정 발급, 고객 카드, 고객 홈·미리보기, 변경이력, 알림, 업체 설정 |
| `files` | 업로드 의도·완료 처리·다운로드 (공통 파일 파이프라인) |
| `designs` · `materials` · `estimates` | 도안(버전·비교 이미지·확정), 자재(리비전·확정), 견적(PDF 버전) |
| `requests` · `photos` · `schedule` | 고객 메모, 현장 사진·댓글, 일정·전체 캘린더 |
| `field` | 시공팀 현장·열람 탭 |
| `portfolio` | 공개 포트폴리오, 사례·메인 사진 관리 |
| `admin` | 사이트 관리 콘솔 |

기능 간 연결은 `src/shared/contracts/integration.ts` 의 인터페이스로만 한다 — 요약 제공자(개요·대시보드용 최근 항목, 다음 일정, 고객 홈 문서 영역)와 알림 대상 해석기. 각 기능이 구현하고 `core` 가 모아 쓴다.

## 4. 영역과 라우트

같은 도메인에서 경로로 영역을 나눈다. 페이지 78개.

| 영역 | 경로 | 사용자 | 페이지 수 |
|---|---|---|---|
| 공개 | `/`, `/terms`, `/privacy`, `/c/[slug]/…` | 누구나 | 5 |
| 인증 | `/login`, `/signup`, `/invite/[token]`, `/reset-password`, `/change-password`, `/select-area`, `/admin/login` | 비로그인·첫 로그인 | 7 |
| 업체 | `/app/[company]/…` (대시보드, 프로젝트·탭, 고객, 캘린더, 이력, 알림, 설정) | 업체 구성원 | 31 |
| 고객 | `/portal/…` (내 프로젝트, 프로젝트 탭) | 고객 참여자 | 17 |
| 시공팀 | `/field/…` (내 현장, 현장 탭, 사진) | 시공팀 참여자 | 8 |
| 사이트 관리 | `/admin/…` | 플랫폼 관리자 | 7 |
| 계정 | `/account/withdraw` | 로그인 사용자 | 1 |
| 포트폴리오 미리보기 | `/portfolio-preview/[company]/…` | 업체 구성원 | 2 |

Route handler: `/api/health`, `/api/files/[fileId]`(권한 재검사 후 60초 서명 URL 302), `/auth/confirm`(재설정 링크), `/c/[slug]/my`(방문자 관계별 이동), 고객 화면 미리보기 시작·종료.

- URL 은 `src/shared/contracts/routes.ts` 로만 만든다.
- 화면 ID·부모·깊이·영역은 `src/shared/contracts/screens.ts` 레지스트리가 원본이고, 테스트가 라우트·DB 열거형과의 일치를 검사한다.
- 프로젝트 화면은 업체(`/app/{업체}/projects/{id}/{탭}`)와 고객(`/portal/projects/{id}/{탭}`)이 같은 탭 구조를 가진다: 개요/홈, 도안, 자재, 메모, 사진, 일정, 견적, 설정.

## 5. 인증과 접근 제어

### 5.1 사용자와 역할

| 축 | 값 | 저장 |
|---|---|---|
| 업체 구성원 역할 | owner(1명) · manager · pm | `company_members` (승인된 업체만 유효) |
| 프로젝트 참여 역할 | pm · customer · field + 유효기간·회수 | `project_participants` |
| 추가 권한 | 고객 확정권, pm 프로젝트 생성 권한, pm 포트폴리오 단계(none·works·full) | 참여자·구성원 열 |
| 플랫폼 관리자 | 사이트 관리 | `platform_admins` |

편집자 = owner/manager, 또는 유효한 pm 참여자인 구성원. 한 계정이 여러 업체·여러 역할을 가질 수 있고, 둘 이상이면 영역 선택 화면을 거친다.

### 5.2 검사 흐름

1. `proxy.ts` — 세션 토큰 갱신만.
2. 페이지·레이아웃 — `getAccessContext`(로그인·첫 비밀번호 변경 강제), `requireCompanyStaff`, `requireProjectAccess(projectId, ['editor'|'customer'|'field'])`, `requirePlatformAdmin`. 실패하면 존재를 숨기고 404 (`src/features/core/server/access.ts`, `src/features/admin/server/guard.ts`).
3. 서버 액션 — 입력 zod 검증 → 같은 접근 검사 → 사용자 세션으로 DB 쓰기.
4. DB — RLS 헬퍼(`can_edit_project`, `can_view_as_customer`, `is_field_on` 등)와 트리거가 최종 판정. 시공팀은 테이블 대신 SECURITY DEFINER `field_*` RPC 로만 읽는다.

### 5.3 Supabase 클라이언트

| 팩토리 | 키 | 용도 |
|---|---|---|
| `createServerSupabase()` | anon + 사용자 쿠키 | 모든 조회·쓰기의 기본 |
| `createAdminSupabase()` | service_role | 계정 생성, 파일 완료 처리, 포트폴리오 공개 사본, 관리자 Auth 작업 — ESLint 허용 목록 파일만 |
| `createBrowserSupabase()` | anon | 서명 URL 업로드만 |

### 5.4 고객 화면 미리보기

편집자가 고객 화면을 열면 쿠키를 심고, 서버 클라이언트가 읽기 요청에 `x-customer-preview` 헤더를 붙인다. DB 는 "실제 편집자 + 읽기 전용"일 때만 그 요청을 고객 규칙으로 평가한다. 미리보기 중에는 입력 UI 를 숨긴다.

### 5.5 계정 수명

- 업체 셀프 가입 → 업체 `pending` → 승인 후 사용 (승인 UI 는 아직 없음).
- 고객·시공팀 계정은 편집자가 서버(service_role)에서 생성하고 72시간 임시 비밀번호를 한 번 보여 준다. 첫 로그인 때 변경 강제.
- 비밀번호 재설정은 메일 없이 관리자가 만든 1회용 링크(`/auth/confirm`).
- 탈퇴·익명화는 표시명·이메일을 지우고 Auth 를 차단하되 업무 기록은 남긴다.
- 로그인·가입·계정 발급에는 IP·이메일 기준 요청 제한(프로세스 메모리).

## 6. 데이터 계층

### 6.1 도메인과 테이블 (public 36개)

| 도메인 | 테이블 |
|---|---|
| 업체·계정 | `companies`, `company_members`, `company_settings`, `company_quotas`, `profiles`, `platform_admins`, `site_settings` |
| 프로젝트 | `projects`, `project_participants`, `project_field_settings`, `project_create_requests`, `invitations` |
| 고객 | `clients`, `client_projects` |
| 도안·자재·견적·확정 | `designs`, `design_versions`, `design_previews`, `materials`, `estimates`, `estimate_versions`, `confirmations` |
| 메모·사진·일정 | `requests`, `request_corrections`, `request_replies`, `photos`, `photo_comments`, `schedule_events` |
| 파일 | `files` |
| 기록·알림 | `audit_events`, `notifications`, `admin_audit_events` |
| 포트폴리오 | `company_portfolios`, `portfolio_works`, `portfolio_images`, `portfolio_main_photos`, `portfolio_access_requests` |

열거형 12개(역할, 상태, 공간, 공정, 파일 종류 등)는 `src/shared/contracts/domain.ts` 상수와 짝을 이룬다.

### 6.2 공통 데이터 규칙 (트리거로 강제)

| 규칙 | 방식 |
|---|---|
| 업체 격리 | 모든 업무 행에 `company_id`, 하위 행은 부모에서 강제 복사 |
| 낙관적 잠금 | `version` 정수 — 트리거가 수정마다 +1, 앱은 `baseVersion` 일치 조건으로 update, 0행이면 `VERSION_CONFLICT` |
| 멱등 생성 | 클라이언트가 폼을 열 때 UUID 를 만들어 `id` 로 보냄, 중복(23505)이면 기존 행을 성공으로 |
| 시스템 열 보호 | 작성자·생성 시각·업체 등은 트리거가 채우고 클라이언트 값 무시 |
| 원문 불변 | 메모 제목·원문, 확정 기록, 변경이력은 수정 불가 |
| 확정 무효화 | 도안 새 버전·자재 핵심 필드 변경 시 확정을 `needs_reconfirm` 으로 바꾸고 사유 기록 |
| 변경이력 | 대부분 업무 테이블에 `audit_row` 트리거 — 전후 값 기록 |
| 알림 | 앱이 만들지 않고 트리거가 `notify_participants` 로 생성. 행에는 대상 참조만, 열 때 현재 권한으로 재해석 |
| 보관 | DELETE 권한 없음, `archived_at`. 예외는 관리자 정리 RPC 2개 |

### 6.3 RPC

공개(anon) RPC 는 포트폴리오 조회 3개뿐. 나머지는 authenticated 대상이며 성격별로:
- 원자적 쓰기: 업체 생성, 확정·재확인, 견적 버전 생성, 파일 연결(`attach_file`), 계정 배정 등
- 집계·조회: 대시보드, 시공팀 현장(`field_*`), 사이트 관리(`admin_*`)
- 권한 판정 헬퍼: `private` 스키마 함수 — RLS 정책이 호출

### 6.4 스토리지

| 버킷 | 공개 | 내용 | 접근 |
|---|---|---|---|
| `project-files` | 비공개 | 도안·이미지·견적 PDF·사진·로고 | 정책 없음 → service_role 만. 다운로드는 `/api/files` 가 권한 검사 후 서명 URL |
| `portfolio-public` | 공개 | 포트폴리오용 WebP 사본(메타데이터 제거) | service_role 쓰기, 누구나 읽기 |

DB 타입은 `npm run db:types` 로 `src/shared/contracts/database.types.ts` 를 생성한다(커밋 대상).

## 7. 파일 파이프라인

```
① 브라우저 사전 검사 (확장자·크기)
② 업로드 의도 액션  : 권한·규격 확인 → files 행(pending) + 서명 업로드 URL
③ 브라우저 → Storage 직접 업로드
④ 완료 액션 (service_role) : 실제 바이트로 형식 판별, 이미지 sharp 재인코딩(EXIF 제거·촬영일 추출),
                              사진은 640px WebP 썸네일, 위장 파일은 rejected. 동시·재시도 안전
⑤ 업무 행에 연결 (attach_file RPC) : 같은 프로젝트·본인 업로드·종류 일치 검사
⑥ 다운로드 /api/files/{id} : 사용자 권한으로 재조회 → 60초 서명 URL 302, 실패는 모두 404
```

규격은 `FILE_RULES`(`src/shared/contracts/domain.ts`): 도안 원본 50MB(도면·3D·이미지·문서 형식), 이미지 20MB·4,000만 픽셀, 견적 PDF 20MB, 로고 1MB, 사진 한 번에 20장(동시 3개 업로드).

PDF 는 서버에서 처리하지 않는다. 비교 이미지 추출(긴 변 2400px PNG)과 견적 미리보기는 브라우저의 pdf.js 워커가 한다.

## 8. 공통 규약

- **액션 결과**: 모든 서버 액션은 `ActionResult<T>` = `{ ok: true, data } | { ok: false, error: { code, fieldErrors?, ref? } }` 를 돌려준다. 오류 코드는 `src/shared/contracts/errors.ts` 에 고정.
- **DB 오류 변환**: `mapDbError` 가 SQLSTATE·RPC 예외 메시지를 앱 오류 코드로 바꾼다(42501→FORBIDDEN, 23505→CONFLICT 등).
- **문구**: 모든 화면 문구는 메시지 키, ko·en 키 집합이 같아야 한다(`check:messages`).
- **날짜·금액**: `dates.ts`·`money.ts` 만 사용. 저장은 UTC, 표시는 KST, 일정은 달력 값(`date`/`time`).
- **화면 상태**: 로딩·빈 상태·오류(재시도)·필터 결과 없음을 구분. 360·768·1280px, 키보드 조작.
- **목록**: 페이지 크기 30, '더 보기'로 누적(최대 300).
- **로그**: JSON 한 줄 구조화 로그, 허용 필드만. 비밀·토큰·서명 URL 은 기록하지 않음. 사용자에게는 문의용 `ref` 만 보여 줌.

## 9. 보안

| 항목 | 내용 |
|---|---|
| 헤더 | 요청마다 nonce 를 쓰는 CSP(`strict-dynamic`, `frame-ancestors 'none'`), nosniff, `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy, COOP, 운영 HSTS |
| 세션 | Supabase Auth 쿠키, 서버는 매번 사용자 확인. 비밀번호 변경 시 다른 세션 종료 |
| 데이터 | 모든 public 테이블 RLS, anon 권한은 공개 포트폴리오 RPC 만, DELETE 권한 없음 |
| 비밀값 | service_role 키는 서버 전용 파일에서만, 번들 포함 금지. 비밀값은 `.env.local`·배포 환경변수에만 |
| 입력 | 모든 쓰기 서버 zod 검증, SQL 은 RPC·쿼리 빌더로만 |
| 파일 | 실제 바이트 검사, 이미지 재인코딩으로 메타데이터 제거, 다운로드마다 권한 재검사 |

## 10. 운영

| 항목 | 내용 |
|---|---|
| 환경변수 | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_ORIGIN`, `NEXT_PUBLIC_APP_NAME`, `LOG_LEVEL`, `SUPABASE_PROJECT_REF`(타입 생성), 선택: `MAIL_API_KEY`·`MAIL_FROM`, `TRUSTED_PROXY_HOPS` |
| 배포 | Vercel 이 GitHub main 을 자동 배포. 저장소에 Vercel 설정 파일은 없다(대시보드 관리) |
| DB 변경 | 새 마이그레이션 파일 추가 → `npm run db:push` → `npm run db:types` → 앱 배포 |
| 헬스 체크 | `/api/health` |
| 검사 | `npm run check` = lint → typecheck → format:check → check:messages → test → build. DB 는 `npm run db:test`, E2E 는 `npm run test:e2e` |

## 11. 알려진 불일치

| 항목 | 상태 |
|---|---|
| 업체 승인 | 가입 업체가 `pending` 으로 남고 승인 화면이 없다 (`set_company_status` 는 service_role 전용) |
| 용량 한도 | 관리자가 정하는 `site_settings`·`company_quotas` 가 업로드와 저장공간 화면에 적용되지 않는다 |
| 요청 제한 | 프로세스 메모리 기반이라 서버리스 다중 인스턴스에서 약하다 |
| Render 잔재 | `render.yaml` 과 일부 코드가 Render 단일 인스턴스를 전제로 한다. 실제 배포는 Vercel |
| 환경변수 목록 | `MAIL_*`·`TRUSTED_PROXY_HOPS` 가 `.env.example` 에 없다 |
| 남은 열 | `materials.unit_price`, `portfolio_works.consent_*`, `confirmations.snapshot` 은 앱에서 쓰지 않는다 |
| 링크 누락 | 약관·개인정보·탈퇴 화면으로 가는 링크가 UI 에 없다 |
| 시공팀 첫 화면 | 셸 홈은 `/field` 인데 로그인 후 이동은 `/field/photos` |
| 테스트 공백 | pgTAP 이 포트폴리오와 2026-11 이후 마이그레이션을 다루지 않는다 |
