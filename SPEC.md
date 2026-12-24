# SPEC — 인테리어 서포터 (기술 큰그림)

> 이 문서는 구조와 원칙을 요약한다. 코드·`INTENT.md` 와 어긋나면 임의로 판단하지 말고 사용자에게 물어본다.
> 무엇을·왜는 `INTENT.md`. 세부 동작은 각 기능 폴더의 `server/`·`schema.ts` 와 `supabase/migrations/` 를 본다.

## 1. 한눈에 보기

```
브라우저 ──▶ Next.js (Vercel)
              ├─ proxy.ts         : CSP·보안 헤더, 세션 갱신 (권한 판단 안 함)
              ├─ Server Component : 조회 (사용자 세션으로 Supabase 호출)
              ├─ Server Action    : 쓰기 (zod 검증 → 접근 검사 → DB/RPC → ActionResult)
              └─ Route Handler    : 파일 다운로드·헬스·인증 콜백 등 소수
                       │
                       ▼
             Supabase
              ├─ Postgres : RLS · 트리거 · RPC (권한의 최종 판정)
              ├─ Auth     : 이메일·비밀번호, 쿠키 세션
              └─ Storage  : project-files(비공개) · portfolio-public(공개)
```

핵심 결정:
- **권한의 원본은 DB다.** 앱은 화면·액션 입구에서 1차로 막고(존재 숨김 404), 실제 보호는 RLS·트리거·SECURITY DEFINER RPC 가 한다.
- **별도 API 서버가 없다.** 조회는 서버 컴포넌트, 쓰기는 서버 액션. 외부용 REST 는 만들지 않는다. 예외로 업로드 완료 처리는 Route Handler 다(서버 액션은 브라우저가 한 번에 하나씩만 보내 여러 장을 동시에 처리하지 못한다).
- **클라이언트 상태 관리가 없다.** 전역 스토어·클라이언트 데이터 패칭 라이브러리를 금지하고, 상태는 URL 검색 파라미터와 서버 재렌더로 다룬다(예: `requests/lib/list-params.ts`, `schedule/lib/view-params.ts`).
- **브라우저는 DB 에 직접 접근하지 않는다.** 브라우저용 Supabase 클라이언트는 서명 URL 업로드 전용.
- **삭제하지 않는다.** 업무 테이블에 DELETE 권한이 없고 `archived_at` 으로 보관한다.

## 2. 기술 스택

| 영역 | 선택 |
|---|---|
| 런타임 | Node 24, npm 11, ESM |
| 프레임워크 | Next.js 16 (App Router, `src/proxy.ts`), React 19 |
| 언어 | TypeScript 7.1 strict (`noUncheckedIndexedAccess`), 경로 별칭 `@/*` |
| 백엔드 | Supabase — Postgres·Auth·Storage, `@supabase/ssr` 쿠키 세션 |
| 검증·폼 | zod 4, react-hook-form |
| UI | Tailwind CSS 4, shadcn(Base UI), lucide 아이콘, sonner 토스트, Pretendard 자체 호스팅(subset) |
| 다국어 | next-intl 4 — ko 기본·en, URL 접두어 없이 쿠키 `NEXT_LOCALE`, 시간대 Asia/Seoul 고정 |
| 날짜 | date-fns + @date-fns/tz (`src/shared/lib/dates.ts`) |
| 파일 처리 | sharp(서버 이미지 재인코딩·썸네일), exifr(촬영일), pdf.js(브라우저 PDF→PNG·미리보기) |
| 메일(선택) | Resend HTTP API — 키가 있을 때만 계정 안내 메일 |
| 테스트 | Vitest(jsdom, 소스 옆 `*.test.ts(x)`), Playwright E2E(`tests/e2e`), pgTAP(`supabase/tests`) |
| 정적 검사 | oxlint(React·Next.js·접근성·TypeScript 규칙 + 구조 규칙, `oxlint.config.ts`), oxfmt(`.oxfmtrc.json`), `check:messages` |
| 배포 | Vercel(GitHub main 자동 배포) + Supabase 클라우드 |

oxlint 가 강제하는 구조 규칙(`oxlint.config.ts`): 금지 패키지(상태관리·ORM·데이터 패칭·CSS-in-JS·다른 UI 키트·`next/router`·next-auth·axios·moment 등), `any`·`eval` 금지, `../../` 상대 import 금지, service_role 클라이언트 import 는 허용 목록 파일만.

## 3. 코드 구조

```
src/
  app/                 라우트 (page·layout·loading·error·route handler)
  features/<기능>/      기능 단위 모듈
    components/        화면 조각
    server/            조회 함수, 서버 액션('use server'), 접근 검사
    lib/               순수 함수 (파싱·매핑·계산)
    schema.ts          zod 입력 스키마
  shared/
    contracts/         도메인 상수, 오류 코드, 라우트, 화면 레지스트리, 연동 타입, DB 타입
    lib/               supabase 클라이언트 3종, 날짜·금액, 로거, 요청 제한, 액션 헬퍼
    ui/                공통 UI (shadcn 기반 + 상태 표시·시트·확인 대화상자·폼 부품·오류 경계)
  i18n/request.ts      로캘·메시지 로딩
  proxy.ts             요청 전처리
messages/{ko,en}/      네임스페이스별 JSON
supabase/migrations/   스키마 원본 (파일명 순서 적용)
supabase/tests/        pgTAP
tests/                 Vitest setup·server-only 스텁, Playwright E2E
scripts/               env 초기화, DB 타입 생성, 메시지 키 검사
```

| 모듈 | 책임 |
|---|---|
| `core` | 인증·계정, 접근 판정, 업체 대시보드, 프로젝트, 참여자·계정 발급, 고객 카드, 고객 홈·미리보기, 변경이력, 알림, 업체 설정 |
| `files` | 업로드 의도·완료 처리·다운로드 (공통 파일 파이프라인) |
| `designs` · `materials` · `estimates` | 도안(버전·비교 이미지·확정), 자재(리비전·확정), 견적(PDF 버전) |
| `requests` · `photos` · `schedule` | 고객 메모, 현장 사진·댓글, 일정·전체 캘린더 |
| `field` · `portfolio` · `admin` | 시공팀 현장, 공개 포트폴리오·관리, 사이트 관리 콘솔 |

기능 간 연결: 요약 제공자(최근 항목·다음 일정·고객 홈 문서)와 알림 대상 해석기의 **모양**은 `src/shared/contracts/integration.ts` 가 정하고, 각 기능의 `server/summary.ts`·`server/notification-target.ts` 를 `core` 가 직접 import 해 모은다. 기능끼리 직접 import 하는 곳도 있다(예: 자재 → 도안 확정 로직, 일정 → 메모 액션 헬퍼).

## 4. 요청 처리 흐름

### 4.1 렌더링·캐시

- 모든 화면은 쿠키를 읽는 **동적 렌더링**이다. 데이터 캐시(`'use cache'`, `unstable_cache`)는 쓰지 않는다.
- React `cache()` 는 한 요청 안의 중복 조회(접근 컨텍스트 등)를 없애는 데만 쓴다.
- 업체 화면 메뉴의 숫자와 진행 중 프로젝트 목록은 기다리지 않는다. 레이아웃이 Promise 로 넘기고 `Suspense` 안에서 채운다. 접근 검사는 항상 기다린다.
- 쓰기가 성공하면 액션이 `routes.ts` 로 만든 경로를 `revalidatePath` 하고(업체·고객 양쪽), 클라이언트는 필요 시 `router.refresh()`. 여러 장을 잇달아 저장하는 `createPhoto` 는 예외로, 올리기가 모두 끝난 뒤 화면이 `router.refresh()` 를 한 번 부른다.

### 4.2 읽기와 쓰기

```
읽기  page.tsx (서버) → requireProjectAccess 등 접근 검사 → features/x/server/queries.ts
      → createServerSupabase() 로 조회(RLS 적용) → 컴포넌트 렌더

쓰기  클라이언트 폼 (react-hook-form, 열 때 UUID 생성)
      → 서버 액션: schema.safeParse → 접근 검사 → insert/update/RPC
      → 23505(같은 id 재시도)면 기존 행으로 성공 · 0행 update 면 원인 판별(VERSION_CONFLICT 등)
      → revalidatePath → ActionResult 반환 → 토스트 또는 폼 오류 표시
```

### 4.3 오류·로딩 경계

| 상황 | 처리 |
|---|---|
| 접근 실패·없는 자원 | `notFound()` → 404 화면 (권한 없음과 없음을 구분하지 않음) |
| 렌더 중 예외 | 구간별 `error.tsx`(`shared/ui/route-error.tsx`), digest 를 문의용 `ref` 로 표시 |
| 액션 실패 | throw 대신 `ActionResult` 의 오류 코드 |
| 로딩 | 구간별 `loading.tsx` 스켈레톤 |

## 5. 영역과 라우트

같은 도메인에서 경로로 영역을 나눈다.

| 영역 | 경로 | 사용자 |
|---|---|---|
| 공개 | `/`, `/terms`, `/privacy`, `/c/[slug]/…`(포트폴리오) | 누구나 |
| 인증 | `/login`, `/signup`, `/invite/[token]`, `/reset-password`, `/change-password`, `/select-area`, `/admin/login` | 비로그인·첫 로그인 |
| 업체 | `/app/[company]/…` — 대시보드, 프로젝트, 고객, 캘린더, 이력, 알림, 설정 | 업체 구성원 |
| 고객 | `/portal/…` — 내 프로젝트, 프로젝트 탭, 알림 | 고객 참여자 |
| 시공팀 | `/field/…` — 내 현장, 현장 탭, 사진, 알림 | 시공팀 참여자 |
| 사이트 관리 | `/admin/…` | 플랫폼 관리자 |
| 기타 | `/account/withdraw`, `/portfolio-preview/[company]/…` | 로그인 사용자, 업체 구성원 |

- 프로젝트 탭 — 업체: 개요·도안·자재·메모·사진·일정·견적·설정 / 고객: 홈·도안·자재·메모·사진·일정·견적 / 시공팀: 담당자가 켠 일정·도안·자재.
- Route handler: `/api/health`, `/api/files/[fileId]`, `/api/files/[fileId]/finalize`(업로드 완료 처리), `/auth/confirm`, `/c/[slug]/my`, 고객 화면 미리보기 시작·종료.
- URL 은 `src/shared/contracts/routes.ts` 로만 만든다. 화면 ID·부모·깊이·영역은 `src/shared/contracts/screens.ts` 가 원본이다.

## 6. 인증과 접근 제어

### 6.1 역할

| 축 | 값 | 저장 |
|---|---|---|
| 업체 구성원 | owner(1명) · manager · pm | `company_members` (승인된 업체만 유효) |
| 프로젝트 참여 | pm · customer · field + 유효기간·회수 | `project_participants` |
| 추가 권한 | 고객 확정권, pm 프로젝트 생성 권한, pm 포트폴리오 단계(none·works·full) | 참여자·구성원 열 |
| 플랫폼 관리자 | 사이트 관리 | `platform_admins` |

편집자 = owner/manager, 또는 유효한 pm 참여자인 구성원. 영역이 둘 이상이면 영역 선택 화면을 거친다.

### 6.2 검사 단계

1. `proxy.ts` — 세션 토큰 갱신, `x-pathname`·`x-nonce` 요청 헤더 주입. prefetch 요청과 정적 자원·`/api/health` 는 건너뛴다.
2. 페이지·레이아웃 — `getAccessContext`(로그인·첫 비밀번호 변경 강제), `requireCompanyStaff`, `requireProjectAccess(projectId, ['editor'|'customer'|'field'])`, `requirePlatformAdmin` (`src/features/core/server/access.ts`, `src/features/admin/server/guard.ts`).
3. 서버 액션 — 입력 검증 → 같은 접근 검사 → 사용자 세션으로 쓰기.
4. DB — RLS 헬퍼(`can_edit_project`, `can_view_as_customer`, `is_field_on` 등)와 트리거가 최종 판정. 시공팀은 테이블 대신 SECURITY DEFINER `field_*` RPC 로만 읽는다.

### 6.3 Supabase 클라이언트

| 팩토리 | 키 | 용도 |
|---|---|---|
| `createServerSupabase()` | anon + 사용자 쿠키 | 모든 조회·쓰기의 기본. 요청 타임아웃 10초 |
| `createAdminSupabase()` | service_role | 계정 생성·관리자 Auth 작업, 파일 완료 처리, 다운로드 서명 URL, 포트폴리오 공개 사본, 초대 토큰 조회 — oxlint 허용 목록 파일만 |
| `createBrowserSupabase()` | anon | 서명 URL 업로드만 |

### 6.4 고객 화면 미리보기

편집자가 미리보기를 시작하면 쿠키가 심어진다. 서버 클라이언트는 `x-pathname` 이 그 프로젝트의 `/portal/projects/{id}` 이고 서버 액션 요청이 아닐 때만 `x-customer-preview` 헤더를 붙인다. DB 는 "실제 편집자 + 읽기 전용"일 때만 그 요청을 고객 규칙으로 평가한다.

### 6.5 계정 수명

- 업체 셀프 가입 → 업체 `pending` → 승인 후 사용.
- 고객·시공팀 계정은 편집자가 서버에서 생성, 72시간 임시 비밀번호를 한 번 보여 주고 첫 로그인 때 변경 강제.
- 비밀번호 재설정은 메일 없이 관리자가 만든 1회용 링크(`/auth/confirm`).
- 탈퇴·익명화는 표시명·이메일을 지우고 Auth 를 차단하되 업무 기록은 남긴다.
- 로그인·가입·계정 발급에 요청 제한(`src/shared/lib/rate-limit.ts`).

## 7. 데이터 계층

### 7.1 도메인

| 도메인 | 대표 테이블 |
|---|---|
| 업체·계정 | `companies`, `company_members`, `profiles` |
| 프로젝트 | `projects`, `project_participants` |
| 고객 | `clients` |
| 도안·자재·견적·확정 | `designs`·`design_versions`, `materials`, `estimates`·`estimate_versions`, `confirmations` |
| 메모·사진·일정 | `requests`, `photos`·`photo_comments`, `schedule_events` |
| 파일·기록·알림 | `files`, `audit_events`, `notifications` |
| 포트폴리오·사이트 관리 | `company_portfolios`·`portfolio_works`, `platform_admins`·`site_settings` |

열거형은 `src/shared/contracts/domain.ts` 상수와 짝을 이루고, 테스트가 일치를 검사한다.

### 7.2 공통 데이터 규칙 (트리거로 강제)

| 규칙 | 방식 |
|---|---|
| 업체 격리 | 모든 업무 행에 `company_id`, 하위 행은 부모에서 강제 복사 |
| 낙관적 잠금 | `version` — 트리거가 수정마다 +1, 앱은 `baseVersion` 일치 조건으로 update |
| 멱등 생성 | 클라이언트 UUID 를 `id` 로, 중복이면 기존 행을 성공으로 |
| 시스템 열 보호 | 작성자·생성 시각·업체 등은 트리거가 채우고 클라이언트 값 무시 |
| 원문 불변 | 메모 원문, 확정 기록, 변경이력은 수정 불가 |
| 확정 무효화 | 도안 새 버전·자재 핵심 필드 변경 시 `needs_reconfirm` 과 사유 기록 |
| 변경이력 | 업무 테이블에 `audit_row` 트리거 — 전후 값 기록 |
| 알림 | 트리거가 `notify_participants` 로 생성. 행에는 대상 참조만, 열 때 현재 권한으로 재해석 |
| 보관 | DELETE 권한 없음, `archived_at`. 예외는 관리자 정리 RPC |

### 7.3 RPC·스토리지

- 공개(anon) RPC 는 포트폴리오 조회용뿐. 나머지는 authenticated 대상: 원자적 쓰기(업체 생성, 확정, 견적 버전, 계정 배정 등), 집계(대시보드, `field_*`, `admin_*`), RLS 가 부르는 `private` 스키마 판정 함수.
- `project-files`(비공개): 업무 파일. 스토리지 정책 없이 service_role 만 접근하고, 다운로드는 `/api/files` 가 권한 검사 후 서명 URL 을 준다.
- `portfolio-public`(공개): 포트폴리오용 WebP 사본(메타데이터 제거).

## 8. 파일 파이프라인

```
① 브라우저 사전 검사 (확장자·크기)
② 업로드 의도 액션 : 권한·규격 확인 → files 행(pending) + 서명 업로드 URL
③ 브라우저 → Storage 직접 업로드
④ 완료 처리 POST /api/files/{id}/finalize (service_role) : 실제 바이트로 형식 판별, 이미지 sharp 재인코딩(EXIF 제거·촬영일 추출),
                             변환본(목록용 640px·화면용 1600px WebP) 생성, 위장 파일은 rejected. 동시·재시도 안전
⑤ 업무 행 insert(또는 create RPC) : DB 트리거가 파일을 연결하며 ready 상태·미연결·같은 프로젝트·
                                   종류·업로더 본인을 검사 (private.attach_file)
⑥ 다운로드 /api/files/{id} : 사용자 권한으로 재조회 → 60초 서명 URL 302, 권한·상태 실패는 모두 404(서명 실패만 500)
```

- 변환본은 `derived_from` 으로 원본을 가리키는 `files` 행이다(`photo_thumb`·`image_thumb`·`image_view`). 화면은 `routes.file(id, { size: 'thumb' | 'view' })` 로 요청하고, 변환본이 없으면 원본을 준다. 크게 보기·내려받기는 원본이다. 도안·자재·사진 목록은 서버가 `signImages` 로 60초 서명 URL 을 한 번에 만들어 `FileImage` 에 넘기고(사용자 권한으로 조회되는 파일만), 만료·실패하거나 1.5초를 넘기면 `/api/files` 로 다시 받는다. 기존 이미지는 `scripts/backfill-image-variants.mjs` 로 채운다.
- 규격은 `FILE_RULES`·관련 상수(`src/shared/contracts/domain.ts`).
- PDF 는 서버에서 처리하지 않는다. 비교 이미지 추출과 견적 미리보기는 브라우저 pdf.js 가 한다.
- 파일의 열람 권한은 소유 행을 따른다: `private.can_view_owner` 가 `private.row_visible_<테이블>` 함수를 동적으로 찾아 호출한다.

## 9. 공통 규약

- **액션 결과**: `ActionResult<T>` = `{ ok: true, data } | { ok: false, error: { code, fieldErrors?, ref? } }`. 오류 코드는 `src/shared/contracts/errors.ts` 에 고정, DB 오류는 `mapDbError` 로 변환.
- **문구**: 모든 화면 문구는 메시지 키, ko·en 키 집합이 같아야 한다.
- **날짜·금액**: `dates.ts`·`money.ts` 만. 저장은 UTC, 표시는 KST, 일정은 달력 값(`date`/`time`).
- **화면**: 최상위 `<main data-screen-id>`, 로딩·빈 상태·오류·필터 결과 없음을 구분, 360·768·1280px, 키보드 조작.
- **로그**: JSON 한 줄 구조화 로그, 허용 필드만. 비밀·토큰·서명 URL 은 기록하지 않는다.

## 10. 확장 체크리스트

| 추가할 것 | 할 일 |
|---|---|
| 새 화면 | `routes.ts` 에 URL, `screens.ts` 에 등록, page 최상위 `<main data-screen-id>` (레지스트리 테스트가 강제), 접근 검사 첫 줄 |
| 새 문구 | `messages/ko`·`messages/en` 같은 키로 추가. 새 네임스페이스는 `src/i18n/request.ts` 의 `NAMESPACES` 에도 등록 (`check:messages`) |
| 새 액션 | `schema.ts` 에 zod 스키마, `server/actions.ts` 에서 검증 → 접근 검사 → 쓰기 → `revalidatePath` → `ActionResult`. 정상·예외·권한 거부 테스트 |
| 새 테이블 | 새 마이그레이션 파일(적용된 파일은 고치지 않음): RLS 정책, `company_id` 복사·`version`·`audit_row` 트리거, 열거형은 `domain.ts` 와 짝. 파일을 가지면 `private.row_visible_<테이블>` 정의. pgTAP 테스트, `npm run db:types` |
| 새 기능 모듈 | `src/features/<이름>/{components,server,lib,schema.ts}`, 다른 기능에 요약·알림을 주면 `integration.ts` 모양을 따르고 `core` 에 연결 |

## 11. 개발·운영

| 항목 | 내용 |
|---|---|
| 로컬 개발 | 로컬 Supabase 는 쓰지 않는다. 연결된 개발 프로젝트에 `db:push`·`db:test`. `seed.sql` 은 개발 DB 전용(`app.seed_password` 필요). 실행 방법은 README |
| 환경변수 | 목록은 `.env.example`. 서버 비밀값은 `SUPABASE_SERVICE_ROLE_KEY` |
| 배포 | Vercel 이 main 을 자동 배포. Vercel 설정은 대시보드에서 관리(저장소에 설정 파일 없음) |
| DB 변경 순서 | 마이그레이션 추가 → `db:push` → `db:types` → 앱 배포 |
| 검사 | `npm run check` = lint → typecheck → format:check → check:messages → test → build. DB 는 `db:test`, E2E 는 `test:e2e` |
| 보안 헤더 | 요청마다 nonce CSP(`strict-dynamic`, `frame-ancestors 'none'`), nosniff, `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy, COOP, 운영 HSTS |
| 세션 | Supabase Auth 쿠키, 서버는 매번 사용자 확인, 비밀번호 변경 시 다른 세션 종료 |

## 12. 알려진 불일치

| 항목 | 상태 |
|---|---|
| DB 타입 | `database.types.ts` 는 10/27 임시 생성본에 이후 변경을 수동 편집해 둔 상태라 실제 DB 와 어긋날 수 있다. `npm run db:types` 로 다시 생성해야 한다 |
| 업체 승인 | 가입 업체가 `pending` 으로 남고 승인 수단이 없다(`set_company_status` 는 service_role 전용) |
| 용량 한도 | 관리자가 정하는 `site_settings`·`company_quotas` 가 업로드와 저장공간 화면에 적용되지 않는다 |
| 요청 제한 | 프로세스 메모리 기반이라 서버리스 다중 인스턴스에서 약하다 |
| Render 잔재 | `render.yaml`·`.env.example`·일부 코드가 Render 단일 인스턴스를 전제로 한다 |
| 환경변수 목록 | `MAIL_*`·`TRUSTED_PROXY_HOPS` 가 `.env.example` 에 없다 |
| service_role 우회 | `core/server/invitation-queries.ts` 가 `eslint-disable` 로 허용 목록을 우회한다 |
| 남은 열 | `materials.unit_price`, `portfolio_works.consent_*`, `confirmations.snapshot` 은 앱에서 쓰지 않는다 |
| 테스트 공백 | pgTAP 이 포트폴리오와 2026-11 이후 마이그레이션을 다루지 않는다 |
