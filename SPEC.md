# SPEC — 인테리어 서포터 (코드 기준 명세)

> 기준: 2026-12-10 소스 코드. 이 문서는 코드를 역공학해 정리한 것이며, **코드가 유일한 원본(SOT)** 이다. 코드와 이 문서가 다르면 코드가 맞고 이 문서를 고친다.
> 제품의 목적·정책·요구사항(왜·무엇을)은 `INTENT.md`, 구현(어떻게)은 이 문서.
> 표기: 경로는 저장소 루트 기준. 코드로 직접 확인하지 못하고 미루어 짐작한 내용은 "(추정)". `POL-xxx`·`REQ-xxx` 는 `INTENT.md` 의 번호, 화면 ID(`PM-03` 등)는 `src/shared/contracts/screens.ts`.

## 목차

1. 시스템 — 스택, 요청 처리·보안 헤더, 영역과 라우트, 접근 검사, 환경변수·클라이언트·배포, API 라우트
2. 계정·업체·프로젝트·관리 기능 — 계정·인증, 업체 대시보드·프로젝트, 참여자·초대, 고객 카드, 고객 홈·미리보기, 변경이력, 알림, 업체 설정, 사이트 관리, 포트폴리오, 시공팀 영역
3. 업무 기능 — 공통 규칙, 파일 파이프라인, 도안, 자재, 견적, 확정, 요청, 사진, 일정, 연동 등록부
4. 데이터 계층 — 테이블, 열거형, 함수·RPC, 트리거, 접근 정책(RLS)·스토리지, 알림 생성 규칙, DB 테스트
5. 공통 규약·테스트
6. 코드 기준 불일치·미완 항목

## 1. 시스템

### 시스템·스택

#### 런타임·주요 패키지 (`package.json`)

| 항목 | 값 |
|---|---|
| 패키지 이름 | `interior-supporter` 1.0.0, `"type": "module"`, private |
| Node | `engines.node: ">=24 <25"`, `packageManager: npm@11` |
| 프레임워크 | `next` 16.4.6, `react`/`react-dom` 19.3.1 |
| Supabase | `@supabase/ssr` ^0.12.7, `@supabase/supabase-js` ^2.117.2, CLI `supabase` ^2.120.0 (dev) |
| i18n | `next-intl` ^4.14.9 |
| 폼·검증 | `react-hook-form` ^7.89.0, `@hookform/resolvers` ^5.9.1, `zod` ^4.6.5 |
| UI | `@base-ui/react` ^1.8.0, `shadcn` ^4.21.3, `tailwindcss` ^4.3.3 (+`@tailwindcss/postcss`, `tw-animate-css`), `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react` ^1.52.0, `sonner` ^2.0.8 (토스트) |
| 날짜 | `date-fns` ^4.4.0, `@date-fns/tz` ^1.5.0 |
| 파일 처리 | `sharp` ^0.35.5 (서버 외부 패키지), `exifr` ^7.1.3 (사진 EXIF), `pdfjs-dist` ^6.4.299 (PDF 미리보기) |
| 기타 | `server-only` |
| 테스트 | `vitest` ^5.0.3 + `jsdom` + `@testing-library/*`, `@playwright/test` ^1.63.0 |
| 정적 검사 | `eslint` ^9.39.5 + `eslint-config-next` 16.4.6, `typescript` ^5.9.3, `prettier` ^3.9.9 (+tailwind 플러그인) |

#### npm 스크립트 (`package.json`)

| 스크립트 | 명령 |
|---|---|
| `dev` / `build` / `start` | `next dev` / `next build` / `next start` |
| `lint` / `typecheck` | `eslint` / `tsc --noEmit` |
| `format` / `format:check` | `prettier --write .` / `prettier --check .` |
| `test` / `test:e2e` | `vitest run` / `playwright test` |
| `db:push` / `db:test` | `supabase db push` / `supabase test db --linked` |
| `db:types` | `node scripts/db-types.mjs` (`SUPABASE_PROJECT_REF` 사용) |
| `env:init` | `node scripts/init-env.mjs` |
| `check:messages` | `node scripts/check-messages.mjs` |
| `check` | lint → typecheck → format:check → check:messages → test → build 순차 실행 |

- `scripts/` 에는 `check-messages.mjs`, `db-types.mjs`, `init-env.mjs` 세 파일만 있다. `check:ownership`·`submit` 스크립트는 `package.json` 에 없다.

#### Next 설정 (`next.config.ts`)

- `createNextIntlPlugin('./src/i18n/request.ts')` 로 감싼다.
- `poweredByHeader: false`, `reactStrictMode: true`, `serverExternalPackages: ['sharp']`. 그 외 옵션 없음(이미지 원격 패턴·헤더·리다이렉트 설정 없음).

#### TypeScript (`tsconfig.json`)

- `strict`, `noUncheckedIndexedAccess`, `moduleResolution: bundler`, `allowJs: false`, `jsx: react-jsx`.
- 경로 별칭: `@/*` → `./src/*`. `supabase` 폴더는 제외.

#### ESLint 로 강제하는 구조 규칙 (`eslint.config.mjs`)

- 기반: `eslint-config-next/core-web-vitals` + `eslint-config-next/typescript`.
- 무시: `.next`, `node_modules`, `supabase`, `ai`, `docs`, `scripts`, `src/shared/contracts/database.types.ts` 등.
- 모든 `*.ts(x)`:
  - `@typescript-eslint/no-explicit-any: error`, `no-eval`/`no-implied-eval`/`no-new-func: error`.
  - `no-restricted-imports` 금지 패키지: `@supabase/auth-helpers-nextjs`, `axios`, `moment`, `dayjs`, `@prisma/client`, `drizzle-orm`, `redux`, `@reduxjs/toolkit`, `zustand`, `jotai`, `@tanstack/react-query`, `swr`, `styled-components`, `@emotion/*`, `@mui/material`, `@chakra-ui/react`, `antd`, `next-auth`, `firebase`, `@trpc/*`, `express`, `next/router`.
  - `@/shared/lib/supabase/admin` import 금지 (service_role 클라이언트).
  - 상대 경로 `../../*` import 금지 → `@/` 별칭 사용.
- 예외(admin import 허용) 파일: `src/shared/lib/supabase/admin.ts`, `src/features/core/server/auth-actions.ts`, `src/features/files/server/**/*.ts`, `src/features/admin/server/auth-admin.ts`, `src/features/portfolio/server/public-copy.ts`.

#### 테스트 설정

- `vitest.config.ts`: 환경 `jsdom`, setup `tests/setup.ts`, 대상 `src/**/*.test.{ts,tsx}` · `tests/unit/**/*.test.{ts,tsx}`, `server-only` 를 `tests/server-only.ts` 빈 모듈로 별칭, `passWithNoTests: true`.
- `playwright.config.ts`: `testDir: ./tests/e2e`, 직렬(`fullyParallel: false`), 재시도 0, `baseURL = APP_ORIGIN ?? http://localhost:3000`, 로캘 `ko-KR`·시간대 `Asia/Seoul`, 프로젝트 `desktop`(Desktop Chrome)·`mobile`(Pixel 7), `webServer: npm run dev`(기존 서버 재사용).

### 요청 처리·보안 헤더

#### 프록시 (`src/proxy.ts`, Next 16 의 middleware 대체)

처리 순서:
1. 요청마다 nonce 생성(`crypto.randomUUID()` → base64) 후 CSP 문자열 생성.
2. 요청 헤더에 `x-nonce`, `Content-Security-Policy`, `x-pathname`(경로+쿼리) 을 실어 `NextResponse.next` 로 전달. `x-pathname` 은 미로그인 시 로그인 `next` 값과 고객 미리보기 판정에 쓰인다(`src/features/core/server/access.ts`, `src/shared/lib/supabase/server.ts`).
3. `@supabase/ssr` `createServerClient` 로 쿠키 기반 세션을 만들고 `supabase.auth.getClaims()` 호출 → 만료 시 토큰 갱신 쿠키를 요청·응답 양쪽에 다시 기록.
4. **권한 판단·리다이렉트는 하지 않는다**. 모든 인증·접근 검사는 각 page/layout/action 에서 한다.
5. 응답에 CSP와 보안 헤더 설정, 운영(`NODE_ENV=production`)에서만 HSTS 추가.

CSP (`buildCsp`):

| 지시어 | 값 |
|---|---|
| `default-src` | `'self'` |
| `script-src` | `'self' 'nonce-…' 'strict-dynamic'` (+개발 시 `'unsafe-eval'`) |
| `style-src` | `'self' 'unsafe-inline'` |
| `img-src` | `'self' blob: data: <NEXT_PUBLIC_SUPABASE_URL>` |
| `font-src` | `'self'` |
| `connect-src` / `media-src` / `frame-src` | `'self' <SUPABASE_URL>` |
| `worker-src` | `'self' blob:` (pdfjs 워커) |
| `object-src` | `'none'` |
| `base-uri` / `form-action` | `'self'` |
| `frame-ancestors` | `'none'` |
| (운영만) | `upgrade-insecure-requests` |

기타 보안 헤더: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`, `Cross-Origin-Opener-Policy: same-origin`, 운영 시 `Strict-Transport-Security: max-age=63072000; includeSubDomains`.

matcher: `_next/static`, `_next/image`, `api/health`, `favicon.ico`, `fonts/`, 이미지·woff2 확장자 경로는 제외. 또 `next-router-prefetch` 헤더나 `purpose: prefetch` 헤더가 있는 요청(프리페치)도 제외.

#### i18n (`src/i18n/request.ts`)

- 로캘 `ko`·`en`, 기본 `ko`. URL 접두어 없이 쿠키 `NEXT_LOCALE` 로 결정(`toLocale`: `'en'` 이 아니면 모두 `ko`).
- 네임스페이스 18개를 요청마다 모두 로드: `common, auth, errors, projects, clients, history, notifications, settings, files, designs, materials, estimates, requests, photos, schedule, admin, field, portfolio` (`messages/<locale>/<ns>.json`).
- `timeZone: 'Asia/Seoul'` 고정.
- 루트 레이아웃은 `getLocale()` 로 `<html lang>` 을 정하고 `NextIntlClientProvider` 로 감싼다(`src/app/layout.tsx`).

#### 루트 공통 (`src/app/layout.tsx`, `src/app/manifest.ts`, `src/app/not-found.tsx`)

- 글꼴: Pretendard dynamic subset CSS(`./pretendard-subset.css`), 전역 `globals.css`, `NavigationProgress`(Suspense), `NoDrag`, `sonner` `Toaster`.
- 메타데이터 제목 템플릿 `%s · <appName>`, Apple 웹앱 설정.
- PWA manifest: 이름 `NEXT_PUBLIC_APP_NAME ?? '인테리어 서포터'`, `start_url: /select-area`, `display: standalone`, 아이콘 192/512/maskable.
- `not-found.tsx` = `SYS-404`, "홈으로" 버튼은 `/select-area`. 권한 없음과 없음 모두 이 화면(존재 숨김).
- 서버 로거(`src/shared/lib/logger.ts`): JSON 한 줄, `LOG_LEVEL` 이하 무시, 허용 필드만 기록, warn/error 는 `console.error`. 문의용 `newRef()` 10자 ID.

### 영역과 라우트

#### 경로 빌더 (`src/shared/contracts/routes.ts`)

- 앱 내 URL 문자열은 `routes` 객체로 만든다. 그룹: 최상위(landing·login(next)·signup·invite(token)·resetPassword·changePassword·selectArea·authConfirm), `app`, `portal`, `field`, `admin`, `portfolio`, `legal`, `withdraw`, `file(fileId, {download})`.
- `routes.app.project(company, project, tab='overview')` 는 항상 탭 경로(`/…/projects/<id>/<tab>`)를 만든다. `routes.portal.project(project, tab='home')` 도 동일.
- `routes.app.portfolioPreview` 는 `/portfolio-preview/<company>[/works/<id>]` (업무 셸 밖).
- `safeNext(next, fallback='/select-area')`: `/` 로 시작하고 `//`·`/\` 가 아닌 상대 경로만 허용(오픈 리다이렉트 방지).
- `src/features/portfolio/routes.ts` 의 `portfolioRoutes` 는 `routes` 를 감싼 별칭 + 공개 버킷 이미지 주소(`<SUPABASE_URL>/storage/v1/object/public/portfolio-public/…`).

#### 화면 레지스트리 (`src/shared/contracts/screens.ts`)

- `SCREENS` 배열: `id, parent, depth(0~4), area, route, owner, reqs, status, titleKey`. 각 page 의 최상위 `<main data-screen-id>` 와 대응.
- 탭 상수: `PROJECT_TABS = overview, designs, materials, requests, photos, schedule, estimates, settings`, `PORTAL_TABS = home, designs, materials, requests, photos, schedule, estimates`, `FIELD_TABS = schedule, designs, materials`.
- `FW-03`(`/field/photos?upload=1`) 은 `status: 'state'`(화면 상태). `SYS-403`·`SYS-404` 는 시스템 화면.
- `EXCLUDED_SCREENS` 에 만들지 않는 화면 이름 목록이 있다(업체 총관리자 콘솔, 요금제·결제 등).

#### 접근 검사를 하는 레이아웃

| 레이아웃 | 검사 | 실패 시 |
|---|---|---|
| `src/app/(auth)/layout.tsx` | 없음 (로고 + 폭 제한 틀) | — |
| `src/app/(public)/c/[slug]/layout.tsx` | `getPublicPortfolio(slug)` 결과 존재 | 404 |
| `src/app/admin/(console)/layout.tsx` | `requirePlatformAdmin()` → `getAccessContext()` | 비로그인 `/admin/login`, 비관리자 404 |
| `src/app/app/[company]/layout.tsx` | `requireCompanyStaff(company)` (+사이드바 데이터) | 비로그인 로그인, 비소속 404 |
| `src/app/app/[company]/settings/layout.tsx` | `requireCompanyStaff(company)` | 404 |
| `src/app/app/[company]/projects/[project]/layout.tsx` | `requireCompanyStaff` + `requireProjectAccess(id, ['editor'])` + 업체 id 일치 + `getProject` | 404 |
| `src/app/portal/layout.tsx` | `getAccessContext()` 후 `areas` 에 `portal` 이 있거나 고객 미리보기 쿠키가 있어야 함 | 404 |
| `src/app/portal/projects/[project]/layout.tsx` | `requireProjectAccess(id, ['customer'])` (미리보기 포함) | 404 |
| `src/app/field/layout.tsx` | `getAccessContext()` 후 `areas` 에 `field` | 404 |
| `src/app/field/sites/[project]/layout.tsx` | `requireProjectAccess(id, ['field'])` + `getFieldSite` | 404 |
| `src/app/portfolio-preview/[company]/layout.tsx` | `requireCompanyStaff(company)` + `getPortfolioPreview` | 404 |

#### 페이지 목록 (78개)

표기: "검사"는 해당 page 자체가 하는 검사이며, 위 레이아웃 검사가 먼저 적용된다. `requireEditorIn(company, project)` = `requireProjectAccess(project, ['editor'])` + `access.companySlug !== company` 이면 404, `requireCustomerOf(project)` = `requireProjectAccess(project, ['customer'])` (`src/features/designs/server/access.ts`). `requireFieldTab(project, tab)` = field 접근 + 담당자가 켠 탭인지 확인, 아니면 404 (`src/features/field/server/guard.ts`).

##### 공개 (`src/app/(public)`) — 로그인 불필요

| URL | 화면 ID | 검사 | 내용 |
|---|---|---|---|
| `/` | PUB-01 | 없음 | 공개 랜딩(DB 조회 없음) |
| `/terms` | PUB-02 | 없음 | 이용약관 |
| `/privacy` | PUB-03 | 없음 | 개인정보처리방침 |
| `/c/[slug]` | PUB-10 | 레이아웃 + 데이터 없으면 404 | 업체 공개 포트폴리오: 머리·대표 사례 슬라이드·사례 목록(공개 RPC만) |
| `/c/[slug]/works/[workId]` | PUB-11 | 사례 없으면 404 | 공개 사례 상세: 평·주·완공, 비포/애프터, 공간 탭 사진, 상담 띠 |

##### 인증 (`src/app/(auth)`)

| URL | 화면 ID | 검사 | 내용 |
|---|---|---|---|
| `/login` | AUTH-01 | 없음 (`next` 는 `safeNext`) | 로그인 폼, `loggedOut`·`reset` 안내, 가입 링크 |
| `/signup` | AUTH-02 | 없음 | 업체 셀프 가입 |
| `/invite/[token]` | AUTH-03 | 토큰 미리보기(만료·폐기·없음 → INVITE_INVALID, 사용됨 → INVITE_USED), `loadAccessContext()` 로 현재 로그인 이메일 표시 | 초대 수락(PM·관리자 또는 고객·시공팀 역할 표시) |
| `/reset-password` | AUTH-04 | 없음 | 비밀번호 재설정(관리자가 만든 1회용 링크 → `/auth/confirm` → 여기) |
| `/change-password` | AUTH-06 | `getSessionUserId()` 없으면 로그인, 이미 `ready` 면 `/select-area` (일부러 `getAccessContext` 를 부르지 않음) | 임시 비밀번호 첫 로그인 후 비밀번호 변경 |
| `/select-area` | AUTH-05 | `getAccessContext()` | 영역 선택. 선택지(업체 소속 수 + 고객 + 시공팀)가 1개면 바로 이동(업체 → `/app/<slug>`, 고객 → `/portal/projects`, 시공팀 → `/field/photos`). PM 업체만 여럿이고 마지막 업체 쿠키(`LAST_COMPANY_COOKIE`)가 맞으면 그 업체로. `?reset`·`?stay` 면 머문다. 승인 대기·정지 업체 안내(`loadInactiveCompanies` → RPC `my_inactive_companies`) |
| `/admin/login` | ADM-00 | 없음 | 사이트 관리자 로그인(일반 로그인 폼, 끝나면 `/admin`) |

##### 계정

| URL | 화면 ID | 검사 | 내용 |
|---|---|---|---|
| `/account/withdraw` | ACC-01 | `getSessionUserId()` 없으면 로그인(next=/account/withdraw) | 본인 탈퇴 |

##### 업체 업무 영역 `/app` (업체 구성원)

| URL | 화면 ID | 검사 | 내용 |
|---|---|---|---|
| `/app` | — | 없음 | `/select-area` 로 redirect |
| `/app/[company]` | PM-00 | `requireCompanyStaff` | 업체 대시보드(오늘 확인할 일·진행 중 프로젝트·이번 주 일정·최근 사진) |
| `/app/[company]/projects` | PM-01 | `requireCompanyStaff` | 프로젝트 목록·검색·상태 필터·요약·생성 시트. role=pm 이면 제목이 "내 담당" |
| `/app/[company]/projects/[project]` | (PM-02) | — | `…/overview` 로 redirect |
| `…/projects/[project]/overview` | PM-03 | `requireProjectAccess(['editor'])` | 개요 + 고객 홈 미리보기·편집, 현재 공정·최근 업데이트·다음 일정 |
| `…/projects/[project]/designs` | PM-04 | `requireEditorIn` | 도안 목록(진행/보관함은 query 상태) |
| `…/projects/[project]/designs/[designId]` | PM-14 | `requireEditorIn` | 도안 상세(버전·비교·확정 상태) |
| `…/projects/[project]/materials` | PM-05 | `requireEditorIn` | 자재 목록(필터·보관함·더 보기) |
| `…/projects/[project]/materials/[materialId]` | PM-15 | `requireEditorIn` | 자재 상세 |
| `…/projects/[project]/materials/[materialId]/edit` | PM-22 | `requireEditorIn` | 자재 수정 전용 전체 화면 |
| `…/projects/[project]/requests` | PM-06 | `requireProjectAccess(['editor'])` + slug 일치 | 요청 목록 |
| `…/projects/[project]/requests/[requestId]` | PM-16 | 동일 + UUID 검사 + 상세 없으면 404 | 요청 상세: 원문·정정·답변 등록·상태 변경·보관 |
| `…/projects/[project]/photos` | PM-07 | 동일 | 사진 목록 + 다중 업로드 |
| `…/projects/[project]/photos/[photoId]` | PM-17 | 동일 + UUID + 존재 | 사진 상세: 정보 수정·공개·보관 |
| `…/projects/[project]/schedule` | PM-08 | 동일 | 프로젝트 일정(월간·타임라인·모바일 주간) |
| `…/projects/[project]/schedule/[eventId]` | PM-18 | 동일 + UUID + 존재 | 일정 상세(`?mode=edit` 수정 시트, 보관, 관련 항목) |
| `…/projects/[project]/estimates` | PM-09 | `requireEditorIn` | 견적 목록 |
| `…/projects/[project]/estimates/[estimateId]` | PM-19 | `requireEditorIn` | 견적 상세(`?v=N` 버전) |
| `…/projects/[project]/settings` | PM-10 | `requireProjectAccess(['editor'])` + 프로젝트 존재 | 기본 정보·공개, 참여자(pm 배정·고객·시공팀 계정·기간·회수·확정권), 시공팀 공개 탭, 보관 |
| `/app/[company]/clients` | PM-20 | `requireCompanyStaff` | 고객 관리 목록 |
| `/app/[company]/clients/[clientId]` | PM-21 | `requireCompanyStaff` + UUID + 존재 | 고객 카드 상세, 관련 프로젝트 링크 |
| `/app/[company]/calendar` | PM-30 | `requireCompanyStaff` | 편집 가능한 모든 프로젝트 일정을 합친 전체 캘린더(`?month=YYYY-MM`) |
| `/app/[company]/history` | PM-40 | `requireCompanyStaff` | 변경이력(기간·프로젝트·대상 종류 필터) |
| `/app/[company]/history/[eventId]` | PM-41 | `requireCompanyStaff` + 존재 | 이력 상세(행위자·시각·전후 값, 수정 불가) |
| `/app/[company]/notifications` | PM-50 | `requireCompanyStaff` | 알림 목록 |
| `/app/[company]/settings` | PM-60 | `requireCompanyStaff` (owner/manager 여부로 표시 분기) | 설정 분류 목록 |
| `/app/[company]/settings/company` | PM-61 | `requireCompanyStaff`, 설정 조회 실패 시 안내/404 | 업체 정보·로고(owner/manager) |
| `/app/[company]/settings/members` | PM-62 | `requireCompanyStaff`, owner 여부 분기 | 구성원: PM·관리자 초대, 지정·해제·제거, 재설정 링크, 담당자별 프로젝트 생성·포트폴리오 권한 단계 |
| `/app/[company]/settings/templates` | PM-63 | `requireCompanyStaff` | 새 프로젝트 고객 화면 기본 템플릿 |
| `/app/[company]/settings/storage` | PM-64 | `requireCompanyStaff` | 저장공간 사용량 |
| `/app/[company]/settings/portfolio` | PM-65 | `requireCompanyStaff` + 포트폴리오 권한 단계(없으면 404) | 포트폴리오 관리(전체 관리: 메인 사진·페이지 설정·시공 사례 탭) |
| `/portfolio-preview/[company]` | PM-65 (`data-state="preview"`) | 레이아웃 `requireCompanyStaff` | 공개 목록과 같은 모양의 미리보기(비공개 사례 포함, 배지) |
| `/portfolio-preview/[company]/works/[workId]` | PM-65 (`data-state="preview"`) | `requireCompanyStaff` + GUID + 존재 | 사례 상세 미리보기 |

##### 고객 영역 `/portal`

| URL | 화면 ID | 검사 | 내용 |
|---|---|---|---|
| `/portal` | — | 레이아웃 | `/portal/projects` 로 redirect |
| `/portal/projects` | CL-01 | `getAccessContext()` | 고객 참여 프로젝트 중 가장 최근 것의 홈으로 redirect, 없으면 빈 화면 |
| `/portal/projects/[project]` | (CL-02) | — | `…/home` 으로 redirect |
| `…/home` | CL-03 | `requireProjectAccess(['customer'])` + 존재 | 고객 프로젝트 홈(공사 진행·도안·최근 사진·다음 일정, 공개 항목만) |
| `…/designs` | CL-04 | `requireCustomerOf` | 공개 도안 목록(`?space=` 공간별) |
| `…/designs/[designId]` | CL-14 | `requireCustomerOf` | 공개 도안 현재 버전, 확정 |
| `…/materials` | CL-05 | `requireCustomerOf` | 공개 자재 목록 |
| `…/materials/[materialId]` | CL-15 | `requireCustomerOf` | 공개 자재 상세, 확정 |
| `…/requests` | CL-06 | `requireProjectAccess(['customer'])` | 메모(기본 대화창, `?view=list` 목록). 고객 본인 요청만 |
| `…/requests/[requestId]` | CL-16 | 동일 + UUID + 존재 | 요청 상세(원문·정정·답변, 작성자 정정 추가) |
| `…/photos` | CL-07 | `requireProjectAccess(['customer'])` | 공개 사진 목록(업로드 없음) |
| `…/photos/[photoId]` | CL-17 | 동일 + UUID + 공개·미보관 | 사진 상세·원본 다운로드 |
| `…/schedule` | CL-08 | `requireProjectAccess(['customer'])` | 공개 일정 |
| `…/schedule/[eventId]` | CL-18 | 동일 + UUID + 공개·미보관 | 일정 상세 |
| `…/estimates` | CL-09 | `requireCustomerOf` | 공개 버전이 있는 견적 목록 |
| `…/estimates/[estimateId]` | CL-19 | `requireCustomerOf` | 견적 상세(공개 버전만, `?v=N`) |
| `/portal/notifications` | CL-50 | 레이아웃 | 알림 |

##### 시공팀 영역 `/field`

| URL | 화면 ID | 검사 | 내용 |
|---|---|---|---|
| `/field` (`(home)`) | FW-00 | 레이아웃(`areas` 에 field) | 내 현장 카드 |
| `/field/sites/[project]` | — | `requireProjectAccess(['field'])` + 현장 존재 | 켜진 첫 탭으로, 없으면 `/field/photos?project=` 로 redirect |
| `/field/sites/[project]/schedule` | FW-04 | `requireFieldTab(…, 'schedule')` | 현장 일정(보기만) |
| `/field/sites/[project]/designs` | FW-05 | `requireFieldTab(…, 'designs')` | 확정 도안(보기만) |
| `/field/sites/[project]/materials` | FW-06 | `requireFieldTab(…, 'materials')` | 확정 자재(보기만) |
| `/field/photos` | FW-01 (+FW-03 `?upload=1`) | `getAccessContext()`, `?project` UUID 검사·선택 현장 권한(denied → 404), `requireProjectAccess(['field'])` | 현장 사진 목록·업로드 |
| `/field/photos/[photoId]?project=` | FW-02 | UUID 둘 다, 내 현장 목록 포함 여부, `requireProjectAccess(['field'])`, 존재·미보관 | 본인 사진만 공정·촬영일·설명 수정 |
| `/field/notifications` | FW-50 | 레이아웃 | 알림 |

##### 사이트 관리 `/admin` (플랫폼 관리자) — 모두 `src/app/admin/(console)/layout.tsx` 의 `requirePlatformAdmin()` 아래

| URL | 화면 ID | 검사 | 내용 |
|---|---|---|---|
| `/admin` (`(dashboard)`) | ADM-01 | 레이아웃 | 대시보드(승인·결정 대기 우선) |
| `/admin/companies` | ADM-02 | 레이아웃 | 업체 목록(`?q=`) |
| `/admin/companies/[companyId]` | ADM-03 | UUID + 존재 | 업체 상세: 소유자 변경·저장공간 한도·공개 홈페이지 |
| `/admin/users` | ADM-04 | 레이아웃 | 계정 관리(`?q=`) |
| `/admin/settings` | ADM-05 | 레이아웃 | 사이트 설정 |
| `/admin/cleanup` | ADM-06 | 레이아웃 | 자동 정리 |
| `/admin/audit` | ADM-07 | 레이아웃 | 관리 기록 |

### 접근 검사

모든 구현은 `src/features/core/server/access.ts` (계약 타입은 `src/shared/contracts/integration.ts`). 이 검사는 "1차 검사(조기 차단·존재 숨김)"이고 실제 데이터 보호는 RLS 가 한다. 모든 DB 조회는 사용자 세션 클라이언트(`createServerSupabase`)로 한다.

#### 역할

| 종류 | 값 | 출처 |
|---|---|---|
| 업체 구성원 역할 (`company_members.role`, `removed_at is null`) | `owner`, `manager`, `pm` | `MEMBER_ROLES` in `src/shared/contracts/domain.ts` |
| 프로젝트 참여 역할 (`project_participants.role`, `revoked_at is null`) | `pm`, `customer`, `field` (+`can_confirm`, `valid_from`/`valid_until`) | `PARTICIPANT_ROLES` in `src/shared/contracts/domain.ts` |
| 플랫폼 관리자 | RPC `is_platform_admin` 결과 | `src/features/admin/server/guard.ts` |
| 접근 결과 `ProjectAccess.as` | `editor`, `customer`, `field` (+`canConfirm`, `preview?`) | `src/shared/contracts/integration.ts` |

#### `loadAccessContext()` (요청당 1회, React `cache`)

1. `supabase.auth.getUser()` — 없으면 `null`.
2. 병렬 조회: `profiles(display_name, locale)`, `company_members(company_id, role)`, `project_participants(project_id, company_id, role, can_confirm, valid_from, valid_until)`.
3. 소속 업체의 `companies(id, slug, name)` 조회 → `memberships[]`.
4. 참여는 오늘(KST, `todayKst`) 이 `valid_from~valid_until` 안(양 끝 포함, `isWithin`)인 것만 `participations[]`.
5. `areas`: 소속이 있으면 `app`, 고객 참여가 있으면 `portal`, 시공팀 참여가 있으면 `field`.

#### 주요 함수

| 함수 | 동작 |
|---|---|
| `getSessionUserId()` | 로그인 id 또는 null (화면 분기용) |
| `getAccessContext()` | 컨텍스트 없으면 `redirect(routes.login(x-pathname))`. 있으면 `loadFirstLoginState` 가 `ready` 가 아닐 때(`must_change`/`expired`) `/change-password` 로 redirect |
| `loadProjectBrief(id)` | UUID 검사 후 SECURITY DEFINER RPC `project_brief` 로 `id, company_id, name, site_address, is_public, archived_at` 1행 (시공팀은 `projects` 직접 조회 불가라서) |
| `decideProjectAccess(ctx, project, allowed)` | `allowed` 순서대로 첫 일치: **editor** = 그 업체 구성원이면서 (role owner/manager) 또는 (그 프로젝트 `pm` 참여) → `canConfirm:false`. **customer** = 그 프로젝트 고객 참여 + `is_public` + 미보관 → `canConfirm` 은 참여의 값. **field** = 시공팀 참여 + 미보관 |
| `findProjectAccess(id, allowed)` | 위 판정 + 업체 slug 조회. 실패 시 null (액션에서 `fail('NOT_FOUND')` 용) |
| `requireProjectAccess(id, allowed)` | `getAccessContext()` (미로그인 → 로그인) → `findProjectAccess`. 실패이고 `allowed` 에 customer 가 있으면 고객 미리보기(`findCustomerPreview`) 시도. 그래도 없으면 `notFound()` |
| `requireCompanyStaff(slug)` | `getAccessContext()` 후 slug(디코드·소문자 정규화, `normalizeSlug`/`findMembershipBySlug`)로 소속 찾기, 없으면 `notFound()`. `{companyId, role, slug(정규)}` 반환 |
| `isManagerRole(role)` | owner 또는 manager |
| `loadInactiveCompanies()` | RPC `my_inactive_companies` → 승인 대기·정지 업체 |

- 업체 `pm` 구성원은 `/app/[company]` 셸에는 들어가지만, 프로젝트 화면은 그 프로젝트의 `pm` 참여가 있어야 editor 가 된다(`decideProjectAccess`).

#### 고객 화면 미리보기 (`src/features/core/server/customer-preview.ts`, `src/shared/lib/supabase/server.ts`)

- 시작: `GET /app/[company]/projects/[project]/customer-preview` — editor 권한 + slug 일치 시 쿠키 `is_customer_preview=<projectId>`(httpOnly, sameSite lax, 운영 secure, 1시간) 설정 후 `/portal/projects/<id>/home` 으로.
- 인정 조건: 쿠키 값 = 요청 프로젝트, Server Action 요청(`next-action` 헤더)이 아님, 그 프로젝트 editor 권한 있음 → `{as:'customer', canConfirm:false, preview:true}`.
- `createServerSupabase()` 는 쿠키가 UUID이고 `x-pathname` 이 `/portal/projects/<같은 id>` 이며 액션이 아닐 때 Supabase 요청에 `x-customer-preview: <id>` 헤더를 붙인다(DB 측에서 고객 규칙으로 조회하도록 — 마이그레이션 `20261029000200_a_customer_preview.sql`).
- `/portal` 레이아웃은 고객 역할이 없어도 미리보기 쿠키가 있으면 셸을 연다.
- 종료: `GET /portal/preview-exit?project=` — 쿠키 삭제 후 editor 면 프로젝트 개요, 아니면 `/`.

#### 사이트 관리자 (`src/features/admin/server/guard.ts`)

- `isPlatformAdmin()` = 로그인 + RPC `is_platform_admin` 이 `true`.
- `requirePlatformAdmin()` (화면용): 비로그인 → `/admin/login`, 비관리자 → `notFound()`.
- 관리자 액션(`src/features/admin/server/actions.ts`)은 `isPlatformAdmin()` 이 아니면 `fail('FORBIDDEN')`. 실제 보호는 관리자 RPC 안의 `private.require_platform_admin()`.

#### Server Action 쪽 패턴

- `'use server'` 파일 25개(`src/features/*/server/*actions.ts`). 사용 빈도: `requireProjectAccess(` 35회, `loadAccessContext(` 20회, `findProjectAccess(` 12회, `getAccessContext(` 9회 (grep 집계).
- 예: 사진 액션은 `requireProjectAccess(projectId, ['editor','field'])` (`src/features/photos/server/actions.ts`).
- 공통 도우미(`src/shared/lib/action.ts`): `parseInput(zod)` → 실패 시 `VALIDATION_FAILED` + `fieldErrors`, `dbFail` → `mapDbError` 코드 + ref 로그, `formToObject`.
- 요청 제한(`src/shared/lib/rate-limit.ts`): 프로세스 메모리 Map(최대 1만 키) 슬라이딩 로그. 사용처 `src/features/core/server/session-actions.ts`, `src/features/core/server/auth-actions.ts`. IP 는 `X-Forwarded-For` 오른쪽에서 `TRUSTED_PROXY_HOPS`(기본 1) 번째, 없으면 `x-real-ip`.

### 환경변수·클라이언트·배포

#### 환경변수

| 변수 | `.env.example` | 읽는 곳 | 용도 |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | 있음 | `src/proxy.ts`, `src/shared/lib/supabase/{server,browser,admin}.ts`, `src/features/portfolio/routes.ts`, `src/features/photos/components/PhotoUploadSheet.tsx` | Supabase 프로젝트 URL, CSP 허용 출처 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 있음 | `src/proxy.ts`, `src/shared/lib/supabase/{server,browser}.ts`, `PhotoUploadSheet.tsx` | 공개 키 |
| `SUPABASE_SERVICE_ROLE_KEY` | 있음 | `src/shared/lib/supabase/admin.ts` 만 | service_role (없으면 `createAdminSupabase` 가 throw) |
| `APP_ORIGIN` | 있음 | `src/features/core/server/auth-actions.ts`, `participant-actions.ts`, `src/features/admin/server/actions.ts` (기본 `http://localhost:3000`), `playwright.config.ts` | 재설정·초대 링크 절대 주소 |
| `NEXT_PUBLIC_APP_NAME` | 있음 | `src/app/manifest.ts` | PWA 이름 (화면 표시 이름은 메시지 `common.appName`) |
| `LOG_LEVEL` | 있음 | `src/shared/lib/logger.ts` | 로그 최소 수준(기본 info) |
| `NODE_VERSION` | 있음 | 코드에서 읽지 않음 (`render.yaml` 용) | — |
| `SUPABASE_PROJECT_REF` | 있음 | `scripts/db-types.mjs` | 타입 생성 |
| `SUPABASE_DB_PASSWORD` | 있음 | 코드에서 읽지 않음 (Supabase CLI 용, 추정) | — |
| `MAIL_API_KEY`, `MAIL_FROM` | **없음** | `src/features/core/server/mail.ts` | Resend API(`https://api.resend.com/emails`)로 계정 안내 메일. 둘 중 하나라도 없으면 `not_configured` |
| `TRUSTED_PROXY_HOPS` | **없음** | `src/shared/lib/rate-limit.ts` | XFF 신뢰 단계(1~10, 기본 1) |
| `NODE_ENV` | — | `src/proxy.ts`, `customer-preview/route.ts` | 개발 CSP·HSTS·쿠키 secure 분기 |

#### Supabase 클라이언트 팩토리

| 함수 | 파일 | 특징 |
|---|---|---|
| `createServerSupabase()` | `src/shared/lib/supabase/server.ts` | `server-only`. `@supabase/ssr` 쿠키 세션, 모든 fetch 10초 타임아웃, 미리보기 조건이면 `x-customer-preview` 헤더. Server Component 렌더 중 쿠키 쓰기 실패는 의도적으로 무시 |
| `createBrowserSupabase()` | `src/shared/lib/supabase/browser.ts` | `uploadToSignedUrl` 전용(테이블·RPC·auth 호출 금지) |
| `createAdminSupabase()` | `src/shared/lib/supabase/admin.ts` | `server-only`, service_role, 세션 저장·자동 갱신 끔, fetch 60초 타임아웃 |

admin 클라이언트를 실제로 import 하는 비테스트 파일:
- `src/features/core/server/auth-actions.ts`
- `src/features/core/server/invitation-queries.ts` (eslint 허용 목록에 없어 `eslint-disable-next-line no-restricted-imports` 로 우회, 초대 미리보기 한 곳)
- `src/features/files/server/download.ts`, `src/features/files/server/actions.ts`
- `src/features/admin/server/auth-admin.ts`
- `src/features/portfolio/server/public-copy.ts`

#### 배포

- 저장소에는 `vercel.json`·`.vercel`·`.github` 가 없다. Vercel 배포 설정은 코드에 드러나지 않는다(호출자 정보로는 Vercel GitHub 연동으로 배포 중).
- `render.yaml` 이 남아 있다: Render web 서비스 `interior-supporter`, `region: singapore`, `plan: free`, `branch: main`, `buildCommand: npm ci && npm run build`, `startCommand: npm run start`, `healthCheckPath: /api/health`, 환경변수 목록. `.env.example` 주석도 Render·`onrender.com` 을 운영 환경으로 적고 있다(현재 배포 실태와 다름).
- Render 전제로 쓰인 코드 흔적: `src/shared/lib/redirect.ts`(프록시 뒤 내부 주소 문제로 Location 을 상대 경로로), `src/shared/lib/rate-limit.ts`("Render 무료 단일 인스턴스 전제"), `src/app/api/health/route.ts`("Render 헬스 체크").

### API 라우트

모든 Route Handler 는 6개다.

| 경로 | 메서드 | 파일 | 동작 |
|---|---|---|---|
| `/api/health` | GET | `src/app/api/health/route.ts` | `force-dynamic`. DB 조회 없이 `{ok:true}` 200, `Cache-Control: no-store`. 프록시 matcher 에서 제외 |
| `/api/files/[fileId]` | GET | `src/app/api/files/[fileId]/route.ts` → `src/features/files/server/download.ts` `respondWithFile` | ① UUID 형식 아니면 404 ② 비로그인 404(리다이렉트 안 함) ③ 사용자 클라이언트로 `files` 행 조회(RLS 가 열람 판정), 오류·없음·`status !== 'ready'` 면 404 ④ PDF·PNG·JPEG·WebP 이고 `?download=1` 이 아니면 인라인, 그 외엔 `original_name` 으로 다운로드 ⑤ admin 클라이언트로 60초 서명 URL 생성, 실패 500 ⑥ 302 redirect. 모든 응답 `no-store` |
| `/auth/confirm` | GET | `src/app/auth/confirm/route.ts` | `token_hash` 와 `type=recovery` 필요. `supabase.auth.verifyOtp({type:'recovery'})` 성공 시 `safeNext(next, '/reset-password')` 로 303(no-store), 실패·누락 시 `/reset-password?error=invalid` 로 303 |
| `/c/[slug]/my` | GET | `src/app/(public)/c/[slug]/my/route.ts` | `force-dynamic`. slug 정규화 실패 시 `/`. RPC `portfolio_viewer` 로 관계 판정 → guest: `/login?next=/c/<slug>/my`, staff: `/app/<slug>`, customer: 첫 프로젝트 고객 홈, none: 자기 영역이 있으면 `/select-area`, 없으면 `/c/<slug>?my=none` (303). RPC 오류 시 guest 로 취급 (`src/features/portfolio/server/viewer-queries.ts`, `src/features/portfolio/lib/viewer.ts`) |
| `/app/[company]/projects/[project]/customer-preview` | GET | 해당 `route.ts` | editor 권한·slug 일치 확인 후 미리보기 쿠키 설정, 고객 홈으로 307. 실패 404 |
| `/portal/preview-exit` | GET | `src/app/portal/preview-exit/route.ts` | 미리보기 쿠키 삭제, editor 면 프로젝트 개요로, 아니면 `/` 로 307 |

- 리다이렉트는 `redirectPath(path, 303|307)` 로 상대 `Location` 만 쓴다. 사이트 밖 경로면 throw (`src/shared/lib/redirect.ts`).

## 2. 계정·업체·프로젝트·관리 기능

### 계정·인증

#### 화면

| ID | 경로 | 파일 | 요점 |
|---|---|---|---|
| PUB-01 | `/` | `src/app/(public)/page.tsx` | 공개 랜딩. DB 조회 없음. 가입·로그인 버튼 |
| AUTH-01 | `/login` | `src/app/(auth)/login/page.tsx` | `?next`(`safeNext` 로 정리), `?loggedOut=1`·`?reset=1` 안내 띠. "비밀번호를 잊었다면 업체 관리자에게 재설정 링크를 요청" 안내만 있고 셀프 재설정 메일은 없음 (`messages/ko/auth.json` `login.forgotHint`) |
| AUTH-02 | `/signup` | `src/app/(auth)/signup/page.tsx` | 업체 셀프 가입 폼 (`SignupForm`, `src/features/core/components/auth-forms.tsx`) |
| AUTH-03 | `/invite/[token]` | `src/app/(auth)/invite/[token]/page.tsx` | 초대 미리보기 → 로그인 상태면 [수락] 버튼, 아니면 신규 계정 폼 + "로그인 후 수락" 링크. 무효/만료/폐기는 같은 문구(`INVITE_INVALID`), 사용됨은 `INVITE_USED` |
| AUTH-04 | `/reset-password` | `src/app/(auth)/reset-password/page.tsx` | 재설정 링크 세션(10분 내 amr=otp/recovery)일 때만 폼 표시, 아니면 "링크가 유효하지 않음" |
| AUTH-06 | `/change-password` | `src/app/(auth)/change-password/page.tsx` | 임시 비밀번호 첫 로그인 후 새 비밀번호. `getAccessContext` 를 부르지 않음(그 함수가 이 화면으로 보내므로). 만료면 안내만 |
| AUTH-05 | `/select-area` | `src/app/(auth)/select-area/page.tsx` | 영역 선택. 아래 규칙 참조 |
| — | `/auth/confirm` (GET) | `src/app/auth/confirm/route.ts` | `token_hash`+`type=recovery` 만 받아 `verifyOtp` → `next`(기본 `/reset-password`)로 303, `Cache-Control: no-store`. 실패는 `/reset-password?error=invalid` |
| — | `/app` | `src/app/app/page.tsx` | `/select-area` 로 redirect |
| ACC-01 | `/account/withdraw` | `src/app/account/withdraw/page.tsx` | 본인 탈퇴 (사이트 관리 절 참조) |

인증 화면 공통 틀: `src/app/(auth)/layout.tsx` (로고 링크 + max-w-md 카드).

#### 서버 액션 (`src/features/core/server/session-actions.ts` — 사용자 세션 클라이언트만)

| 액션 | 입력(zod, `src/features/core/schema.ts`) | 권한 | 효과 | 오류 |
|---|---|---|---|---|
| `login(prev, form)` | `loginSchema` {email(소문자·254자·email), password(1~72), next?} | 누구나 | 요청 제한: IP 30회/15분, 이메일 10회/15분 (`LOGIN_RATE_LIMIT`, `src/shared/contracts/domain.ts`). `signInWithPassword` 실패는 존재 여부를 숨기고 단일 `UNAUTHENTICATED`. 성공 후 `profiles.locale` → `NEXT_LOCALE` 쿠키(1년). 첫 로그인 상태 `expired` 면 signOut + `FORBIDDEN`(`fieldErrors.password=['field.tempPasswordExpired']`), `must_change` 면 `/change-password`. `next` 가 `/c/{slug}/my` 면 `portfolio_viewer` RPC 로 갈 곳을 바로 정함. 그 외 `safeNext(next, '/select-area')` | `RATE_LIMITED`, `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_FAILED` |
| `logout(raw?)` | `{next?}` (공개 사이트 경로 `/c/{slug}[/…]` 정규식만 인정) | 로그인 | signOut 후 이동: next 가 공개 사이트면 그곳, 아니면 마지막 업체(`last_company` 쿠키)→첫 업체→(고객이면) 공사 중 업체의 공개 홈페이지(`getPublicPortfolio` 가 있을 때). 없으면 `/login?loggedOut=1` | — |
| `chooseArea(area, slug?)` | 인자 그대로 | 로그인 | `app`: 소속 업체(없으면 첫 업체) → `last_company` 쿠키(httpOnly, 1년) → `/app/{slug}`. `portal` → `/portal/projects`. `field` → `/field/photos`. 권한 없으면 `/select-area` | — |
| `changePassword(prev, form)` | `changePasswordSchema` {currentPassword, password, passwordConfirm} | 로그인 | 10회/15분 제한, 현재 비밀번호 재로그인으로 확인 → `updateUser` → `signOut({scope:'others'})` (POL-033) | `VALIDATION_FAILED`(currentPassword `field.invalid` / password `field.passwordCommon`), `RATE_LIMITED`, `UNAUTHENTICATED` |
| `resetPassword(prev, form)` | `newPasswordSchema` | 재설정 링크 세션 | `readRecoveryProof`(`src/features/core/server/recovery-proof.ts`): 서명 검증된 클레임의 `amr` 에 10분 이내 `otp`/`recovery` 가 있어야 함(시계 오차 60초). 없으면 `UNAUTHENTICATED`(세션 없음) / `FORBIDDEN`(일반 로그인 세션). 5회/15분 제한. 새 비밀번호로 다시 로그인해 증명 소모 → 다른 세션 종료 → `/select-area?reset=1`. 재로그인 실패 시 global signOut → `/login?reset=1` | 위 + `VALIDATION_FAILED` |
| `setLocale(raw)` | `localeSchema` {locale: ko\|en} | 누구나 | `NEXT_LOCALE` 쿠키 + 로그인 상태면 `profiles.locale` 갱신(실패는 로그만), `revalidatePath('/', 'layout')` | `VALIDATION_FAILED` |

#### 서버 액션 (`src/features/core/server/auth-actions.ts` — service_role 허용 파일)

| 액션 | 입력 | 권한 | 효과 | 오류 |
|---|---|---|---|---|
| `signupCompany(prev, form)` | `signupSchema` {companyName 1~100, displayName 1~80, email, password, passwordConfirm, agree(체크 필수)} | 누구나 | IP당 5회/시간(`SIGNUP_RATE_LIMIT`). 업체 주소(slug)는 사용자가 입력하지 않음: 이메일 앞부분 + 임의 4자(`makeCompanySlug`, `src/features/core/account-utils.ts`)로 최대 5회 중복 확인. `auth.admin.createUser({email_confirm:true})` (메일 인증 없음) → RPC `create_company_with_owner` (업체 `status='pending'`, `company_settings` 행, owner 구성원) → 실패 시 계정 삭제(보상). 성공하면 로그인 후 `/select-area` | 모든 실패는 중립 응답 `CONFLICT`+ref(이메일 존재 여부 숨김), 응답 시간 최소 700ms+0~150ms 지터로 평준화(`src/features/core/server/timing.ts`). `RATE_LIMITED`, `VALIDATION_FAILED` |
| `acceptInvitationWithNewAccount(prev, form)` | `acceptNewAccountSchema` {token 16~128, displayName, password, passwordConfirm} | 비로그인 | IP당 10회/시간. 미리보기 검사(`used`→`INVITE_USED`, 그 외 `INVITE_INVALID`) → 초대 이메일로 계정 생성 → RPC `accept_invitation(p_user, p_token_hash=sha256)` → 실패 시 계정 삭제 → 로그인 → 이동(포털 초대=고객 홈, 시공팀=`/field/photos?project=`, 업체 초대=`/app/{slug}`) | `CONFLICT`(중립), RPC 오류 `mapDbError` (`INVITE_*`) |
| `acceptInvitationAsCurrentUser(token)` | 토큰 문자열(`INVITE_TOKEN_RE` = `^[A-Za-z0-9_-]{16,128}$`) | 로그인 | 사용자당 10회/시간(형식 검사보다 먼저 셈). 이메일 일치는 RPC 가 검사 | `UNAUTHENTICATED`, `RATE_LIMITED`, `INVITE_INVALID`, `INVITE_USED`, `INVITE_EMAIL_MISMATCH` |
| `createPasswordResetLink(raw)` | `resetLinkSchema` {companyId, targetUserId} | RPC `can_issue_password_reset` 가 true (owner/manager → 자기 업체 사용자, 소유자 제외) | `generateLink({type:'recovery'})` 의 `hashed_token` 으로 `{APP_ORIGIN}/auth/confirm?token_hash=…&type=recovery&next=/reset-password` 링크를 돌려줌(화면이 한 번 보여 줌, 메일 발송 없음) | `FORBIDDEN`, `NOT_FOUND`, `INTERNAL` |
| `createExternalAccount(prev, form)` | `externalAccountSchema` {projectId, role customer\|field, displayName, email, canConfirm(고객만), validFrom?, validUntil?(≥from)} | 그 프로젝트 editor | 사용자당 30회/시간. 임시 비밀번호(12자, 대·소·숫자 포함, 헷갈리는 글자 제외)로 계정 생성. 이미 있으면 그 계정 사용. 새 계정은 `profiles.must_change_password=true`, `temp_password_expires_at=+72h`. 디자이너 세션으로 RPC `assign_external_participant`. 실패 시 새 계정 삭제. 메일(`src/features/core/server/mail.ts`, Resend HTTP API, `MAIL_API_KEY`+`MAIL_FROM` 없으면 `not_configured`) — 새 계정은 아이디·임시 비밀번호 안내, 기존 계정은 배정 안내. 메일을 못 보내면 임시 비밀번호를 결과로 1회 반환 | `NOT_FOUND`, `RATE_LIMITED`, `INTERNAL`, `scope_mismatch`(업체 직원 이메일) → `VALIDATION_FAILED`(email `field.staffEmail`) |
| `resendTempPassword(raw)` | `resendTempPasswordSchema` {projectId, userId} | editor + 그 프로젝트의 고객/시공팀 참여자 | 20회/시간. 이미 본인 비밀번호를 정한 계정(`ready`)은 `CONFLICT`. 새 임시 비밀번호 + 72h 만료 + 메일 | `NOT_FOUND`, `CONFLICT`, `INTERNAL` |
| `completeFirstPassword(prev, form)` | `changePasswordSchema` | 로그인 | 10회/15분. `ready` 면 `/select-area`, `expired` 면 signOut + `FORBIDDEN`(currentPassword `field.tempPasswordExpired`). 현재(임시) 비밀번호 재확인, 새 비밀번호가 임시와 같으면 거절(`field.sameAsTemp`), service_role 로 표시 해제, 다른 세션 종료 | `VALIDATION_FAILED`, `FORBIDDEN`, `INTERNAL` |

초대 미리보기 조회 `getInvitationPreview` 는 공개 Server Action 이 아니라 server-only 모듈(`src/features/core/server/invitation-queries.ts`)에 있다. 토큰 원문은 저장·로그하지 않고 sha256 해시로만 조회한다.

#### 규칙

- **비밀번호 규칙** (`passwordSchema`, `src/features/core/schema.ts`): 10~72자, 흔한 비밀번호 목록(대소문자 무시) 거절, 한 글자만 반복 거절. `PASSWORD_RULE` (`src/shared/contracts/domain.ts`).
- **첫 로그인 상태** `firstLoginState` (`src/features/core/account-utils.ts`): `must_change_password=false` → `ready`, 만료 시각이 지났으면 `expired`, 아니면 `must_change`. `getAccessContext()` 는 `ready` 가 아니면 모든 화면에서 `/change-password` 로 보낸다 (`src/features/core/server/access.ts`).
- **영역 선택** (`src/app/(auth)/select-area/page.tsx`): 선택지 = 소속 업체 수 + (고객 참여 있음 ? 1) + (시공팀 참여 있음 ? 1). 1개면 바로 이동(`?reset`/`?stay` 있으면 머묾). 업체만 여럿이고 `last_company` 쿠키가 맞으면 그 업체로. 승인 대기·정지 업체는 RPC `my_inactive_companies` 로 안내 띠만 표시(선택지에 안 들어감).
- **업체 승인**: 셀프 가입 업체는 `status='pending'`(`supabase/migrations/20261024000110_a_designer_accounts.sql`). 승인 함수 `set_company_status` 는 `service_role` 에만 grant 되고 앱 코드에서 부르는 곳이 없다 → 승인은 DB 직접 작업으로만 가능 (추정, 앱 내 UI 없음).
- **언어**: next-intl, URL 접두어 없음, 쿠키 `NEXT_LOCALE`, 기본 ko, 시간대 Asia/Seoul (`src/i18n/request.ts`). 계정 메뉴에서 언어 전환·비밀번호 변경·로그아웃 (`src/features/core/components/account-menu.tsx`).
- **오픈 리다이렉트 방지** `safeNext`: `/` 로 시작하고 `//`·`/\` 가 아닐 때만 (`src/shared/contracts/routes.ts`).
- **세션 갱신**: `src/proxy.ts` 가 매 요청 `getClaims()` 로 세션 쿠키를 갱신하고 CSP(nonce·strict-dynamic)·보안 헤더·`x-pathname` 헤더를 붙인다. 권한 판단은 하지 않는다.
### 업체 대시보드·프로젝트

#### 접근 문맥 (`src/features/core/server/access.ts`, 계약 `src/shared/contracts/integration.ts` 1장)

- `loadAccessContext()` (요청당 캐시): `profiles`, `company_members(removed_at is null)`, `project_participants(revoked_at is null)` 를 읽어 `memberships`(업체·slug·역할), `participations`(오늘 KST 가 `valid_from~valid_until` 안인 것만, 양 끝 포함), `areas`(app/portal/field) 를 만든다.
- `getAccessContext()`: 미로그인 → `/login?next=<x-pathname>`, 첫 로그인 미완료 → `/change-password`.
- `decideProjectAccess(ctx, project, allowed)` 순수 판정 (allowed 순서대로 첫 일치):
  - `editor`: 그 업체 owner/manager, 또는 업체 구성원이면서 그 프로젝트 `pm` 참여자. `canConfirm=false`.
  - `customer`: 고객 참여 + `is_public` + 미보관. `canConfirm` 은 참여 행 값.
  - `field`: 시공팀 참여 + 미보관.
- 프로젝트 최소 정보는 SECURITY DEFINER RPC `project_brief` 로만 읽는다(시공팀은 `projects` 직접 조회 불가).
- `requireProjectAccess` 실패 → `notFound()`(존재 숨김). `allowed` 에 customer 가 있으면 담당자 고객 미리보기도 인정. `findProjectAccess` 는 null 반환(액션용 → `fail('NOT_FOUND')`).
- `requireCompanyStaff(slug)`: slug 는 대소문자·퍼센트 인코딩 무시(`normalizeSlug`), 정규 slug 를 돌려준다(A-09). 소속 아니면 404.
- `src/features/core/index.ts` 가 다른 기능에 공개하는 API: `getAccessContext`, `requireProjectAccess`, `requireCompanyStaff`, `findProjectAccess`.

#### 업체 셸 (`src/app/app/[company]/layout.tsx`)

`requireCompanyStaff` → `CompanyShell`(`src/features/core/components/company-shell.tsx`, 왼쪽 메뉴 + 휴대폰 아래 탭). 메뉴 데이터: 업체 이름, 안 읽은 알림 수(app 영역·그 업체), 미답변 요청 수, 진행 중 프로젝트 최대 8개 바로가기, 생성 권한, 홈페이지 링크(공개 중이면 `/c/{slug}`, 아니면 `/portfolio-preview/{slug}` — 새 탭). 아래 탭: 대시보드·프로젝트·알림·더보기(캘린더·고객·변경이력·설정·홈페이지).

#### PM-00 업체 첫 화면(대시보드) — `/app/[company]` (`src/app/app/[company]/page.tsx`)

- 탭 `?tab=` ∈ `all|projects|requests|schedule|documents|photos` (그 외 → all) (`src/features/core/server/dashboard-queries.ts`).
- `loadDashboard`: 모든 칸을 B·C 원본 provider 로 호출자 권한(RLS)에서 조회, 복사·캐시 없음. 칸마다 `safe()` 로 감싸 하나가 실패해도 나머지를 그리고 `failed=true` 면 상단에 "일부를 불러오지 못함" 띠.
  - 상태별 수(진행·예정), 미답변 요청 수, 진행 중 프로젝트 최대 8개 각각의 요청 20·사진 6(사진 탭은 12)·다음 일정 1·도안/자재 최근 5.
  - 열린 요청(상태 ≠ resolved), 고객 공개됐지만 미확정 도안(`confirm_state` none/needs_reconfirm), 최근 문서 12, 사진, 이번 주(일~토, KST) 일정(`listEventsInRange`).
  - 프로젝트 카드: 대표 사진(최근 사진 썸네일), 공사 기간 진행률 `periodPercent`, 다음 일정.

#### PM-01 프로젝트 목록 — `/app/[company]/projects` (`src/app/app/[company]/projects/(list)/page.tsx`)

- 쿼리: `q`(이름·현장 주소 ilike, `sanitizeSearch` 로 구분자 제거·80자), `status`, `archived=1`(보관함), `cursor`, `mode=new`(생성 Sheet).
- 범위: `editableScope` — owner/manager = 업체 전체, pm = 유효 기간 안의 pm 배정 프로젝트만(쿼리 조건에 넣음, A-05). pm 에게는 제목이 "내 담당 프로젝트".
- 위쪽 요약 칸: 상태 4종 수(누르면 필터), 미답변 요청(있으면 강조), 이번 주 일정 수.
- 카드 격자(1/2/3열): 최근 현장 사진, 이름, 주소, 기간·현재 공정, 상태 배지, 공개 배지. 30개 단위 "더 보기"(`(created_at,id)` base64url 커서, `src/features/core/server/list-utils.ts`).
- 상태 6종: 오류(다시 시도), 필터 결과 없음(필터 초기화), 빈 목록(생성 권한 있으면 생성 링크, 없으면 권한 요청).

#### PM-02/PM-03/PM-10 프로젝트

- PM-02 컨테이너 `src/app/app/[company]/projects/[project]/layout.tsx`: 업체 소속 + editor 확인, 경로 업체와 프로젝트 업체가 다르면 404. 머리(이름·브레드크럼·공개 배지·보관 배지), [고객 화면 미리보기] 버튼, 프로젝트 전환기(보관 제외 최근 50, 편집 범위), 탭 `overview|designs|materials|requests|photos|schedule|estimates|settings` (`PROJECT_TABS`). 프로젝트가 바뀌면 `key` 로 하위 트리를 새로 그림. `/…/[project]` 는 `/overview` 로 redirect.
- PM-03 개요 `…/overview` (`src/app/app/[company]/projects/[project]/overview/page.tsx`): 현재 공정(PM 수동 입력), 최근 업데이트(B·C provider 5종 합쳐 최신 8개)·다음 일정 3개(`src/features/core/server/overview-queries.ts`), 고객 홈 미리보기(고객 권한 규칙 `as:'customer', preview:true`로 `CustomerHome` 렌더) 또는 `?mode=edit` 편집기(`HomeEditor`).
- PM-10 설정 `…/settings` (`src/app/app/[company]/projects/[project]/settings/page.tsx`): 기본 정보 폼(`ProjectBasicsForm`, `key=version` 으로 저장 뒤 다시 그림), 참여자 표·대기 초대·고객/시공팀 계정 만들기, 시공팀 열람 설정(`FieldAccessForm`), 보관/복원(확인 대화상자).

#### 서버 액션 (`src/features/core/server/project-actions.ts`)

| 액션 | 입력 | 권한 | 효과 | 오류 |
|---|---|---|---|---|
| `createProject(prev, form)` | `projectCreateSchema` {id(클라이언트 UUID), name 1~120, siteAddress ≤200, startDate?, endDate?(≥start), status} + `companySlug` | 업체 구성원 + 생성 권한(`getCreatePermission`: owner/manager 항상, pm 은 `can_create_projects`) | `projects` insert(`created_by`). 생성자 pm 자동 배정·안내문 템플릿·기본 비공개는 DB 트리거. 같은 id 재시도(23505)는 그 행이 이 업체의 것이고 보이면 성공 처리, 아니면 `CONFLICT`. 성공 시 `/app/{slug}/projects/{id}/overview` | `UNAUTHENTICATED`, `NOT_FOUND`, `FORBIDDEN`, `VALIDATION_FAILED`, `CONFLICT`, DB 매핑 |
| `updateProject(prev, form)` | `projectUpdateSchema` {projectId, baseVersion, name, siteAddress, startDate, endDate, status, currentPhase ≤60, isPublic} | editor | `version` 낙관적 잠금 update | `NOT_FOUND`, `VERSION_CONFLICT` |
| `updateHome(raw)` | `homeUpdateSchema` {projectId, baseVersion, homeMessage ≤2000, homeSections(4키 순열), homeTheme, pageImages(탭→file uuid), pageTone, titleFont, titleWeight 400/500/600} | editor | 고객 홈 꾸미기 저장 | 같음 |
| `setProjectArchived(raw)` | `projectArchiveSchema` {projectId, baseVersion, archive} | editor | `archived_at` 설정/해제 (DELETE 없음) | 같음 |

#### 프로젝트 생성 권한 — `src/features/core/server/create-permission-actions.ts`, `…/create-permission-queries.ts`

| 액션 | 입력 | 권한 | RPC |
|---|---|---|---|
| `requestProjectCreatePermission` | {companyId, note ≤500} | pm 만 (그 외 `FORBIDDEN`) | `request_project_create` (대기 중이면 같은 요청) |
| `decideProjectCreatePermission` | {companyId, requestId, approve} | owner/manager | `decide_project_create_request` |
| `setProjectCreatePermission` | {companyId, memberId, allowed} | owner/manager | `set_project_create_permission` (대기 요청도 함께 처리) |

RPC 오류 메시지 `forbidden`→`FORBIDDEN`, `already_allowed`→`CONFLICT`, `invalid_target`→`VALIDATION_FAILED`. 요청 테이블 `project_create_requests.status ∈ pending|approved|rejected`, 사용자당 대기 1건 부분 unique (`supabase/migrations/20261025000110_a_project_create_permission.sql`). 화면: `ProjectCreateEntry`·`CreatePermissionSwitch`·`CreateRequestDecision` (`src/features/core/components/create-permission.tsx`).

#### 규칙

- 프로젝트 상태 `planned|active|on_hold|completed` (`PROJECT_STATUSES`).
- 날짜는 `YYYY-MM-DD` 달력 값, 빈 문자열 → null, 끝 ≥ 시작 (`field.dateOrder`).
- 고객 공개(`is_public`)가 꺼지면 고객 접근 404. 보관되면 고객·시공팀 접근 404, 편집자는 계속 열 수 있음 (`decideProjectAccess`).
### 참여자·초대

#### 역할

- 업체 구성원 `MEMBER_ROLES = owner|manager|pm`, 프로젝트 참여 `PARTICIPANT_ROLES = pm|customer|field` (`src/shared/contracts/domain.ts`).
- 참여 상태(`src/features/core/server/participant-queries.ts`): `revoked`(revoked_at) > `pending`(오늘 < valid_from) > `expired`(오늘 > valid_until) > `active`.
- 확정권(`can_confirm`)은 고객만 (스키마 refine + DB CHECK + 액션에서 role ≠ customer 면 false 강제).

#### 서버 액션 (`src/features/core/server/participant-actions.ts`)

| 액션 | 입력 | 권한 | 효과 / 오류 |
|---|---|---|---|
| `createProjectInvite(prev, form)` | `projectInviteSchema` {projectId, email, role customer\|field, canConfirm, validFrom?, validUntil?} | editor | 32바이트 base64url 토큰, DB 에는 sha256 만(`invitations.token_hash`), 링크 `{APP_ORIGIN}/invite/{token}` 와 `expires_at` 을 한 번 반환. 만료 72시간(`INVITE_TTL_HOURS`, DB 기본값 — 추정). **현재 화면에서 부르는 곳 없음** —  계정 직접 생성으로 대체 |
| `createMemberInvite(prev, form)` | `memberInviteSchema` {companyId, email, role pm\|manager} | owner/manager. manager 초대는 owner 만 | 업체 구성원 초대 링크 (`MemberInviteSheet`, `src/features/core/components/settings-forms.tsx`). `FORBIDDEN`/`NOT_FOUND` |
| `revokeInvite(raw)` | `inviteRevokeSchema` {inviteId, projectId\|null} | 프로젝트 초대 = 그 프로젝트 editor, 업체 초대 = owner/manager. 화면이 넘긴 projectId 와 실제 범위가 다르면 거부 | `revoked_at` 설정. 아니면 존재 숨김 `NOT_FOUND` |
| `assignPm(raw)` | `assignPmSchema` {projectId, userId} | editor | pm 참여 insert. 이미 있으면(23505) 회수·기간을 비워 재활성(영향 0행이면 `NOT_FOUND`). DB 가 구성원만 허용(`pm_must_be_member` → `VALIDATION_FAILED`) |
| `updateParticipant(prev, form)` | `participantUpdateSchema` {projectId, participantId, baseVersion, validFrom, validUntil, canConfirm, displayName?} | editor | 고객·시공팀 이름은 RPC `update_participant_name`(프로필은 본인 행만 열려 있음), 기간·확정권은 버전 잠금 update. `VERSION_CONFLICT` |
| `revokeParticipant(raw)` | {projectId, participantId, baseVersion} | editor | `revoked_at` + `can_confirm=false` (다음 요청부터 RLS 차단) |
| `changeMemberRole(raw)` | `memberRoleSchema` {companyId, memberId, baseVersion, role ≠ owner} | owner 만 | 버전 잠금. 소유자 행 변경은 트리거가 막음(`owner_role_locked`→`FORBIDDEN`) |
| `removeMember(raw)` | {companyId, memberId, baseVersion} | owner 만 | `removed_at` 설정(삭제 없음) |
| `revokeCompanyAccess(raw)` | `companyAccessRevokeSchema` {companyId, userId} | 업체 구성원(자기 자신 제외). 범위는 RLS(편집 가능한 프로젝트) | 이 업체의 그 사람 고객·시공팀 배정을 모두 회수. 계정은 유지(다른 업체 참여 가능). 0건이면 `NOT_FOUND`. 반환 `{revoked}` |

- 디자이너가 만드는 고객·시공팀 계정(`createExternalAccount`·`resendTempPassword`)은 계정·인증 절 참조. 화면: `ExternalAccountSheet`, `TempPasswordDialog`, `ResendTempPasswordButton`, `ParticipantEditSheet`, `AssignPmForm` (`src/features/core/components/participants.tsx`). 일회성 링크 표시 `OneTimeLinkDialog` (`src/features/core/components/one-time-link.tsx`).
- 초대 수락 RPC `accept_invitation` 결과 `{company_id, project_id, area}` 로 이동 (`auth-actions.ts` `destinationAfterAccept`).
- 배정 변경 알림(`assignment_changed`)은 DB 트리거가 만든다(`supabase/migrations/20261013000130_a_assignment_notify.sql` 파일명 기준, 추정).
### 고객 카드

#### 화면

| ID | 경로 | 파일 |
|---|---|---|
| PM-20 | `/app/[company]/clients` | `src/app/app/[company]/clients/(list)/page.tsx` — `q`(이름·전화·이메일), `archived=1`, `cursor`, `mode=new`(`ClientCreateSheet`) |
| PM-21 | `/app/[company]/clients/[clientId]` | `src/app/app/[company]/clients/[clientId]/page.tsx` — UUID 아니거나 경로 업체의 카드가 아니면 404(A-11). 연결 프로젝트, 연결 폼, 수정 Sheet, 보관 안내 |

#### 서버 액션 (`src/features/core/server/client-actions.ts`)

| 액션 | 입력 | 권한 | 효과 |
|---|---|---|---|
| `createClient(prev, form)` | `clientCreateSchema` {id(클라이언트 UUID), name 1~80, phone ≤30, email(빈 값=null, 소문자), memo ≤2000} + companySlug | 업체 구성원 | insert. 23505 재시도는 같은 업체 행이면 성공, 아니면 `CONFLICT`. 성공 시 상세로 redirect |
| `updateClient(prev, form)` | 위 + baseVersion | 업체 구성원 | 버전 잠금 |
| `linkClientProject(raw)` | {clientId, projectId} | 그 프로젝트 editor + 같은 업체 카드 | 보관된 카드는 `CONFLICT`. 프로젝트당 유효 카드 1개(부분 unique → `CONFLICT`) |
| `unlinkClientProject(raw)` | 같음 | editor | 연결 행 `archived_at` 설정(DB-08, 삭제 없음). 해제 뒤 다시 연결 가능 |
| `setClientArchived(slug, raw)` | {clientId, baseVersion, archive} | 업체 구성원 | 보관/복원 |

#### 규칙 (`src/features/core/server/client-queries.ts`)

- 카드 1 : 프로젝트 N (POL-032). 연결 프로젝트 목록은 유효 연결 + 내 편집 범위만.
- 연결 가능한 프로젝트 = 편집 가능 + 미보관 + 아직 어느 카드에도 유효 연결 없음.
### 고객 홈·미리보기

#### 고객 영역 화면

| ID | 경로 | 파일 | 요점 |
|---|---|---|---|
| (셸) | `/portal/*` | `src/app/portal/layout.tsx` | `portal` 영역이 없고 미리보기도 아니면 404. 업체가 1곳이면 그 이름(공개 홈페이지가 있으면 그쪽 링크), 여러 곳이면 서비스 이름. 알림 수 |
| CL-01 | `/portal/projects` | `src/app/portal/projects/(list)/page.tsx` | 목록을 보이지 않고 가장 최근 갱신된 공개 프로젝트 홈으로 redirect. 열 수 있는 집이 없거나 조회 실패일 때만 화면 표시 (`listPortalProjects`: 공개·미보관만, 업체별 묶음) |
| CL-02 | `/portal/projects/[project]` | `src/app/portal/projects/[project]/layout.tsx`, `page.tsx` | `requireProjectAccess(['customer'])`. 머리(`PortalProjectHeader`) + 밑줄 탭 `home|designs|materials|requests(표시명 '메모')|photos|schedule|estimates` + 페이지 분위기·탭별 배경 이미지(`PortalPageCanvas`) + 제목 글꼴 변수. 미리보기면 상단 띠. `page.tsx` 는 `/home` 으로 redirect |
| CL-03 | `/portal/projects/[project]/home` | `src/app/portal/projects/[project]/home/page.tsx` | `CustomerHome` |

#### CustomerHome (`src/features/core/components/customer-home.tsx`)

- 칸 4개: `overview`(공사 진행 막대 + 업체 인사말), `documents`(도안 — 공개 도안 최대 3, 확정 상태 표시), `recent`(최근 현장 사진), `schedule`(다음 일정). 순서·표시는 `home_sections`. 기본 순서 overview → documents → recent → schedule (`src/features/core/home-sections.ts`). 견적은 홈에 보이지 않음.
- 공사 진행 `constructionProgress` (`src/features/core/my-home.ts`): `completed` → done 100%, 기간 없음/역순 → unknown, 시작 전 → before(0%, 시작까지 n일), 종료 후 미완료 → after(100%, "마무리 중"), 진행 중 → during(1~99%, n일째, 남은 일수). 양 끝 포함.
- 데이터는 B·C provider 를 고객 권한(RLS)으로 호출 → 비공개 제목·개수 노출 없음.

#### 고객 홈 꾸미기 값

- 테마 `HOME_THEMES = brand|info|positive|caution|attention|neutral` (기본 brand) — `src/features/core/home-theme.ts`.
- 분위기 `PAGE_TONES = default|ivory|sand|greige|sage|mist|clay` (CSS 변수 프리셋, 다크 모드 값 포함) + 탭별 이미지 `page_images`(탭 키 → files.id; 프로젝트 화면에서는 템플릿에서 복사된 것의 유지/제거만) — `src/features/core/page-theme.ts`.
- 제목 글꼴 `noto_sans|noto_serif`, 굵기 `400|500|600` (기본 노토 산스 600) — `src/features/core/customer-style.ts`.
- DB jsonb 는 `normalize*` 함수로 항상 유효값으로 보정.

#### 담당자의 고객 화면 미리보기

- 진입 `GET /app/[company]/projects/[project]/customer-preview` (`src/app/app/[company]/projects/[project]/customer-preview/route.ts`): editor 이고 경로 업체가 맞으면 httpOnly 쿠키 `is_customer_preview=<projectId>`(1시간) → 고객 홈으로. 아니면 404.
- 종료 `GET /portal/preview-exit?project=` (`src/app/portal/preview-exit/route.ts`): 쿠키 삭제 → 담당자 개요(권한 없으면 `/`).
- 인정 조건 (`src/features/core/server/customer-preview.ts`): 쿠키 프로젝트 = 요청 프로젝트 + 그 프로젝트 editor + **페이지 렌더일 때만**(`next-action` 헤더가 있으면 불인정 → 쓰기 불가). 결과 `ProjectAccess{as:'customer', canConfirm:false, preview:true}`. 비공개 프로젝트도 미리볼 수 있다(편집자 판정만 봄).
- DB 쪽: `createServerSupabase()` 가 경로가 `/portal/projects/<쿠키 id>` 이고 Server Action 이 아니면 `x-customer-preview` 헤더를 붙이고(`src/shared/lib/supabase/server.ts`), DB 는 "진짜 편집자 + 읽기 전용 조회"일 때만 고객 규칙으로 본다(`supabase/migrations/20261029000200_a_customer_preview.sql`).
### 변경이력

| ID | 경로 | 파일 |
|---|---|---|
| PM-40 | `/app/[company]/history` | `src/app/app/[company]/history/(list)/page.tsx` |
| PM-41 | `/app/[company]/history/[eventId]` | `src/app/app/[company]/history/[eventId]/page.tsx` |

- 원본: `audit_events` 테이블(DB 트리거 기록, POL-028). 조회 `src/features/core/server/history-queries.ts`.
- 업체 구성원 누구나 화면을 열 수 있고, 행 범위는 RLS 가 정한다("스태프만, 권한 범위만").
- 필터: `project`(UUID), `type`(객체 종류 20개: projects, project_participants, invitations, clients, client_projects, companies, company_settings, company_members, designs, design_versions, design_previews, materials, estimates, estimate_versions, confirmations, requests, request_corrections, request_replies, photos, schedule_events), `from`/`to`(KST 날짜 → `+09:00` 경계), 커서 = 마지막 bigint id.
- 이벤트 종류 문구: created, updated, archived, restored, published, unpublished, revoked (`messages/ko/history.json`).
- 상세: before/after jsonb, 행위자 이름, 프로젝트 이름. 쓰기 액션 없음.
### 알림

#### 화면

| ID | 경로 | 파일 |
|---|---|---|
| PM-50 | `/app/[company]/notifications` | `src/app/app/[company]/notifications/page.tsx` |
| CL-50 | `/portal/notifications` | `src/app/portal/notifications/page.tsx` |
| FW-50 | `/field/notifications` | `src/app/field/notifications/page.tsx` |

공통 뷰 `NotificationsView` (`src/features/core/components/notifications-view.tsx`): 30개 단위, 안 읽은 것이 있으면 [모두 읽음], `?unavailable=1` 이면 "더 이상 볼 수 없는 항목" 안내.

#### 영역 구분 (`src/features/core/server/notification-queries.ts`)

- 종류 13개 (`messages/ko/notifications.json` `type`): PM 영역 `item_confirmed, request_created, request_corrected, photo_uploaded, photo_commented` / 고객 영역 `item_published, reconfirm_requested, request_replied, request_status_changed, photo_published, schedule_changed, photo_comment_replied` / 시공팀 영역 `assignment_changed, schedule_changed` / `assignment_changed` 는 모든 영역.
- PM 영역은 그 업체(`company_id`) 알림만. 모든 조회에 `recipient_id = 본인` 조건을 넣는다(RLS 와 이중).
- 안 읽은 수 `unreadCount(area, companyId?)` — 헤더 배지.

#### 대상 해석 (계약 `src/shared/contracts/integration.ts` 4장)

- 알림 행에는 `object_type/object_id` 만 있다. 제목·링크는 열 때 **현재 권한으로 다시** 해석(POL-027). 못 보면 제목 null → "볼 수 없는 항목", 프로젝트 이름도 숨김.
- 등록부 `src/features/core/notifications/targets.ts`: `project_participants`(A, `participant-target.ts`), designs·materials·estimate_versions(B), requests·photos·schedule_events(C) — 각 기능의 `server/notification-target.ts` 의 `notificationTarget`.
- `participantTarget`: 회수·만료·비공개면 null. editor+app → PM-03, customer → CL-03, field → FW-01(`/field/photos?project=`).
- 해석 동시 실행 4개 제한(`RESOLVE_CONCURRENCY`). 시공팀 프로젝트 이름은 `field_projects` RPC.
- `areaOfNotification`: 시공팀 영역에서 연 알림은 항상 field 링크.

#### 서버 액션 (`src/features/core/server/notification-actions.ts`)

| 액션 | 입력 | 효과 |
|---|---|---|
| `openNotification(area, slug, id)` | id UUID 아니면 목록으로 | 본인 알림 + 영역 일치 확인 → `read_at` 설정 → 해석기로 정규 D4 경로 redirect. 못 보면 `목록?unavailable=1` (다른 프로젝트로 묵시 이동 금지) |
| `markAllNotificationsRead(area, slug?)` | area 화이트리스트 | 그 영역(+PM 은 그 업체)의 안 읽은 것만 읽음. `VALIDATION_FAILED`/`UNAUTHENTICATED`/`NOT_FOUND`/`INTERNAL` |
### 업체 설정

#### 화면 (`src/app/app/[company]/settings/*`)

| ID | 경로 | 권한 | 내용 |
|---|---|---|---|
| PM-60 | `/settings` | 구성원 (pm 에게 "관리자 전용" 안내) | 분류 목록. 레이아웃(`layout.tsx`)은 탭 company·members·templates·storage·portfolio |
| PM-61 | `/settings/company` | owner/manager (아니면 `ForbiddenState`) | 업체 이름(`CompanyInfoForm`), 로고(`LogoUploader`) |
| PM-62 | `/settings/members` | owner/manager | 구성원 표(휴대폰은 카드): 역할 드롭다운(owner 만, 소유자·본인 제외), 생성 권한 스위치(pm 만), 포트폴리오 단계 3칸(pm 만), 합류일, ⋯ 메뉴(재설정 링크 · owner 만 제거). 생성 권한 요청·포트폴리오 권한 요청 승인/거절, 구성원 초대 Sheet, 고객·시공팀 계정 목록(사람별 참여 프로젝트·상태, 일괄 회수), 대기 초대 폐기 |
| PM-63 | `/settings/templates` | owner/manager | 기본 템플릿(`TemplateForm`) |
| PM-64 | `/settings/storage` | owner/manager | 사용량 막대(80% 이상 경고), 종류별 합계 |
| PM-65 | `/settings/portfolio` | 포트폴리오 단계별 (포트폴리오 절) |

#### 서버 액션 (`src/features/core/server/company-actions.ts`) — 모두 owner/manager (아니면 `FORBIDDEN`, 비구성원 `NOT_FOUND`)

| 액션 | 입력 | 효과 |
|---|---|---|
| `updateCompany(prev, form)` | {companyId, baseVersion, name 1~100} | 버전 잠금. 업체 레이아웃 재검증 |
| `setCompanyLogo(raw)` | {companyId, baseVersion, fileId} | `logo_file_id` 설정. 파일은 B 파일 어댑터로 올린 `company_logo`(PNG/JPG/WebP ≤1MB, `FILE_RULES`), DB 트리거 `company_logo_check` 가 검사 |
| `updateTemplate(raw)` | {companyId, baseVersion, defaultHomeMessage ≤2000, defaultHomeSections, defaultHomeTheme, defaultPageImages, defaultPageTone} | `company_settings` 버전 잠금. 새 프로젝트에 복사됨(DB 트리거, 추정) |

#### 저장공간 (`src/features/core/server/company-queries.ts`)

- 전체 사용량 RPC `company_storage_usage`(manager 전용) + `files(status='ready')` 종류별 합계.
- 한도는 코드 상수 `STORAGE_LIMIT_BYTES = 1GB` 로 표시. 사이트 관리자가 정하는 업체별 한도(`company_quotas`)는 이 화면에 반영되지 않는다(6.1 참조).
### 사이트 관리

#### 접근 (`src/features/admin/server/guard.ts`)

- `isPlatformAdmin()` = RPC `is_platform_admin` (요청당 캐시). 화면: 비로그인 → `/admin/login`, 관리자 아님 → 404. 액션: `UNAUTHENTICATED`/`FORBIDDEN`.
- 실제 보호는 모든 관리자 RPC 안의 `private.require_platform_admin()` (`supabase/migrations/20261026000100_a_site_admin.sql`).
- 관리자 지정 UI 없음 — 플랫폼 관리자 목록은 DB 에서만 관리 (추정).

#### 화면

| ID | 경로 | 파일 | 내용 |
|---|---|---|---|
| ADM-00 | `/admin/login` | `src/app/(auth)/admin/login/page.tsx` | 일반 `LoginForm`, 끝나면 `/admin` |
| ADM-01 | `/admin` | `src/app/admin/(console)/(dashboard)/page.tsx` | "결정 대기" 칸(현재 항상 빈 안내 + 정지 계정 수 링크), 수치: 업체·계정·프로젝트·저장 용량·7일 가입·정지 계정 (`admin_dashboard`) |
| ADM-02 | `/admin/companies?q=` | `…/companies/(list)/page.tsx` | 업체 목록(`admin_companies`, 50개, offset 없음 — 첫 쪽만) |
| ADM-03 | `/admin/companies/[companyId]` | `…/companies/[companyId]/page.tsx` | 소유자 변경, 저장공간 한도, 공개 홈페이지(이름·대표자/사업자번호 잠금) |
| ADM-04 | `/admin/users?q=` | `…/users/page.tsx` | 계정 목록(`admin_users`, 50개 첫 쪽) + 정지/해제·재설정 링크·익명화 (`src/features/admin/components/UserActions.tsx`) |
| ADM-05 | `/admin/settings` | `…/settings/page.tsx` | 사이트 설정 |
| ADM-06 | `/admin/cleanup` | `…/cleanup/page.tsx` | 정리 대상 파일(거절됨 또는 24시간 넘게 미연결) 삭제, 읽은 알림(90일) 삭제 |
| ADM-07 | `/admin/audit` | `…/audit/page.tsx` | 관리 기록(`admin_audit`) |
| PUB-02/03 | `/terms`, `/privacy` | `src/app/(public)/terms/page.tsx`, `privacy/page.tsx` | 문안은 `messages/*/admin.json` `legal.*` (terms 7절·privacy 6절, "초안" 안내 띠) — `src/features/admin/components/LegalDocument.tsx` |
| ACC-01 | `/account/withdraw` | `src/app/account/withdraw/page.tsx` | 로그인 필요, 확인 체크 후 탈퇴. 단독 소유자 안내 |

셸: `src/app/admin/(console)/layout.tsx` (`AppShell`, 메뉴 6개, 휴대폰 탭 4개). 조회 RPC 오류는 빈 목록으로 숨기지 않고 throw → `error.tsx` (`src/features/admin/server/queries.ts`).

#### 서버 액션 (`src/features/admin/server/actions.ts`) — 순서: 입력 검증 → 관리자 확인 → RPC → Auth/Storage 후속 → 재검증

| 액션 | 입력(`src/features/admin/schema.ts`) | RPC / 후속 |
|---|---|---|
| `changeCompanyOwner` | {companyId, newOwnerId} | `admin_change_company_owner` |
| `setCompanyQuota` | {companyId, quotaGb(빈 값=null, ≥0.1)} | `admin_set_company_quota` (GB→바이트) |
| `setUserSuspended` | {userId, suspended} | `admin_set_user_suspended` → Auth `ban_duration` 876000h/none |
| `anonymizeUser` | {userId} | `admin_anonymize_user` → Auth 이메일을 `deleted+{id}@anonymized.invalid` 로, 표시 이름 제거, 영구 차단 (`src/features/admin/lib/anonymize.ts`) |
| `issuePasswordResetLink` | {userId} | `generateLink(recovery)` → `admin_log_password_reset` → `/auth/confirm` 링크 반환 |
| `updateSiteSettings` | {photoMaxMb 1~100, photoBatchMax 1~100 정수, designMaxMb 1~500, defaultQuotaGb} | `admin_update_site_settings` |
| `purgeFiles` | {fileIds 1~200} | 지금도 후보인 것만 → Storage 객체 먼저 삭제 → `admin_purge_files` |
| `purgeReadNotifications` | 없음 | `admin_purge_read_notifications(p_days=90)` |
| `withdrawMe(prev, form)` | `confirm=on` 필수 | 본인. `withdraw_me` → Auth 익명화 → global signOut → `/` |
| `setPortfolioSiteName` (`src/features/portfolio/server/admin-actions.ts`) | {companyId, siteName ≤60, 빈 값=업체 이름} | `admin_set_portfolio_site_name` |
| `setPortfolioBusinessLock` (같은 파일) | {companyId, locked} | `admin_set_portfolio_business_lock` → `{lockedAt}` |

- 관리자 RPC 오류 문구 매핑 (`src/features/admin/lib/db-errors.ts`): `not_member`·`already_owner`·`self_target`·`sole_owner` → `CONFLICT` + `fieldErrors._form=['error.<사유>']`, `not_found` → `NOT_FOUND`.
- Auth/Storage 후속 실패는 DB 는 이미 바뀐 상태 → `INTERNAL`+ref 로 재시도 안내.
- 사이트 설정 테이블 `site_settings`(사진 최대 20MB·배치·도안 50MB 기본, 기본 한도) · `company_quotas` (`supabase/migrations/20261026000100_a_site_admin.sql`).
### 포트폴리오

#### 화면

| ID | 경로 | 파일 | 요점 |
|---|---|---|---|
| PUB-10 | `/c/[slug]` | `src/app/(public)/c/[slug]/layout.tsx`, `page.tsx` | 로그인 없이. 공개 RPC `get_public_portfolio` 만 사용. 공개가 꺼졌거나 없는 업체 404. 머리(업체·소개) → 대표 사례 슬라이드 → 사례 목록(업체가 고른 배열 gallery/carousel/list, 휴대폰 따로) → 바닥(사업자 정보·SNS) |
| PUB-11 | `/c/[slug]/works/[workId]` | `…/works/[workId]/page.tsx` | `get_public_portfolio_work`. 평·주·완공 → 비포/애프터 → 공간 탭 사진(크게 보기) → 상담 띠 |
| — | `/c/[slug]/my` (GET) | `…/my/route.ts` | RPC `portfolio_viewer` 로 관계 판정 → 손님: `/login?next=/c/{slug}/my`, 직원: `/app/{slug}`, 고객: 첫 프로젝트 고객 홈, 관계 없음: 자기 영역 있으면 `/select-area`, 없으면 `/c/{slug}?my=none` (`src/features/portfolio/lib/viewer.ts`) |
| PM-65 | `/app/[company]/settings/portfolio?tab=` | `src/app/app/[company]/settings/portfolio/page.tsx` | 단계별 화면(아래) |
| PM-65(상태) | `/portfolio-preview/[company]`, `/…/works/[workId]` | `src/app/portfolio-preview/[company]/*` | 직원만(`requireCompanyStaff`). 비공개 사례·공개 꺼짐 상태도 공개 화면과 같은 모양 + 미리보기 띠, `robots: noindex`. `/app` 밖에 두어 업무 메뉴 없이 전체 화면 |

공개 페이지 머리의 계정 칸은 페이지를 로그인 정보 없이 그린 뒤 `getPortfolioAccountLabel`/`getPortfolioAccount`(공개 Server Action, `src/features/portfolio/server/viewer-actions.ts`)로 채운다: login / myHome / manage / workspace.

#### 권한 단계 (`src/features/portfolio/lib/access.ts`, `src/features/portfolio/server/access.ts`)

- `full`: owner/manager, 또는 '전체 관리'를 받은 pm. `works`: '사례 올리기'를 받은 pm — 자기 담당(pm 참여) 프로젝트의 **초안** 사례만 만들고 고침. `none`: 탭은 보이지만 권한 요청만.
- pm 의 단계는 `company_members.portfolio_access`. 최종 판정은 DB `private.portfolio_level_for`·RLS·트리거.
- PM-65 화면: none → 안내 + 요청, works → 사례 표만(추가 시 프로젝트 필수), full → 탭 `photos`(메인 사진 보드) · `page`(공개 페이지 설정) · `works`(사례 표).

#### 서버 액션

`requirePortfolioLevel(companyId, need)`: 비구성원 `NOT_FOUND`, 단계 부족 `FORBIDDEN`.

| 액션 (파일) | 입력 (`src/features/portfolio/schema.ts`) | 단계 | 효과 |
|---|---|---|---|
| `createWork` (`server/actions.ts`) | {id(클라이언트 UUID), companyId, projectId?, title 1~80, areaLabel ≤30(번지·호수 거절), sizePyeong?, spaces[], completedOn?, durationWeeks 1~104?, summary ≤1000} | works (works 는 자기 프로젝트 필수 → `field.portfolioOwnProject`) | 공사 기간 비우면 프로젝트 기간으로 주 단위 올림 계산(`weeksBetween`) |
| `updateWork` | 부분 + baseVersion, coverImageId?, sortOrder?, isFeatured? | works (isFeatured·sortOrder 는 full) | 대표 사례 수 한도(`featured_limit`, 1~6) 초과 → `CONFLICT`(`field.featuredLimit`). 버전 잠금 |
| `setWorkStatus` | {…, status draft\|published} | full | 공개하려면 대표 사진 필수(`field.coverRequired`) |
| `addPortfolioImages` | {companyId, workId, items 1~20 [{sourceFileId, space?, spaceLabel ≤20, role gallery\|before\|after, caption ≤120}]} | works | 원본(현장 사진·도안 미리보기·자재 이미지만)을 RLS 로 확인 → service_role 로 읽어 공개용 사본 2장(긴 변 2000/640px WebP, EXIF·GPS 제거, sRGB) 을 공개 버킷 `portfolio-public` 에 업로드(덮어쓰기 없음) → 행 저장, 실패 시 올린 객체 삭제. 한 장씩 처리, 결과별 성공/실패 반환 (`server/public-copy.ts`, `server/public-variants.ts`) |
| `archivePortfolioImage` | {companyId, imageId, baseVersion} | works | `archived_at` + 대표였다면 대표 비움 + 공개 객체 삭제 |
| `updatePortfolioImage` | 공간·공간 이름·설명·역할 | works | 비포/애프터는 사례당 1장 — 새로 정하면 기존 것을 gallery 로 |
| `updatePortfolioSettings` | 공개 여부, 소개 ≤300, 연락처(전화 정규식·https URL·이메일), 분위기, 사업자 정보(사업자번호 `000-00-00000`), 대표 사례 수 1~6, 바닥 문구·SNS(최대 수 제한), 사례 배열·필터·캐러셀 3/4, 문구 덮어쓰기(`page_labels`), 로고 숨김/로고만/제목 로고, 글꼴·굵기, 휴대폰 배열·열 수 | full | 행 없으면 insert, 있으면 버전 잠금 update. 공개로 켤 때마다 업체 로고 공개 사본 재생성. 사이트 관리자가 잠근 대표자·사업자번호는 보내지 않음(DB `business_locked`→`FORBIDDEN`) |
| `listProjectImages`, `loadWorkForEdit`, `reorderWorks` (`server/manage-actions.ts`) | — | works / works / full | 사례 추가용 프로젝트 이미지 목록(RLS), 수정 화면 로드, 바뀐 사례만 순서 저장(하나라도 충돌 시 `VERSION_CONFLICT`) |
| `uploadMainPhoto`, `updateMainPhoto`, `moveMainPhoto`, `archiveMainPhoto` (`server/photo-actions.ts`) | 구역 `slide|case|unsorted`, alsoCase, caption ≤120, 이동 earlier/later | full | 메인 사진 보드. 사진은 브라우저에서 긴 변 1800px JPEG 로 줄여 1장씩(≤950,000바이트, 서버 액션 본문 1MB 한도) 보내고 서버가 내용으로 형식(png/jpeg/webp) 재확인. 보이는 사진 ≤20, 전체 ≤40 (`MAIN_VISIBLE_MAX`/`MAIN_ALL_MAX`, `src/features/portfolio/lib/photo-prep.ts`) → `CONFLICT`(`field.mainPhotoLimit`). 빼기 = 보관 + 공개 객체 삭제 |
| `uploadWorkPhoto`, `copyWorkPhotoToSlide` (같은 파일) | — | works / full | 프로젝트 없이 사례 사진 직접 올림 / 사례 사진을 슬라이드 사본으로 |
| `uploadPortfolioLogo`, `removePortfolioLogo` (`server/logo-actions.ts`) | FormData file (≤950,000바이트, png/jpeg/webp, SVG 거부) | full | 긴 변 640px WebP 로 다시 만들어 `{업체}/logo/{uuid}.webp` 에 올리고 예전 것 삭제. 빼면 회사 로고가 다시 보임 |
| `requestPortfolioAccess` / `setPortfolioAccess` / `decidePortfolioAccess` (`server/permission-actions.ts`) | 단계 works\|full | pm / owner·manager / owner·manager | RPC `request_portfolio_access`, `set_portfolio_access`, `decide_portfolio_access_request` (프로젝트 생성 권한과 같은 오류 매핑) |

- 사례 상태 `draft|published`. 사례 자체를 보관하는 액션은 없다(사진만 보관) — 코드 기준.
- 공개 페이지는 쿠키를 읽는 서버 클라이언트를 써서 매 요청 렌더(정적 캐시 불가, `src/features/portfolio/server/public-queries.ts`).
- 사이트 관리자 칸: `getAdminCompanyPortfolio` → RPC `admin_company_portfolio` (`src/features/portfolio/server/admin-queries.ts`).
### 시공팀 영역

#### 화면

| ID | 경로 | 파일 | 요점 |
|---|---|---|---|
| (셸) | `/field/*` | `src/app/field/layout.tsx` | `field` 영역이 없으면 404. 메뉴: 내 현장·현장 사진·알림·계정 |
| FW-00 | `/field` | `src/app/field/(home)/page.tsx` | 내 현장 카드(업체·이름·주소·배정 기간·오늘 일정 제목) — RPC `field_sites` |
| (입구) | `/field/sites/[project]` | `src/app/field/sites/[project]/page.tsx` | 켜진 첫 탭으로, 없으면 `/field/photos?project=` |
| (컨테이너) | `/field/sites/[project]/*` | `…/layout.tsx` | `requireProjectAccess(['field'])` + `field_site` RPC 없으면 404. 머리글·켜진 탭·페이지 분위기 |
| FW-04 | `…/schedule` | `…/schedule/page.tsx` | `requireFieldTab` → `field_schedule` (보기만) |
| FW-05 | `…/designs` | `…/designs/page.tsx` | `field_designs` — 확정 도안·확정 버전·미리보기 |
| FW-06 | `…/materials` | `…/materials/page.tsx` | `field_materials` — 확정 자재, 단가 없음 |
| FW-01/02/03 | `/field/photos`, `/field/photos/[photoId]`, `?upload=1` | C 소유 (이 문서 범위 밖) | |
| FW-50 | `/field/notifications` | 알림 절 |

#### 규칙 (`src/features/field/*`)

- 시공팀은 `projects`·도안·자재 표를 직접 읽지 않고 SECURITY DEFINER RPC(`field_*`)로만 읽는다. RPC 가 유효 배정·켜진 탭을 판정하고 페이지가 `requireProjectAccess` 로 다시 막는다 (`src/features/field/server/queries.ts`). RPC 오류는 throw → `error.tsx`.
- 탭 `FIELD_TABS = schedule|designs|materials`, 담당자가 프로젝트마다 켠 것만, 기본 모두 꺼짐 (`src/features/field/lib/tabs.ts`, `lib/mappers.ts` `DEFAULT_FIELD_ACCESS`). 꺼진 탭 직접 URL → 404 (`src/features/field/server/guard.ts`).
- 열람 설정 액션 `saveFieldAccess(raw)` (`src/features/field/server/actions.ts`): `fieldAccessSchema` {projectId, showSchedule, showDesigns, showMaterials, photoAutoPublic} → editor 확인(`requireProjectAccess`, 실패 시 notFound 예외) → `project_field_settings` upsert(onConflict project_id). `photoAutoPublic` = 시공팀 사진을 고객에게 바로 공개(F9). PM-10 의 `FieldAccessForm` 에서 저장.
- 영역 선택·초대 수락·로그인 직후 시공팀 이동처는 `/field/photos` (FW-01) 이다 (`session-actions.ts` `chooseArea`, `select-area/page.tsx`, `auth-actions.ts`). 시공팀 셸은 FW-00(`/field`) 홈을 따로 갖는다 — 6.3 참조.
## 3. 업무 기능

### 업무 기능 공통 규칙

- 결과 형식: 모든 Server Action 은 `ActionResult<T>` = `{ok:true,data}` | `{ok:false,error:{code,fieldErrors?,ref?}}` (`src/shared/contracts/errors.ts`).
- 오류 코드: `UNAUTHENTICATED, FORBIDDEN, NOT_FOUND, VALIDATION_FAILED, VERSION_CONFLICT, STALE_REVISION, ALREADY_CONFIRMED, FILE_TYPE_REJECTED, FILE_TOO_LARGE, FILE_CORRUPT, FILE_NOT_READY, …, CONFLICT, INTERNAL` (`src/shared/contracts/errors.ts`).
- DB 오류 변환 `mapDbError`: P0001 메시지 `forbidden→FORBIDDEN`, `stale_revision→STALE_REVISION`, `already_confirmed→ALREADY_CONFIRMED`, `not_confirmed→CONFLICT`, `reason_required/invalid_target→VALIDATION_FAILED`, `archived→CONFLICT`, `file_not_found→NOT_FOUND`, `file_not_ready→FILE_NOT_READY`, `file_already_attached→CONFLICT`, `file_scope_mismatch/file_not_owned/scope_mismatch→FORBIDDEN`, `file_kind_mismatch→FILE_TYPE_REJECTED`, `immutable_column:*`·`system_column:*→FORBIDDEN`; SQLSTATE `42501→FORBIDDEN`, `23505→CONFLICT`, `23514/23503/22P02→VALIDATION_FAILED`, `PGRST116→NOT_FOUND`, 그 밖 `INTERNAL` (`src/shared/contracts/errors.ts`).
- 접근 검사: 액션 첫 단계에서 `requireProjectAccess(projectId, [...as])` (`src/features/core`). `as` 는 `'editor' | 'customer' | 'field'`, 고객은 `canConfirm` 플래그 보유 (`src/shared/contracts/integration.ts`). PM 화면 페이지는 URL 의 업체 slug 가 프로젝트 업체와 다르면 `notFound()` (`src/features/designs/server/access.ts` `requireEditorIn`, 요청·사진·일정 페이지는 인라인 비교).
- 이중 검증: 쓰기는 앱 검사 + RLS/트리거(마이그레이션). 조회 권한의 원본은 RLS `private.row_visible_<table>` (`supabase/migrations/20261006000200_b_designs_materials_estimates.sql`, `…000300_c_requests_photos_schedule.sql`).
- 고객 화면 미리보기: 편집자가 고객 화면을 볼 때 요청 헤더 `x-customer-preview` → 읽기 전용 트랜잭션에서만 `can_edit_project=false`, `can_view_as_customer=true` 로 RLS 가 고객 범위만 돌려준다 (`supabase/migrations/20261029000200_a_customer_preview.sql`). 화면은 `access.preview` 일 때 입력 UI 를 숨긴다(예: 요청 작성기, `src/app/portal/projects/[project]/requests/(list)/page.tsx`).
- 목록 페이지 크기 `PAGE_SIZE=30`, '더 보기'는 30 단위 누적, 최대 300 (`src/shared/contracts/domain.ts`, `src/features/designs/lib/query.ts` `parseLimit`, `src/features/requests/lib/list-params.ts` `parseListSize`). 목록 쿼리는 `limit+1` 로 `hasMore` 판정.
- 보관(archive)·복원: DELETE 없음. `archived_at` 타임스탬프. 보관함 탭(`?archived=1`)은 편집자만 (각 list-params / 페이지).
- 낙관적 잠금: 수정 액션은 `baseVersion` 을 받아 `.eq('version', baseVersion)` 조건 update. 0행이면 원인 구분(B 기능: `explainNoRow` — 행 없음 `NOT_FOUND`, 보관 `CONFLICT`, 버전 다름 `VERSION_CONFLICT`, 그 외 `NOT_FOUND`, `src/features/designs/server/result.ts`; C 기능: `explainZeroRow` — 없음 `NOT_FOUND`, 보관 `CONFLICT`, 그 외 `VERSION_CONFLICT`, `src/features/requests/lib/action-helpers.ts`). `version` 증가는 DB `touch_row` 트리거 (추정: `supabase/migrations/20261006000100_a_foundation.sql` 의 `private.touch_row`).
- 멱등 생성(POL-038): 클라이언트가 폼을 열 때 `crypto.randomUUID()` 로 id 를 만들어 보내고, 23505(unique) 재시도면 기존 행 존재 확인 후 성공 처리 (각 actions).
- 감사 이력: 대부분 업무 테이블에 `audit_row` 트리거 (마이그레이션 각 파일 "audit" 트리거).
- 알림: 모두 DB 트리거가 `private.notify_participants(...)` 로 생성. 앱 코드는 알림을 직접 만들지 않는다.

### 파일 파이프라인

#### 목적
도면·이미지·PDF 를 Supabase Storage(`project-files` 버킷)에 올리고, 서버가 실제 바이트를 검사·정규화한 뒤 업무 행에 연결하고, 다운로드 때마다 권한을 다시 검사하는 공통 어댑터 (`src/features/files/server/actions.ts`, `src/features/files/index.ts`).

#### 관련 화면
자체 화면 없음. 업로드 UI 부품(`FileDropzone`, `UploadQueue`, `UploadField`, `FileDownloadLink`)을 도안·자재·견적·사진·로고 화면이 사용 (`src/features/files/index.ts`). 다운로드 라우트 `GET /api/files/[fileId]` (`src/app/api/files/[fileId]/route.ts`, URL 빌더 `routes.file(fileId, {download})` — `src/shared/contracts/routes.ts`).

#### 파일 종류·규격 (`src/shared/contracts/domain.ts` `FILE_KINDS`, `FILE_RULES`)
| kind | 확장자 | 최대 |
|---|---|---|
| design_original | .dwg .dxf .skp .3ds .max .obj .fbx .3dm .rvt .jpg .jpeg .png .webp .tif .tiff .heic .heif .pdf .ai .psd | 50MB |
| design_preview | .png .jpg .jpeg .webp | 20MB |
| material_image | .png .jpg .jpeg .webp | 20MB |
| estimate_pdf | .pdf | 20MB |
| photo_original | .png .jpg .jpeg .webp | 20MB |
| company_logo | .png .jpg .jpeg .webp | 1MB |
| photo_thumb | 서버 생성 전용 (업로드 불가) | — |

- 이미지 최대 픽셀 `IMAGE_MAX_PIXELS = 40,000,000`, 썸네일 가로 `THUMB_WIDTH = 640`(WebP), PDF 페이지 PNG 긴 변 `PDF_PREVIEW_MAX_EDGE = 2400`, 사진 한 번에 `PHOTO_BATCH_MAX = 20` (`src/shared/contracts/domain.ts`).
- 확장자 판정은 대소문자 무시 (`extOf`, `src/features/files/lib/rules.ts`).
- 실제 형식 판정(`sniffFormat`, 앞 512바이트): PDF `%PDF-`, PostScript `%!PS`, DWG `AC10/AC1./AC2.`, PNG/JPEG/WebP/TIFF 시그니처, HEIC(ftyp 브랜드 heic/heix/hevc/hevx/heim/heis/mif1/msf1), PSD `8BPS`, OLE 복합문서(.max/.rvt), FBX(바이너리 `Kaydara FBX Binary` / ASCII `; FBX`), 3DM `3D Geometry File Format`, ASCII DXF `0 SECTION`, OBJ(텍스트 + v/vt/vn/o/g/f/mtllib/usemtl/# 등), SKP(UTF-16LE "SketchUp Model", 신버전은 미확인 표시) (`src/features/files/lib/rules.ts`). `.ai` 는 PDF 또는 PS 둘 다 허용.
- `formatMatches`: 확장자가 허용한 실제 형식이면서 그 kind 의 허용 확장자여야 함 (`src/features/files/lib/rules.ts`).
- 저장 경로: `company/{companyId}/project/{projectId|_}/{kind}/{fileId}{ext}` (`storagePath`, `src/features/files/lib/rules.ts`).
- 미리보기(인라인) 가능 형식: pdf·png·jpeg·webp 만. 나머지(CAD·3D·PSD·TIFF·HEIC)는 항상 내려받기 (`PREVIEWABLE_FORMATS`, `src/features/files/lib/rules.ts`; `INLINE_MIMES`, `src/features/files/server/download.ts`).

#### 업로드 흐름 (end-to-end)
1. **브라우저 사전 검사** `precheckFile(kind, file)` — HEIC 를 받지 않는 kind 에 .heic/.heif 면 `'heic'` 안내, 확장자/크기 1차(`'type'|'size'`), 앞 512바이트 형식 불일치면 `'renamed'` (`src/features/files/lib/upload.ts`).
2. **업로드 의도** `createUploadIntent(input)` (`src/features/files/server/actions.ts`)
   - zod: `kind ∈ FILE_KINDS − photo_thumb`, `projectId uuid|null`, `companyId uuid`, `fileName trim 1..255`, `sizeBytes int>0`, `mime ≤255`.
   - 권한: `company_logo` → `projectId` 가 null 이어야 하고, 해당 업체 역할이 `owner|manager` 여야 함(아니면 FORBIDDEN). 그 외 → `projectId` 필수, `requireProjectAccess(projectId, photo_original ? ['editor','field'] : ['editor'])`, 프로젝트 업체 ≠ companyId 면 FORBIDDEN.
   - 1차 규격: 확장자 거절 `FILE_TYPE_REJECTED`, 크기 초과 `FILE_TOO_LARGE`.
   - 서버가 `fileId = randomUUID()` 생성 → `files` 행 insert(status `pending`, uploaded_by=본인, mime 은 브라우저 값 또는 `application/octet-stream`) — 사용자 세션(RLS `files_insert`: 본인·pending·owner 없음, kind 별 권한; `photo_thumb` 는 항상 거절) (`supabase/migrations/20261006000100_a_foundation.sql`, `20261013000110_a_field_project_scope.sql`).
   - admin 클라이언트로 `createSignedUploadUrl(path)` → 반환 `{fileId, bucket:'project-files', path, token}`. 실패 `INTERNAL`.
3. **서명 URL 업로드** — 브라우저 `createBrowserSupabase().storage.uploadToSignedUrl(path, token, file)` (`src/features/files/lib/upload.ts`). 사진은 진행률을 위해 같은 요청을 XHR PUT 으로 보냄(`/storage/v1/object/upload/sign/{bucket}/{path}?token=`, FormData, 409/"already exists" 는 재시도 통과) (`src/features/photos/lib/signed-upload.ts`).
4. **확정 처리** `finalizeUpload(fileId)` (`src/features/files/server/actions.ts`)
   - uuid 아니면 VALIDATION_FAILED. 사용자 세션으로 행 조회 → 없음·업로더 아님·thumb 이면 `NOT_FOUND`.
   - 이미 ready/rejected 면 저장된 결과 반환(멱등).
   - 동시 실행 방지: `finalized_at` 을 선점 센티널로 원자적 update (status=pending 이고 finalized_at null 또는 5분 이상 지난 선점). 선점 실패 시 현재 상태(아직 pending 이면 `FILE_NOT_READY`).
   - Storage 에서 객체 다운로드 실패 = 아직 업로드 안 끝남 → `FILE_NOT_READY` (선점 해제).
   - `inspectAndNormalize` (`src/features/files/server/process.ts`): 크기 0/초과 → `rejected:size`, 형식 헤더 불일치 → `rejected:type`. 이미지(png/jpeg/webp)가 아니면 원본 그대로 ready. 이미지면 sharp 메타데이터 실패 → `corrupt`, 폭×높이 > 40MP → `pixels`. `photo_original` 은 재인코딩 전에 exifr 로 `DateTimeOriginal`→`CreateDate` 촬영일(`YYYY-MM-DD`, 시간대 변환 없음, `0000` 연도 무시)을 읽음. 재인코딩: `.rotate()`(EXIF 방향 반영) 후 PNG 그대로 / WebP q90 / JPEG q90 mozjpeg → **메타데이터(EXIF 등) 제거**. `photo_original` 은 추가로 가로 640px(확대 안 함) WebP q80 썸네일 생성.
   - rejected: `status='rejected', reject_reason` 저장 → `ok({status:'rejected', rejectReason})` (오류가 아니라 성공 결과로 반환).
   - ready: 재인코딩본으로 같은 경로 덮어쓰기(upsert). 썸네일은 `derived_from=원본id` 인 기존 행을 먼저 재사용, 없으면 새 `photo_thumb` 파일 행(ready) + 객체 업로드(행 저장 실패 시 객체 삭제). 원본 행 `status='ready', mime, size_bytes, sha256, width, height, finalized_at` 갱신.
   - 반환 `FinalizedFile {fileId, status, rejectReason?, width?, height?, thumbFileId?, capturedOn?}` (`src/shared/contracts/integration.ts`).
   - files.status 되돌림은 DB 가 막음(`file_status_guard`, `supabase/migrations/20261013000120_a_file_visibility.sql`).
5. **업무 행 연결** — 각 기능의 RPC/트리거가 `private.attach_file(file, owner_type, owner_id, project, kinds[])` 호출: 파일 존재(`file_not_found`), 다른 소유자에 이미 연결(`file_already_attached`), ready 아님(`file_not_ready`), 프로젝트 불일치(`file_scope_mismatch`), kind 불일치(`file_kind_mismatch`), 업로더 본인 아님(`file_not_owned`) 검사 후 `owner_type/owner_id` 를 원본과 파생(썸네일)에 설정 (`supabase/migrations/20261006000100_a_foundation.sql`).
6. **브라우저 결과 타입** `UploadOutcome`: ready / precheck 문제 / rejectReason / 오류 코드 / 업로드 중단(interrupted) (`src/features/files/lib/upload.ts`).

#### 다운로드 (`src/features/files/server/download.ts`)
- `GET /api/files/[fileId]?download=1` (`force-dynamic`).
- 비로그인·uuid 아님·조회 오류·없음·볼 수 없음·`status≠ready` → 모두 동일한 `404` + `Cache-Control: no-store` (존재 은닉, 로그인 리다이렉트 없음).
- 열람 판정은 사용자 세션의 `files` SELECT RLS = `private.can_view_file`: ready 전은 업로더 본인만, 로고는 업체 열람자, 프로젝트 편집자는 전부, 소유 미연결이면 업로더만, 시공팀은 `field_can_view_owner`(확정 도안 현재 버전 원본·미리보기, 확정 자재 이미지, 해당 탭이 켜진 현장), 그 외 소유 객체의 `row_visible_<owner_type>` (`supabase/migrations/20261026000200_c_field_access.sql`, `20261013000120_a_file_visibility.sql`).
- 통과하면 admin 으로 **60초** 서명 URL 생성 → `302` (no-store). 인라인 여부: `download=1` 이 아니고 DB 의 mime 이 pdf/png/jpeg/webp 일 때만 인라인, 그 외 `download: original_name` 첨부. 서명 실패 `500`.

#### 기타
- 업체 저장 용량 한도 `company_quota_bytes` 는 관리자 화면 표시용으로만 정의되어 있고 업로드 의도·finalize 에서 검사하지 않는다 (`supabase/migrations/20261026000100_a_site_admin.sql`, `src/features/files/server/actions.ts` 에 quota 참조 없음).
### 도안

#### 목적
디자이너가 공간별 도안(2D/3D/이미지/PDF 원본)을 버전으로 올리고, 비교 이미지·A/B 슬라이더로 고객에게 공개하며, 고객이 확정한다 (`src/features/designs/server/actions.ts`, REQ-101~106).

#### 관련 화면 (`src/shared/contracts/screens.ts`)
| 역할 | 화면 | route |
|---|---|---|
| PM | PM-04 도안 목록 | `P/designs` (`?archived=1`, `?limit=`) |
| PM | PM-14 도안 상세 | `P/designs/[designId]` |
| 고객 | CL-04 도안 목록 | `C/designs` (`?space=`, `?limit=`) |
| 고객 | CL-14 도안 상세 | `C/designs/[designId]` |
| 시공팀 | FW-05 확정 도안 | `/field/sites/[project]/designs` — `src/features/field` + RPC `field_designs` (범위 밖 모듈) |

#### 데이터 (`supabase/migrations/20261006000200_b_designs_materials_estimates.sql`, `20261024000300_b_design_space.sql`)
- `designs`: title 1..120, description ≤2000, is_public(기본 false), confirm_state(시스템), current_version(시스템, = 확정 리비전), space(`material_space` enum, null=전체), is_main, sort_order(≥0), archived_at, version.
- `design_versions`: version_no ≥1, (design_id, version_no) unique, file_id unique, note ≤500. 덮어쓰기·삭제 없음.
- `design_previews`(비교 이미지): design_version_id(null = 도안 전체), file_id unique, label 1..80, pdf_page ≥1, archived_at. 생성 후 design/version/file 불변.
- 대표 도안: 프로젝트당 보관되지 않은 `is_main` 1개(부분 unique). 보관하면 `is_main=false` 로 자동 해제(트리거).

#### 조회 (`src/features/designs/server/queries.ts`)
- `listDesigns(projectId, viewer, {archived, limit})` → `{items: DesignListItem[], hasMore}`. 정렬 `sort_order ↑, updated_at ↓, id ↓`. 보관함은 편집자만(`archived` 옵션이 고객이면 무시). 목록 썸네일 `previewFileId` = 보관 안 된 첫 비교 이미지, 없으면 현재 버전 원본이 jpeg/png/webp 일 때 그 원본. 하위 조회 실패는 throw(→ error 경계).
- 고객 범위는 RLS: 공개·미보관 도안만 (`row_visible_designs`), 버전은 **현재 버전만** (`row_visible_design_versions`), 비교 이미지는 도안 공개·미보관이고 (전체용이거나 현재 버전 것)만 (`row_visible_design_previews`).
- `listComparablePreviews(projectId)` → 같은 프로젝트에서 볼 수 있는 미보관 비교 이미지 전부(보관된 도안 것 제외), 각 `{id,fileId,label,designId,designTitle,versionNo,pdfPage}`. 고객은 RLS 로 공개 도안 현재 버전분만 → A/B 두 이미지 모두 공개 조건 자동 충족.
- `getDesignDetail(projectId, designId)` → `DesignDetail`(버전 목록 내림차순 + 파일 정보, 비교 이미지 + 폭·높이, 확정 기록). 없으면 `notFound()`.
- 고객 목록 화면은 `countItemMemos(...,'designs')` 로 도안별 내 메모 수를 함께 그림 (`src/app/portal/projects/[project]/designs/(list)/page.tsx`).

#### 쓰기 (`src/features/designs/server/actions.ts`, 입력 `src/features/designs/schema.ts`)
모두 `requireProjectAccess(projectId, ['editor'])`. 성공 시 `revalidatePath` = PM·고객 목록 + (id 있으면) PM·고객 상세.

| 액션 | 입력(zod) | 동작·규칙 | 오류 |
|---|---|---|---|
| `createDesign` | projectId, title 1..120, description ≤2000, note ≤500, isPublic, fileId(uuid, 'fileRequired'), space?(enum|null) | RPC `create_design` (도안 + 1번 버전 원자 생성, `current_version=1`, 파일 `design_original` 연결). space 는 RPC 뒤 별도 update(실패해도 로그만, 성공 반환). **클라이언트 UUID 없음**(id 는 DB 생성) | RPC 오류 매핑 |
| `addDesignVersion` | projectId, designId, note ≤500, fileId | 보관 도안이면 CONFLICT. RPC `add_design_version`: 행 잠금, `version_no = current_version+1`, `current_version+1`, 확정 상태였으면 `needs_reconfirm` + 기존 확정 무효화(사유 `new_version`). 반환 `{versionId, reconfirm}` — reconfirm 은 RPC 뒤 "N−1 리비전 확정이 new_version 으로 무효화됐는지" 재조회로 판정 | NOT_FOUND / CONFLICT |
| `updateDesign` | projectId, id, baseVersion, title, description, space? | 낙관적 잠금 + 미보관 조건. space 미전송이면 공간 불변. 확정 상태에 영향 없음 | VERSION_CONFLICT / CONFLICT / NOT_FOUND |
| `setDesignPublic` | projectId, id, baseVersion, isPublic | 낙관적 잠금, 보관 중 불가. 공개 전환 시 DB 트리거 `notify_published` → 고객 `item_published` | 동일 |
| `setDesignArchived` | projectId, id, baseVersion, archived | 보관/복원 (보관 상태 제한 없음) | VERSION_CONFLICT / NOT_FOUND |
| `addDesignPreview` | projectId, designId, id(클라 UUID), fileId, label 1..80, designVersionId uuid|null, pdfPage int≥1|null | 같은 프로젝트·미보관 도안만(아니면 NOT_FOUND/CONFLICT). insert `design_previews` → 트리거가 버전이 그 도안 것인지(`scope_mismatch`) 확인 후 `design_preview` 파일 연결. 23505 재시도는 성공 | UNAUTHENTICATED / … |
| `archiveDesignPreview` | projectId, designId, id | 미보관 비교 이미지만 보관 (복원 액션 없음) | NOT_FOUND |
| `setMainDesign` | projectId, id | 보관 도안 CONFLICT. RPC `set_main_design`(기존 대표 해제 후 지정) | NOT_FOUND / CONFLICT |
| `moveDesign` | projectId, id, direction up/down | 미보관 도안을 목록 순서대로 읽어 공간별 묶고 **같은 공간 안에서만** 한 칸 이동 → RPC `reorder_designs(p_ids)` 가 받은 순서대로 sort_order 0,1,2… 저장. 이미 끝이면 무변경 성공 | NOT_FOUND |
| `moveDesignSpace` | projectId, space(enum|null), direction | 공간 묶음 통째로 한 칸 이동 → `reorder_designs` | NOT_FOUND |

#### 상태·규칙
- 순서 규칙 (`src/features/designs/lib/order.ts`): 정렬 `sort_order→updated_at→id`; 공간 묶음 순서 = 묶음 첫 도안의 등장 순서; 묶음 안에서는 대표 도안이 맨 앞. PM 목록은 진행 탭(모두 미보관)일 때만 이동 버튼 표시, 공간 묶음이 2개 이상일 때만 공간 이동 버튼 (`src/features/designs/components/DesignList.tsx`).
- 공간 선택 목록 `DESIGN_SPACE_OPTIONS` = entrance, living, kitchen, bedroom_a~d, bathroom_a~c, dressing, balcony, utility, other (옛 enum 값 bedroom·bathroom 은 표시용으로만 남음) (`src/shared/contracts/domain.ts`, `src/features/designs/components/DesignSpaceControls.tsx`). 공간 null = "전체".
- 생성 UI (`src/features/designs/components/DesignCreateButton.tsx`): 원본 업로드 후 제목이 비어 있으면 파일명(확장자 제외, 120자)으로 채움. 기본 비공개. 원본이 미리볼 수 있는 이미지면 생성 후 같은 파일을 `design_preview` 로 다시 업로드해 첫 비교 이미지(label=제목 80자, 전체용)로 자동 등록(실패 시 경고 토스트만). 완료 후 상세로 이동.
- 비교 이미지 추가 UI (`src/features/designs/components/PreviewAddButton.tsx`): 탭 2개 — ① 이미지 업로드(버전 선택 또는 "도안 전체"), ② PDF 페이지 추출(현재 도안의 PDF 버전이 있을 때만 활성): 해당 버전 원본을 `/api/files` 로 받아 pdfjs-dist 로 지정 페이지를 긴 변 2400px PNG 로 렌더 → `design_preview` 업로드 → `pdfPage` 와 함께 등록, 라벨 미입력 시 "N쪽" (`src/features/designs/lib/pdf.ts`). 암호 PDF·없는 페이지·실패 사유 구분(`PdfError` password/page/failed).
- 상세 화면 (`src/features/designs/components/DesignDetailView.tsx`): 큰 이미지 = 이 도안의 첫 비교 이미지, 없으면 원본이 이미지일 때 원본. 원본 다운로드는 항상 가능. 원본이 브라우저 미리보기 불가 형식(CAD 등)이고 비교 이미지가 없으면 "비교 이미지를 연결하라" 안내. 보관 도안은 읽기 전용(수정·대표·공개·새 버전 버튼 숨김). 대표 도안이 비공개이거나 이미지가 없으면 경고. 고객에게는 공개 배지·미확정 배지·과거 버전 목록·편집 버튼을 그리지 않음. 메모 패널(`ItemMemoSection`)로 감싸며 메모 가능 조건 = 공개 && 미보관.
- A/B 비교 슬라이더 (`src/features/designs/components/CompareSlider.tsx`, `src/features/designs/lib/compare.ts`):
  - 후보 = `listComparablePreviews` 결과(프로젝트 전체, 다른 도안 포함). 후보 < 2 면 슬라이더 대신 안내. 이 도안의 이미지가 있으면 A 기본값 = 이 도안 첫 이미지로 바로 표시, 없으면 "다른 도안끼리 비교" 접힘(`<details>`)으로 표시.
  - A·B 는 각각 select 로 고름. 위치 `pos`(%, A 가 보이는 비율), 기본 50, A 레이어 `clip-path: inset(0 {100−pos}% 0 0)`. 포인터 드래그, 키보드 ←↓ −1 / →↑ +1, Shift 시 10, Home 0, End 100, 0.1 단위 반올림. role=slider aria 값 제공.
  - 이미지 접근 사전 확인: `fetch(/api/files/id, {redirect:'manual'})` → opaqueredirect/ok 면 볼 수 있음, 404/403 은 `denied`, 그 외 `failed`. 비활성 사유 우선순위 `needTwo → unselected(미선택 또는 A=B) → denied → loadFailed`. 로딩 실패는 실패한 쪽만 빼고 표시 + 다시 시도 버튼(이미지 재마운트).
  - 상세에서는 `fit='cover'` + 채우기/맞추기 전환(`fitToggle`), 틀 비율은 A 이미지 비율. 슬라이더 조작은 데이터·확정 상태를 바꾸지 않음. 공개 포트폴리오도 같은 컴포넌트를 `src`/`fixedPair` 로 재사용.
- 고객 도안 첫 화면 (`src/features/designs/components/CustomerDesignBrowser.tsx`, `lib/order.ts`): `?space` 없음 → "대표 화면": 대표 도안(이미지 있음) → 없으면 이미지 있는 최근 수정 공개 도안 1개를 크게. `?space=all` 전체 목록, `?space=whole` 공간 null 묶음, `?space=<enum>` 그 공간. 공간 칩 순서 = 디자이너 순서. 알 수 없는 값은 대표 화면.
- 확정·재확인: "확정" 장 참조. 새 버전 추가 시 확정이면 자동 재확인 필요.

#### 연동
- `summaryProvider`(= `designsSummary`): 최근 수정 미보관 도안 5개, 고객 viewer 면 `is_public` 직접 필터, 시공팀 빈 배열, subtitle `designs.summary.newVersion {no}`, 썸네일 = 첫 비교 이미지, href PM-14/CL-14 (`src/features/designs/server/summary.ts`).
- `documentsProvider`: 공개·미보관 도안 전체(현재 버전) — 고객 홈 문서 영역에서 견적 문서와 합쳐짐 (`src/features/designs/server/summary.ts`, 사용처 `src/features/core/components/customer-home.tsx`).
- 알림 대상 `notificationTarget`(object_type `designs`): 현재 권한으로 제목 재조회, 시공팀 영역·볼 수 없음 → null, app→PM-14, portal→CL-14 (`src/features/designs/server/notification-target.ts`, 등록 `src/features/core/notifications/targets.ts`).
### 자재

#### 목적
공간·카테고리별 자재 사양을 관리·공개하고, 고객이 확정한다 (`src/features/materials/server/actions.ts`).

#### 관련 화면
| 역할 | 화면 | route |
|---|---|---|
| PM | PM-05 자재 목록 | `P/materials` (`?category=&space=&q=&archived=1&limit=`) |
| PM | PM-15 자재 상세 | `P/materials/[materialId]` |
| PM | PM-22 자재 수정 전용 페이지 | `P/materials/[materialId]/edit` |
| 고객 | CL-05 / CL-15 | `C/materials`, `C/materials/[materialId]` |
| 시공팀 | FW-06 확정 자재 | `/field/sites/[project]/materials` — RPC `field_materials` (단가 제외) |

#### 데이터 (`supabase/migrations/20261006000200_b_designs_materials_estimates.sql`)
`materials`: name 1..120, category ≤40, space enum(기본 other), spec ≤1000, quantity numeric(12,2) ≥0 null 가능, unit ≤20, **unit_price numeric(14,0)**, image_file_id, location_note ≤200, description ≤2000, is_public, confirm_state(시스템), revision(시스템, 기본 1), archived_at, version.

#### 조회 (`src/features/materials/server/queries.ts`)
- `listMaterials(projectId, viewer, filter, {archived, limit})` → `{items, hasMore, total(count exact)}`. 정렬 `created_at ↓, id ↓`. 필터는 AND 결합: `category` 일치, `space` 일치, `q` 는 name 또는 spec 포함(ilike, `%`·`_`·`\` 이스케이프 후 PostgREST 큰따옴표 값 문법으로 `,()` 안전, 공백 정규화, 최대 100자) (`src/features/materials/schema.ts` `materialSearchFilter`, `parseMaterialFilter`: category 40자, space 는 enum 만).
- `listMaterialCategories(projectId)` → 볼 수 있는 미보관 자재의 비어 있지 않은 카테고리, 중복 제거·한국어 정렬(최대 1000행 훑음).
- `getMaterial(projectId, id)` → `MaterialDetail`(+ locationNote, description, revision, version, updatedAt, 확정 기록). 없으면 notFound.
- 고객 범위: RLS `row_visible_materials` = 공개·미보관만.
- 공간 필터 선택지 = `MATERIAL_SPACE_OPTIONS`(도안 공간 14개 중 other 제외 + all_bedrooms, common, all, other) + 옛 값 bedroom, bathroom (`src/features/materials/components/MaterialFilters.tsx`, `src/shared/contracts/domain.ts`).

#### 쓰기 (`src/features/materials/server/actions.ts`, 입력 `src/features/materials/schema.ts`)
공통 필드: name 1..120, category ≤40, space enum, spec ≤1000, quantity ≥0·≤9,999,999,999.99·소수 2자리|null, unit ≤20, imageFileId uuid|null, locationNote ≤200, description ≤2000. 모두 editor.

| 액션 | 추가 입력 | 동작 | 오류 |
|---|---|---|---|
| `createMaterial` | projectId, id(클라 UUID), isPublic | insert(트리거가 confirm_state=none, revision=1, created_by 강제, 이미지 `material_image` 연결). 공개로 만들면 `item_published` 알림. 23505 재시도 성공 | UNAUTHENTICATED 등 |
| `updateMaterial` | projectId, id, baseVersion | 보관이면 CONFLICT. 낙관적 잠금 update. **핵심 필드(name, category, space, spec, quantity, unit, unit_price, image_file_id) 변경 시 DB 트리거가 revision+1, 확정이면 `needs_reconfirm` + 확정 무효화(사유 `core_changed`)** → 고객 확정권자에게 `reconfirm_requested`. 반환 `{version, reconfirm}` | VERSION_CONFLICT / CONFLICT / NOT_FOUND |
| `setMaterialPublic` | projectId, id, baseVersion, isPublic | 낙관적 잠금, 보관 중 불가. 공개 전환 알림 | 동일 |
| `setMaterialArchived` | projectId, id, baseVersion, archived | 보관/복원 | VERSION_CONFLICT / NOT_FOUND |

- 화면: 등록은 목록의 시트(`MaterialFormSheet mode="create"`), 수정은 PM-22 전용 페이지(`MaterialEditForm`) — `updateMaterial` 후 공개 여부가 바뀌었으면 새 version 으로 `setMaterialPublic` 을 이어서 호출. 확정 자재의 핵심 필드를 바꾸는 중이면 재확인 경고 표시, 저장 토스트가 재확인 여부를 구분 (`src/features/materials/components/MaterialEditForm.tsx`). `MaterialFormSheet` 의 `mode="edit"` 분기는 코드에 남아 있으나 어느 페이지도 사용하지 않음 (`grep` 결과 사용처는 목록 페이지 create 뿐).
- 앱의 핵심 필드 목록 `MATERIAL_CORE_FIELDS` 에는 unit_price 가 없다(DB 트리거 목록에는 있음) (`src/features/materials/schema.ts`).

#### 상태·규칙
- revision = 확정 리비전(핵심 필드 변경마다 +1). 상세에 "리비전 N" 표시 (`src/features/materials/components/MaterialDetailView.tsx`).
- 상세는 메모 패널(`ItemMemoSection`, 공개·미보관일 때 메모 가능), 확정권 고객에게 확정 버튼(revision 전달), 편집자에게 확정 상태면 재확인 요청 버튼.
- **UI 가 제거된 DB 컬럼: `materials.unit_price`** — 스키마·액션·조회·화면 어디에도 없음(`grep unit_price src` 결과 `database.types` 외 없음). 확정 스냅샷(`confirm_target`)과 DB 핵심 필드 트리거에는 여전히 포함, 시공팀 RPC 는 의도적으로 제외 (`supabase/migrations/20261026000200_c_field_access.sql`).

#### 연동
- `summaryProvider`(= `materialsSummary`): 최근 수정 미보관 5개, 고객이면 공개 필터, 시공팀 빈 배열, subtitle `materials.summary.updated`, 썸네일 = image_file_id, href PM-15/CL-15 (`src/features/materials/server/summary.ts`).
- 알림 대상 `notificationTarget`(materials): 시공팀 null, app→PM-15, portal→CL-15 (`src/features/materials/server/notification-target.ts`).
### 견적

#### 목적
견적서(PDF)를 묶음 + 버전으로 관리하고, 버전별로 고객에게 공개한다. 등록·새 버전·공개·보관은 업체관리자만 (`src/features/estimates/server/actions.ts`, `server/permission.ts`).

#### 관련 화면
| 역할 | 화면 | route |
|---|---|---|
| PM | PM-09 견적 목록 | `P/estimates` (`?archived=1&limit=`) |
| PM | PM-19 견적 상세 | `P/estimates/[estimateId]?v=N` |
| 고객 | CL-09 / CL-19 | `C/estimates`, `C/estimates/[estimateId]?v=N` |
| 시공팀 | 없음 (RPC 에서 견적 제외) |

#### 데이터 (`supabase/migrations/20261006000200_b_…sql`, `20261024000200_b_create_estimate.sql`, `20261025000200_b_estimate_admin_only.sql`)
- `estimates`: title 1..120, archived_at, version.
- `estimate_versions`: version_no(트리거가 `max+1`, 견적 행 잠금으로 직렬화), version_label 1..40, file_id unique(교체 불가 — 불변 컬럼), change_note 1..1000(필수), is_public, published_at(최초 공개 시각, 트리거가 기록·이후 변경 무시), archived_at, version.
- 쓰기 RLS: `can_manage_estimates` = 업체 owner/manager. 조회 RLS 는 편집자 전체, 고객은 미보관 견적 중 공개·미보관 버전이 하나라도 있는 견적 + 그 공개 버전만.

#### 조회 (`src/features/estimates/server/queries.ts`)
- `listEstimates(projectId, viewer, {archived, limit})` → 견적별 `{id,title,updatedAt,archivedAt,versionCount,hasPublic,latest{versionNo,versionLabel,isPublic,createdAt}}`. 정렬 `updated_at ↓`. 버전은 미보관만 집계.
- `getEstimate(projectId, estimateId, versionNo?)` → 상세 + 미보관 버전 목록(내림차순, 파일명·크기·sha256 포함) + `selected`(기본 최신). `?v=N` 이 볼 수 없거나 없는 버전이면 `notFound()`(직접 링크 차단). `parseVersionNo`: 정수 ≥1 아니면 최신 (`src/features/estimates/schema.ts`).
- 관리 권한 `canManageEstimates(companyId)` = 내 업체 역할이 owner|manager (`src/features/estimates/server/permission.ts`). PM(담당자)는 보기만: 목록 등록 버튼 숨김·"보기 전용" 안내.

#### 쓰기 (`src/features/estimates/server/actions.ts`)
모두 `requireProjectAccess(['editor'])` + `canManageEstimates` 아니면 FORBIDDEN. revalidate: PM·고객 목록·상세.

| 액션 | 입력 | 동작 | 오류 |
|---|---|---|---|
| `createEstimate` | projectId, id·versionId(클라 UUID 2개), title 1..120, versionLabel 1..40, changeNote 1..1000, fileId, isPublic | RPC `create_estimate`(invoker, 견적+첫 버전 한 트랜잭션, 파일 `estimate_pdf` 연결) → `{id, versionNo}`. 23505 재시도 시 그 버전이 같은 견적·프로젝트 것일 때만 성공, 아니면 CONFLICT. 공개 버전이면 `item_published`(estimate_versions) | FORBIDDEN / CONFLICT |
| `addEstimateVersion` | projectId, estimateId, versionId, versionLabel, changeNote, fileId, isPublic | 견적 없음 NOT_FOUND, 보관 CONFLICT. insert(번호는 트리거). 재시도 규칙 동일 | |
| `setEstimateVersionPublic` | projectId, estimateId, id, baseVersion, isPublic | 상위 견적 보관이면 CONFLICT. 버전 낙관적 잠금 update. 최초 공개 시 published_at 기록 + 고객 알림 | VERSION_CONFLICT 등 |
| `setEstimateArchived` | projectId, id, baseVersion, archived | 견적 보관/복원(고객 목록·홈에서 사라짐) | |

- 폼 UI `EstimateFormSheetClient` 는 `mode: 'create' | 'newVersion'`, 열 때 id·versionId 생성, 기본 비공개 (`src/features/estimates/components/EstimateFormSheetClient.tsx`).

#### 상태·규칙
- 버전 번호는 1부터 자동 증가, 과거 PDF 덮어쓰기 불가(항상 새 행). 버전 단위 공개 → 고객은 공개 버전만 보고, 상세의 버전 선택기(`EstimateVersionPicker`)도 볼 수 있는 버전만.
- **PDF 미리보기** (`src/features/estimates/components/PdfPreview.tsx`): 선택 버전 파일을 `/api/files` 로 받아 pdfjs 로 최대 30쪽을 컨테이너 폭(최소 320px) × devicePixelRatio 배율 캔버스로 렌더, 30쪽 초과 시 잘림 안내, 암호 PDF·실패 상태와 다시 시도.
- 버전 개별 보관(`estimate_versions.archived_at`)은 컬럼·조회 필터만 있고 이를 바꾸는 액션·UI 는 없음.
- `getEstimate` 는 `sha256` 을 조회하지만 화면 컴포넌트에서는 쓰지 않음 (`src/features/estimates/components/` 에 sha256 참조 없음).

#### 연동 (`src/features/estimates/server/summary.ts`, `server/notification-target.ts`)
- `estimatesSummary.recent`: 미보관 버전 최근 5개. 고객이면 공개 버전만·`published_at` 순, 편집자는 `created_at` 순. 상위 견적이 보관이면 제외. subtitle 공개면 `estimates.summary.published {label}`, 비공개(편집자만)면 `estimates.summary.added`. href PM-19/CL-19 (`?v=N` 포함).
- `documentsProvider`: 견적별 최신 공개 버전 1개씩(고객 홈 문서 영역).
- 알림 대상(object_type `estimate_versions`): 시공팀 null, app→PM-19, portal→CL-19.
### 확정

#### 목적
고객(확정권 보유)이 공개된 도안·자재의 특정 리비전을 확정하고, PM 은 사유를 남겨 재확인을 요청한다. 도안·자재 공용 (`src/features/designs/server/confirm-actions.ts`, `server/confirmations.ts`).

#### 관련 화면
별도 화면 없음 — PM-14/CL-14, PM-15/CL-15 상세의 화면 상태 (`ConfirmButton`, `ReconfirmRequestButton`, `ConfirmRecord`).

#### 데이터 (`supabase/migrations/20261006000200_b_…sql`, `20261013000200_b_confirmations_reconfirm.sql`)
- `confirm_state` enum: `none | confirmed | needs_reconfirm` (`src/shared/contracts/domain.ts`). 앱/사용자가 직접 못 바꾸는 시스템 컬럼(트리거 `system_column:*`).
- `confirmations`: target_type(designs|materials), target_id, target_revision, snapshot(jsonb: 도안 `{title, version_no}`, 자재 `{name, category, space, spec, quantity, unit, unit_price, image_file_id}`), confirmed_by/at, invalidated_at/by/reason(≤520). **유효(무효화 안 된) 확정은 대상당 1건**(부분 unique). 조회만 가능, 생성·무효화는 RPC 전용. 고객은 볼 수 있는 대상의 기록만.

#### 조회
`listConfirmations(type, id)` → 최신순 `{id, targetRevision, confirmedAt, confirmedByName(프로필 열람 불가 시 null), invalidatedAt, invalidatedReason}` (`src/features/designs/server/confirmations.ts`). PM 은 이력 전체(`showHistory`), 고객은 현재 기록 (`src/features/designs/components/ConfirmRecord.tsx`).

#### 쓰기
| 액션 | 입력 | 권한 | 동작 | 오류 |
|---|---|---|---|---|
| `confirmTarget` | projectId, targetType, targetId, revision int≥1 | `['customer']` + `canConfirm` (아니면 FORBIDDEN) | 대상이 그 프로젝트 소속인지 확인(아니면 NOT_FOUND) → RPC `confirm_target`: 행 잠금, 공개·미보관·`can_confirm_on` 아니면 forbidden, 화면 리비전(도안 current_version / 자재 revision) ≠ 현재면 `stale_revision`, 이미 confirmed 면 `already_confirmed` → confirmations insert + 대상 `confirmed`. 트리거 `notify_confirmed` → PM `item_confirmed` | FORBIDDEN / NOT_FOUND / STALE_REVISION / ALREADY_CONFIRMED |
| `requestReconfirm` | projectId, targetType, targetId, reason 1..500 | `['editor']` | RPC `request_reconfirm`: confirmed 아니면 `not_confirmed`(CONFLICT), 사유 무효 `reason_required` → 확정 무효화(사유 `pm_request: <사유>`) + 대상 `needs_reconfirm`(리비전 변화 없음) → 확정권 고객에게 `reconfirm_requested` | CONFLICT / VALIDATION_FAILED |

- revalidate: 대상 종류에 맞춰 PM·고객 목록·상세.

#### 상태 전이
- `none → confirmed` (고객 확정)
- `confirmed → needs_reconfirm` : 도안 새 버전(`new_version`), 자재 핵심 필드 변경(`core_changed`), PM 재확인 요청(`pm_request: …`) — 모두 기존 확정 기록 무효화.
- `needs_reconfirm → confirmed` : 고객이 다시 확정(같은 리비전 재확정 허용 — 부분 unique 로 변경됨).
- PM 은 확정 상태를 직접 바꿀 수 없음.
- UI (`src/features/designs/components/ConfirmButton.tsx`): needs_reconfirm 이면 "변경됨 — 다시 확정" 버튼 + 배지, 클릭 시 확인 대화상자(대상 요약) → RPC, `STALE_REVISION` 이면 "내용이 바뀌었습니다" + 새로고침 안내. 확정 상태면 확정 기록 줄 표시.
### 요청

#### 목적
고객이 남기는 메모/요청(원문 불변) → 고객 정정·편집자 답변 스레드, 처리 상태 관리. 도안·자재 옆 메모(연결 항목)와 고객 대화창 포함 (`src/features/requests/server/actions.ts`).

#### 관련 화면
| 역할 | 화면 | route |
|---|---|---|
| PM | PM-06 요청 목록 | `P/requests` (`?q=&status=&archived=1&size=`) |
| PM | PM-16 요청 상세 | `P/requests/[requestId]` |
| 고객 | CL-06 메모 | `C/requests` — 기본 **대화창**, `?view=list`(또는 q/status/size 가 있으면) 예전 목록 |
| 고객 | CL-16 요청 상세 | `C/requests/[requestId]` |
| 고객/PM | 도안·자재 상세 옆 메모 패널 | CL-14/CL-15, PM-14/PM-15 (`ItemMemoSection`) |
| 시공팀 | 없음 (요청을 볼 수 없음) |

#### 데이터 (`supabase/migrations/20261006000300_c_requests_photos_schedule.sql`, `20261025000300_c_request_target.sql`, `20261013000300_c_request_status_guard.sql`)
- `requests`: author_id, title 1..120, body 1..4000, status(`open|in_progress|resolved`, 기본 open), target_type(designs|materials)+target_id(짝 필수), archived_at, version. title·body·author·created_at·target 은 불변.
- `request_corrections`, `request_replies`: body 1..4000, 추가 전용(수정·삭제 없음).
- RLS: 고객은 **본인이 쓴 미보관 요청만**(같은 프로젝트 다른 고객 것도 안 보임), 편집자는 전체. 작성은 고객만, 정정은 원 작성자·미보관만, 답변은 편집자만, 요청 update(상태·보관)는 편집자만.

#### 조회 (`src/features/requests/server/queries.ts`)
- `listRequests(projectId, viewer, filters, userId)` → `RequestListItem[]`(작성자명, lastActivityAt = 원문·updated_at·정정·답변 중 최신, hasReply, 연결 항목 라벨) + hasMore. 비편집자는 쿼리에도 `author_id=본인`(이중 검증). 필터: 상태, 제목 ilike(이스케이프, 100자), 보관함(편집자만). 정렬 `created_at ↓`.
- `getRequestDetail(projectId, requestId, viewer, userId)` → 스레드 `entries` (원문→정정→답변을 서버 시각순, 같은 시각이면 원문<정정<답변<id, `src/features/requests/lib/thread.ts`). 볼 수 없으면 null → 페이지 notFound. 경로 id 가 uuid 가 아니면 조회 전에 notFound.
- `countItemMemos(projectId, viewer, userId, targetType)` → `{targetId: 개수}`(미보관, 고객은 본인 것만, 최대 1000).
- `listItemMemos(…, targetType, targetId)` → 항목별 메모+스레드(오래된 순, 최대 50).
- `listMemoConversation(projectId, viewer, userId, limit=50)` → 고객 대화창: 최근 50개를 오래된 순으로 + 스레드 + 연결 항목.
- `listMemoTargets(projectId)` → 메모에 연결 가능한 공개·미보관 도안·자재(각 최근 50).
- 연결 항목 라벨은 호출자 RLS 로 볼 수 있을 때만, 아니면 label null (`targetsOf`).

#### 쓰기 (`src/features/requests/server/actions.ts`, 입력 `src/features/requests/schema.ts`)
| 액션 | 입력 | 권한 | 동작 | 오류 |
|---|---|---|---|---|
| `createRequest` | id(클라 UUID), projectId, title ≤120(기본 ''), body 1..4000, targetType(designs|materials|null), targetId(uuid|null) — 둘 다 null 이거나 둘 다 값 | customer | 제목이 비면 `autoTitle(body)`: 첫 비어 있지 않은 줄의 공백 정리, 40자 초과면 40자+"…", 비면 '메모' (`src/features/requests/lib/memo.ts`). insert → 트리거가 author=본인·status=open 강제, 연결 항목이 같은 프로젝트의 공개·미보관 도안/자재인지 확인(`invalid_target` → VALIDATION_FAILED fieldErrors.targetId). 알림 PM `request_created`. 23505 재시도 성공. revalidate 요청 목록·상세 + 연결 항목 상세 | VALIDATION_FAILED / CONFLICT |
| `addRequestCorrection` | id, projectId, requestId, body | customer | 같은 프로젝트·볼 수 있는 요청인지, 보관이면 CONFLICT. insert → PM `request_corrected`. 상태 자동 변경 없음 | NOT_FOUND / CONFLICT |
| `addRequestReply` | 동일 | editor | 보관이면 CONFLICT. insert → 작성 고객에게만 `request_replied` | NOT_FOUND / CONFLICT |
| `changeRequestStatus` | projectId, requestId, baseVersion, from, to | editor | zod 에서 허용 전환만 검사 + update 조건 `version, status=from, 미보관`. DB 트리거도 전환표 강제(`invalid_status_transition` 23514 → VALIDATION_FAILED). 작성 고객에게 `request_status_changed` | VALIDATION_FAILED / NOT_FOUND / CONFLICT / VERSION_CONFLICT |
| `setRequestArchived` | projectId, requestId, baseVersion, archived | editor | 보관/복원. 0행이면 원인 구분 없이 VERSION_CONFLICT | VERSION_CONFLICT |

#### 상태·규칙
- 상태 전환표 `REQUEST_TRANSITIONS` (`src/shared/contracts/domain.ts`): `open → in_progress | resolved`, `in_progress → resolved | open`, `resolved → in_progress`.
- 미답변 정의 `isUnanswered`: 고객의 마지막 글(원문·정정) 시각 이후의 답변이 없음 — 답변 뒤 고객이 정정하면 다시 미답변 (`src/features/requests/lib/memo.ts`).
- PM-16: 스레드 + 답변 입력(미보관일 때) + 사이드 관리(상태 선택, 보관 버튼). CL-16: 고객 관점 대화(본인 글 오른쪽), 정정 입력(미보관·미리보기 아닐 때), 원문 수정 UI 없음 (`src/app/.../requests/[requestId]/page.tsx`).
- CL-06 대화창: 메모·정정·디자이너 답을 시간순 말풍선, 하단 `ChatComposer`(연결 항목 선택 가능), 50개 초과 시 "이전 메모" 링크로 목록 보기. 목록 보기에는 `RequestCreateSheet`. 항목 옆 메모 패널: 고객은 본인 메모 + 새 메모, 편집자는 전체 메모 + 답변(`MemoComposer`) (`src/features/requests/components/ItemMemoPanel.tsx`).
- 각 입력 폼은 열 때·전송 성공 후 새 UUID 발급(`RequestEntryForm`, `MemoComposer`, `ChatComposer`, `RequestCreateSheet`).

#### 연동
- `summaryProvider.recent` (`src/features/requests/server/summary.ts`): 미보관 요청 최근 5개(updated_at 순), 고객은 본인 것만, 시공팀 빈 배열. 연결 항목이 보이면 subtitle `requests.summary.statusWithTarget {type,label,status}`, 아니면 `requests.summary.status {status}`. href PM-16/CL-16. 조회 오류는 throw 하지 않고 빈 결과로 처리됨(B 기능들과 다름).
- `countUnansweredRequests(companyId)`: 업체의 미보관·미해결 요청 중 미답변 수(RLS 로 담당자는 배정 프로젝트만), 실패 시 null. 사용처: 업체 레이아웃·프로젝트 목록 (`src/app/app/[company]/layout.tsx`, `src/app/app/[company]/projects/(list)/page.tsx`).
- 알림 대상(requests): 시공팀 null, portal 은 본인 작성분만, app→PM-16, portal→CL-16 (`src/features/requests/server/notification-target.ts`).
- 공통 액션 헬퍼(`validationFail`, `dbFail`, `explainZeroRow`, `isUniqueViolation`, `nowIso`)와 목록 파라미터 유틸(`firstParam`, `parseListSize`, `isUuid`, `escapeLike`)을 사진·일정이 재사용 (`src/features/requests/lib/`).
### 사진

#### 목적
PM·시공팀이 현장 사진을 여러 장 올리고(공정·촬영일·설명), PM 이 고객 공개를 결정하며, 고객은 공개 사진에 댓글을 단다 (`src/features/photos/server/actions.ts`).

#### 관련 화면
| 역할 | 화면 | route |
|---|---|---|
| PM | PM-07 사진 목록(+업로드 시트) | `P/photos` (`?phase=&from=&to=&uploader=&archived=1&size=`) |
| PM | PM-17 사진 상세 | `P/photos/[photoId]` |
| 고객 | CL-07 / CL-17 | `C/photos`, `C/photos/[photoId]` |
| 시공팀 | FW-01 현장 사진 | `/field/photos?project=` |
| 시공팀 | FW-02 사진 상세 | `/field/photos/[photoId]?project=` |
| 시공팀 | FW-03 업로드(화면 상태) | `/field/photos?upload=1` |

#### 데이터 (`supabase/migrations/20261006000300_c_…sql`, `20261026000200_c_field_access.sql`, `20261025000400_c_photo_comments.sql`)
- `photos`: file_id unique, thumb_file_id unique, phase enum, captured_on date, description ≤500, is_public(기본 false), uploaded_by, uploader_role(staff|field), archived_at, version. file/thumb/업로더/역할 불변.
- 공정 `PHOTO_PHASES`: before_demolition, demolition, plumbing, electrical, carpentry, tile, paint, film, wallpaper, flooring, furniture, lighting, finishing, other (`src/shared/contracts/domain.ts`).
- 삽입 트리거: 편집자면 `staff`; 아니면 `field` + `is_public = project_field_settings.photo_auto_public`(기본 false). 파일 `photo_original` 연결, thumb 은 원본에서 파생된 `photo_thumb` 이어야 함(`file_kind_mismatch`).
- 수정 트리거: 비편집자(시공팀)는 본인 사진만, 공개 여부 변경 불가, 보관은 "공개 전 본인 사진의 보관(되돌리기 없음)"만 허용.
- RLS 열람: 편집자 전체 / 시공팀은 유효 배정 현장의 미보관 사진 + 본인이 보관한 사진 / 고객은 공개·미보관.
- `photo_comments`: body 1..1000, thread_owner(그 고객), 추가 전용. 고객은 볼 수 있는 공개 사진의 자기 대화에만, 편집자는 이미 댓글을 단 고객의 대화에만 답글. 시공팀은 열람 불가.

#### 조회 (`src/features/photos/server/queries.ts`)
- `listPhotos(projectId, viewer, filters)` → `PhotoItem[]`(+업로더명) + hasMore. 고객은 쿼리에도 `is_public=true`. 필터 AND: phase, 촬영일 from/to(뒤바뀌면 교환), uploader(uuid), 보관함(편집자만). 정렬 `captured_on ↓ nulls last, created_at ↓, id ↓` (`src/features/photos/lib/list-params.ts`).
- 화면은 촬영일별로 묶고 촬영일 없음은 맨 끝 (`groupPhotosByDate`, `src/features/photos/lib/group.ts`).
- `listPhotoUploaders(projectId, viewer, {archived})` → 업로더 선택지(최근 1000행 기준, 넘으면 truncated + 경고 로그).
- `getPhoto(projectId, photoId, viewer)` → 고객은 공개분만, 볼 수 없으면 null. 페이지 추가 조건: CL-17 은 공개·미보관 아니면 404, FW-02 는 배정 현장 목록에 없거나 보관 사진이면 404.
- `countPhotoComments`, `listPhotoComments(photoId, viewer, userId)` → 고객별 대화(thread) 묶음, 고객은 자기 대화만, 시공팀 빈 결과. 개수 조회 실패는 `{}`(보조 표시).
- 시공팀 현장 목록 `listFieldSites(ctx)` = AccessContext 의 field 참여 ∩ RPC `field_projects()`; 오류는 throw (`src/features/photos/server/field-sites.ts`). 현장 선택 `pickSite`: 0개 안내 / 요청 id 있으면 그 현장(목록에 없으면 404) / 1개면 자동 / 여러 개면 선택 요구 (`src/features/photos/lib/site.ts`).

#### 쓰기 (`src/features/photos/server/actions.ts`, 입력 `src/features/photos/schema.ts`)
| 액션 | 입력 | 권한 | 동작 | 오류 |
|---|---|---|---|---|
| `createPhoto` | id(클라 UUID), projectId, fileId, thumbFileId|null, phase, capturedOn(YYYY-MM-DD 실존 날짜|null), description ≤500, isPublic | editor, field | insert. 앱도 `is_public = editor && isPublic`, 역할 값을 보냄(트리거가 최종 강제). 시공팀 업로드 → PM `photo_uploaded`; 공개로 생성 → 고객 `photo_published`. 23505 재시도 성공 | |
| `updatePhoto` | projectId, photoId, baseVersion, phase, capturedOn, description | editor, field | 시공팀은 본인 사진·미보관만(사전 확인 + update 조건에 `uploaded_by`). 미보관·낙관적 잠금 | NOT_FOUND / FORBIDDEN / CONFLICT / VERSION_CONFLICT |
| `setPhotoPublic` | projectId, photoId, baseVersion, isPublic | editor | 미보관만. 공개 전환 시 고객 알림 | |
| `setPhotoArchived` | projectId, photoId, baseVersion, archived | editor | 보관/복원, 0행이면 VERSION_CONFLICT | |
| `addPhotoComment` | id, projectId, photoId, body 1..1000, threadOwner uuid|null | editor, customer | 고객: threadOwner 가 있으면 본인이어야(FORBIDDEN), 저장 시 thread_owner=본인. 편집자: threadOwner 필수·본인 아님(아니면 VALIDATION_FAILED). 같은 프로젝트 사진인지 확인. 23505 는 성공. 알림: 고객 댓글 → PM `photo_commented`, 답글 → 그 고객 `photo_comment_replied` | NOT_FOUND / FORBIDDEN |

revalidate: PM·고객 목록, `/field/photos`, (id 있으면) PM·고객 상세.

#### 업로드 파이프라인(사진 전용, 브라우저)
- 선택 시: 브라우저에서 EXIF 촬영일을 먼저 읽고(`readExifDate`, 시간대 변환 없음) → `prepareImage`: GIF·BMP 는 JPEG(q0.9, 투명 영역 흰 바탕)로 변환, 긴 변 4000px 초과면 축소(EXIF 방향 반영 디코딩), 디코딩 실패는 corrupt (`src/features/photos/lib/image-prep.ts`, `lib/exif-date.ts`).
- 한 번에 최대 20장(`PHOTO_BATCH_MAX`), 동시 3개 작업자(`CONCURRENCY = 3`) (`src/features/photos/components/PhotoUploadSheet.tsx`).
- 항목별 상태기계: `queued → uploading → finalizing → saving → done | failed` (`src/features/photos/lib/upload-queue.ts`). 단계: ① `createUploadIntent(kind photo_original)`(기존 fileId/intent 재사용) ② XHR 서명 업로드(진행률) ③ `finalizeUpload` (rejected 면 실패 + 새 파일 필요) ④ `createPhoto`(사진 행 id 는 큐에 넣을 때 고정) (`src/features/photos/lib/upload-pipeline.ts`).
- 촬영일 우선순위: 공통 입력 → 브라우저 EXIF → 서버 finalize 의 capturedOn → null. 공정은 사진별 값 → 공통 값.
- 네트워크 실패만 자동 재시도 1초·3초 후 2회 (`AUTO_RETRY_DELAYS_MS`, `src/features/photos/lib/retry.ts`). 성공분은 즉시 목록 새로고침, 전체 완료 후 실패가 있으면 부분 실패 토스트.
- 공개 체크박스는 편집자만(`allowPublic`); 시공팀에게는 현장의 "바로 공개" 여부에 따라 안내 문구가 다름.

#### 상태·규칙
- 사진 표시 이름 `photoLabel`: 설명 → 촬영일 → 등록일(KST) → id 앞 8자 (`src/features/photos/lib/label.ts`).
- 시공팀 상세(FW-02): 본인 사진이면 편집 시트, 아니면 보기만. DB 는 시공팀의 "공개 전 본인 사진 보관(F8)"을 허용하지만, 이를 부르는 액션·UI 는 없음(`setPhotoArchived` 는 editor 전용).
- 사진 상세 댓글: 고객은 자기 대화만 보고 작성, 편집자는 고객별 대화를 보고 답글 (`src/features/photos/components/PhotoComments.tsx`, `PhotoDetailView.tsx`).

#### 연동
- `summaryProvider.recent` (`src/features/photos/server/summary.ts`): 미보관 최근 5개(created_at), 고객 공개만, 시공팀 빈 배열, 제목 `photoLabel`, subtitle `photos.summary.phase {phase}`, 썸네일 thumb→원본, href PM-17/CL-17. 오류는 빈 결과.
- 알림 대상(photos) (`src/features/photos/server/notification-target.ts`): app→PM-17(보관 포함), portal→CL-17(공개·미보관만), field→FW-02(`/field/photos/{id}?project=`, 미보관만).
### 일정

#### 목적
프로젝트 일정(종일/시각, 기간, 진행 상태, 관련 항목)을 관리하고 월간 달력·타임라인·업체 전체 캘린더로 보여 준다 (`src/features/schedule/server/actions.ts`).

#### 관련 화면
| 역할 | 화면 | route |
|---|---|---|
| PM | PM-08 일정 | `P/schedule` (`?view=month|timeline&month=YYYY-MM&day=YYYY-MM-DD&archived=1`) |
| PM | PM-18 일정 상세 | `P/schedule/[eventId]` |
| PM | PM-30 전체 캘린더 | `/app/[company]/calendar` (`?projects=a,b&month=&day=`) |
| 고객 | CL-08 / CL-18 | `C/schedule`, `C/schedule/[eventId]` |
| 시공팀 | FW-04 현장 일정 | `/field/sites/[project]/schedule` — RPC `field_schedule` |

#### 데이터 (`supabase/migrations/20261006000300_c_…sql`, `20261024000400_c_schedule_progress.sql`)
`schedule_events`: title 1..120, description ≤2000, start_date(필수), start_time(null=종일), end_date(포함, null=하루), end_time, is_public, progress(`planned|in_progress|done`, 기본 planned), related_type(designs|materials|estimate_versions|requests|photos)+related_id(짝), archived_at, version. CHECK: end_date ≥ start_date, end_time 은 start_time 필요, 같은 날이면 end_time ≥ start_time. 날짜·시각은 KST 달력 값 그대로(시간대 변환 없음). RLS: 편집자 전체, 고객은 공개·미보관, 시공팀은 직접 조회 불가(RPC 만).

#### 조회 (`src/features/schedule/server/queries.ts`)
- `listEventsInRange(projectIds, from, to, {archived, publicOnly})` → 기간과 겹치는 일정(`start_date ≤ to` 이고 `end_date ≥ from` 또는 end 없음이면 `start_date ≥ from`), 정렬 시작일·시각(종일 먼저), 최대 1000.
- `listProjectEvents(projectId, opts)` → 타임라인용 전체(최대 500).
- `getScheduleEvent(projectId, eventId)` → 없으면 null. CL-18 은 비공개·보관이면 404.
- `getProjectPeriod(projectId)` → 이름·공사 시작/종료일.
- `listEditableProjects(ctx, companyId)` → owner/manager: 업체의 미보관 프로젝트 전체, pm: 유효 pm 참여 프로젝트만 (최대 500, 이름순).
- `countEventsThisWeek(ctx, companyId)` → 이번 주(일~토, KST) 편집 가능 프로젝트 일정 수, 실패 null.
- 화면 상태 파싱 `parseScheduleView`: view(month 기본|timeline), month(잘못되면 오늘 달 + invalid 표시, 1900~2999), day(YYYY-MM-DD), archived(편집자만). PM-30 프로젝트 필터 `parseProjectFilter`: 편집 가능한 id 만 (`src/features/schedule/lib/view-params.ts`).

#### 쓰기 (`src/features/schedule/server/actions.ts`, 입력 `src/features/schedule/schema.ts`)
필드: title 1..120, description ≤2000, startDate(YMD), startTime `HH:MM`|null, endDate|null, endTime|null, isPublic, progress?(미전송이면 불변), relatedType|null, relatedId|null; zod 교차 검사 `field.dateOrder`, `field.endTimeNeedsStart`, `field.timeOrder`, 관련 항목 짝. 모두 editor.

| 액션 | 추가 입력 | 동작 | 오류 |
|---|---|---|---|
| `createScheduleEvent` | id(클라 UUID), projectId | 관련 항목 검사 후 insert. 23505 재시도 성공 | VALIDATION_FAILED(relatedId) |
| `updateScheduleEvent` | eventId, projectId, baseVersion | 관련 항목 검사, 미보관·낙관적 잠금 update | NOT_FOUND / CONFLICT / VERSION_CONFLICT |
| `setScheduleEventArchived` | eventId, projectId, baseVersion, archived | 보관/복원, 0행 VERSION_CONFLICT | |

- 관련 항목 검사 `checkRelatedTarget` (`src/features/schedule/server/related.ts`): 존재·같은 업체·미보관·내가 편집 가능한 프로젝트 소속이어야 함(다른 프로젝트 항목도 허용). 실패 사유(`not_found|other_company|archived|not_editable`)는 모두 같은 `VALIDATION_FAILED {relatedId: field.invalid}` 로 숨김.
- 선택지 `listRelatedOptions` / `loadRelatedChoices`: 편집 가능 프로젝트들의 종류별 최근 200개(미보관).
- 표시 `resolveRelatedLink(event, area, companySlug)`: 현재 사용자 권한으로 재조회해 볼 수 있으면 라벨·링크(app/portal 경로)·프로젝트명, 아니면 "볼 수 없음".
- revalidate: PM 일정, 업체 캘린더, 고객 일정, PM 개요, 고객 홈, (id 있으면) PM·고객 상세.
- 알림(트리거 `notify_schedule`, `supabase/migrations/20261026000200_c_field_access.sql`): 공개·미보관 일정이 생성되거나, 공개로 바뀌거나, 날짜·시각이 바뀌면 고객 `schedule_changed`; 미보관 일정 생성/일시 변경이고 현장 설정 `show_schedule` 이 켜져 있으면 시공팀에도 `schedule_changed`.

#### 상태·규칙 (달력·타임라인)
- 월간 그리드: 일요일 시작, 앞뒤 달 날짜로 주 채움 (`buildMonthGrid`, `src/features/schedule/lib/calendar.ts`). 날짜 칸에 최대 3개 칩, 나머지 "+N" (`MAX_CHIPS = 3`, `components/CalendarMonth.tsx`). `?day=` 로 그날 일정 패널(md 이상, `DayEventsPanel`). 모바일(md 미만)은 월간 대신 주간 목록(`CalendarWeekList`).
- 그날 일정 정렬 `eventsOnDay`: 종일 먼저 → 시작 시각 → 제목 → id; 기간 일정은 종료일 포함 매일 표시.
- 타임라인(`components/Timeline.tsx`): 범위 = 프로젝트 공사 기간 ∪ 일정 범위(`timelineRange`), 막대 위치·폭 % (`spanPercent`, 종료일 포함), 막대는 보조 표시이고 일시는 글자로 함께. PM-30 은 타임라인 비활성(`allowTimeline={false}`) · 보관함 없음 · 프로젝트명 표시.
- 진행 상태 배지(`components/ScheduleProgress.tsx`): planned=neutral·Circle, in_progress=info·CircleDot, done=positive·CircleCheck (색 + 아이콘 + 문구). 폼 기본값 planned.
- PM-08 은 보관함 탭, 일정 추가 시트(기본 날짜 = 선택한 day 또는 오늘). CL-08 은 공개·미보관만(`publicOnly: true`), 보관함 없음.

#### 연동
- `nextScheduleProvider.next(projectId, viewer, limit=3)` (`src/features/schedule/server/summary.ts`): 오늘(KST) 이후 끝나는 미보관 일정을 시작순으로, 고객은 공개만, 시공팀 빈 배열. `at` = `YYYY-MM-DDTHH:MM:00+09:00`(종일은 00:00), subtitle `schedule.summary.when {date}`, href PM-18/CL-18. 사용처: PM 개요·대시보드·고객 홈 (`src/features/core/server/overview-queries.ts`, `dashboard-queries.ts`, `components/customer-home.tsx`).
- 알림 대상(schedule_events) (`src/features/schedule/server/notification-target.ts`): field 는 RPC `field_schedule` 결과에 있을 때만 FW-04(`/field/sites/{project}/schedule`), portal 은 공개일 때만 CL-18, app→PM-18.
### 부록: 연동 등록부 요약
| 제공자 | 파일 | 소비처 |
|---|---|---|
| designs `summaryProvider`, `documentsProvider` | `src/features/designs/server/summary.ts` | `src/features/core/server/overview-queries.ts`, `dashboard-queries.ts`, `components/customer-home.tsx` |
| materials `summaryProvider` | `src/features/materials/server/summary.ts` | overview, dashboard |
| estimates `summaryProvider`(estimatesSummary), `documentsProvider` | `src/features/estimates/server/summary.ts` | overview |
| requests `summaryProvider`, `countUnansweredRequests` | `src/features/requests/server/summary.ts` | overview, dashboard, 업체 layout, 프로젝트 목록 |
| photos `summaryProvider` | `src/features/photos/server/summary.ts` | overview, dashboard, customer-home |
| schedule `nextScheduleProvider` | `src/features/schedule/server/summary.ts` | overview, dashboard, customer-home |
| 6개 `notificationTarget` | 각 `server/notification-target.ts` | `src/features/core/notifications/targets.ts` (`NOTIFICATION_TARGET_OWNERS`, `src/shared/contracts/integration.ts`) |

## 4. 데이터 계층

### 데이터 모델

> 기준: `supabase/migrations/*.sql` 42개를 파일 이름 순서대로 모두 적용한 **최종 상태**. `src/shared/contracts/database.types.ts`의 Tables 36개·Functions 50개·Enums 12개와 대조해 일치함을 확인했다.
> 공통 규약(특별히 적지 않은 테이블에도 적용됨):
> - `id uuid PK default gen_random_uuid()`이고, 클라이언트가 UUID를 만들어 보내도 된다(`create_estimate`가 `p_id`를 받는 식).
> - `version integer default 1` 컬럼은 낙관적 잠금용이다. `touch` 트리거가 UPDATE마다 `version+1`, `updated_at=now()`로 바꾼다.
> - `archived_at timestamptz`가 있으면 보관(=논리 삭제)이다. 물리 DELETE는 없다(예외는 사이트 관리자 정리 RPC 2개).
> - 프로젝트에 속한 행의 `company_id`(그리고 하위 행의 `project_id`)는 클라이언트 값을 무시하고 트리거가 부모 행에서 복사한다(`scope` 트리거).
> - 모든 public 테이블은 RLS가 켜져 있다. 사용자 → `auth.users(id)` 참조 FK가 많다.

#### 업체·계정

| 테이블 | 목적 | 주요 컬럼·제약 | 정의 위치 |
|---|---|---|---|
| `profiles` | 사용자 프로필. `auth.users`가 생기면 트리거가 자동 생성 | `id`(PK, FK auth.users on delete cascade), `display_name` 1~80자, `locale` 'ko'\|'en' 기본 'ko', `must_change_password bool` 기본 false, `temp_password_expires_at`, `suspended_at`, `anonymized_at`, `version` | foundation, `20261024000110_a_designer_accounts`, `20261026000100_a_site_admin` |
| `companies` | 인테리어 업체(테넌트) | `slug citext unique` 정규식 `^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$`, `name` 1~100자, `logo_file_id → files`, `created_by`, `status text` 'pending'\|'approved'\|'suspended'(기본 'approved'. 셀프 가입은 'pending'으로 생성), `version` | foundation, `20261024000110` |
| `company_settings` | 업체 내부 설정, 고객 홈 템플릿(직원만 봄). 업체당 1행 | `company_id` PK/FK, `id`(생성 컬럼 = company_id, 감사 기록용), `default_home_message` ≤2000, `default_home_sections jsonb`(4키 순열 검사, 기본 순서 overview→documents→recent→schedule), `default_home_theme` brand/info/positive/caution/attention/neutral, `default_page_images jsonb {탭:files.id}`, `default_page_tone` default/ivory/sand/greige/sage/mist/clay, `version` | foundation, `20261024000100_a_home_template`, `20261025000100_a_page_theme`, `20261116000100_a_customer_home_style` |
| `company_members` | 업체 구성원(직원) | `company_id`, `user_id`, `role member_role`, `removed_at`(제거 표시), `can_create_projects bool` 기본 false(시스템 전용), `portfolio_access` 'none'\|'works'\|'full' 기본 'none'(시스템 전용), `version`, UNIQUE(company_id,user_id) | foundation, `20261025000110_a_project_create_permission`, `20261108000300_a_portfolio_permission` |
| `project_create_requests` | pm이 '프로젝트 생성 권한'을 요청한 기록 | `company_id`, `user_id`, `note` ≤500, `status` pending/approved/rejected, `decided_by`, `decided_at`, `created_at`. 부분 UNIQUE(company_id,user_id) WHERE pending. version·archived 없음 | `20261025000110` |
| `platform_admins` | 사이트 관리자 명단. 화면에서는 추가할 수 없고 DB에서만 넣음 | `user_id` PK, `created_at` | `20261026000100_a_site_admin` |

#### 프로젝트·참여자

| 테이블 | 목적 | 주요 컬럼·제약 | 정의 위치 |
|---|---|---|---|
| `projects` | 시공 프로젝트(현장) | `company_id`, `name` 1~120, `site_address` ≤200, `start_date`/`end_date`(end≥start), `status project_status` 기본 planned, `current_phase` ≤60, `is_public bool`(고객 공개), `home_message` ≤2000, `home_sections jsonb`(valid_home_sections), `home_theme`(valid_home_theme), `page_images jsonb`(valid_page_images: 키 home/designs/materials/requests/photos/schedule/estimates, 값 uuid), `page_tone`(valid_page_tone), `title_font` 'noto_sans'\|'noto_serif' 기본 noto_sans, `title_weight` 400/500/600 기본 600, `created_by`, `archived_at`, `version` | foundation, `20261024000100`, `20261025000100`, `20261116000100` |
| `project_participants` | 프로젝트 배정(담당 pm·고객·시공팀) | `company_id`, `project_id`, `user_id`, `role participant_role`, `can_confirm bool`(customer만 true 가능), `valid_from`/`valid_until`(기간, KST 날짜), `revoked_at`, `invited_by`, `version`, UNIQUE(project_id,user_id,role) | foundation |
| `project_field_settings` | 프로젝트마다 시공팀에게 보여 줄 탭과 사진 바로 공개 설정 | `project_id` PK/FK, `id uuid unique`(감사 기록용), `company_id`, `show_schedule`/`show_designs`/`show_materials`/`photo_auto_public` 모두 기본 false, `updated_at`, `updated_by`(트리거가 채움). version 없음 | `20261026000200_c_field_access` |
| `invitations` | 초대 링크(구성원 또는 프로젝트 고객·시공팀) | `company_id`, `project_id`(null이면 업체 구성원 초대), `email citext` ≤254, `member_role`(pm/manager), `participant_role`(customer/field), `can_confirm`, `valid_from`/`valid_until`, `token_hash` 64자리 hex, unique, `expires_at` 기본 now()+72h, `created_by`, `accepted_at`/`accepted_by`, `revoked_at`. CHECK: 업체 초대면 member_role만, 프로젝트 초대면 participant_role만 | foundation |

#### 고객

| 테이블 | 목적 | 주요 컬럼·제약 | 정의 위치 |
|---|---|---|---|
| `clients` | 고객 카드(로그인 계정과 별개인 연락처 카드) | `company_id`, `name` 1~80, `phone` ≤30, `email citext` ≤254, `memo` ≤2000, `user_id`(선택: 계정 연결), `created_by`(트리거가 강제), `archived_at`, `version` | foundation, `20261013000150_a_created_by_defaults` |
| `client_projects` | 고객 카드와 프로젝트 연결(카드 1 : 프로젝트 N) | `company_id`(트리거), `client_id`, `project_id`, `created_at`, `archived_at`(연결 해제). 부분 UNIQUE: (project_id) WHERE archived_at IS NULL, (client_id,project_id) WHERE archived_at IS NULL | foundation, `20261013000140_a_client_projects_archive` |

#### 도안

| 테이블 | 목적 | 주요 컬럼·제약 | 정의 위치 |
|---|---|---|---|
| `designs` | 도안 묶음 | `project_id`, `title` 1~120, `description` ≤2000, `is_public`, `confirm_state` 기본 none(시스템 전용), `current_version int` 기본 0(시스템 전용, 확정 대상 리비전), `space material_space`(null이면 전체), `is_main bool`(부분 UNIQUE: 프로젝트당 보관 안 된 대표 1개), `sort_order ≥0`, `created_by`, `archived_at`, `version` | `20261006000200_b_designs_materials_estimates`, `20261024000300_b_design_space` |
| `design_versions` | 도안 파일 버전. 모두 보존하고 덮어쓰지 않음 | `design_id`, `version_no ≥1`, `file_id unique → files`, `note` ≤500, `uploaded_by`, `created_at`. UNIQUE(design_id,version_no). version·updated_at 없음 | `20261006000200` |
| `design_previews` | 비교 이미지(SKP/DWG용 연결 이미지, PDF 페이지 PNG) | `design_id`, `design_version_id`(null이면 모든 버전 공통), `file_id unique`, `label` 1~80, `pdf_page ≥1`, `created_by`(트리거), `archived_at` | `20261006000200`, `20261013000210_b_created_by_defaults` |

#### 자재

| 테이블 | 목적 | 주요 컬럼·제약 | 정의 위치 |
|---|---|---|---|
| `materials` | 자재(구매·발주 상태는 두지 않음) | `name` 1~120, `category` ≤40, `space material_space` 기본 other, `spec` ≤1000, `quantity numeric(12,2) ≥0`, `unit` ≤20, `unit_price numeric(14,0) ≥0`(KRW), `image_file_id → files`, `location_note` ≤200, `description` ≤2000, `is_public`, `confirm_state`(시스템), `revision int` 기본 1(시스템: 핵심 필드가 바뀌면 +1), `created_by`(트리거), `archived_at`, `version` | `20261006000200` |

#### 견적

| 테이블 | 목적 | 주요 컬럼·제약 | 정의 위치 |
|---|---|---|---|
| `estimates` | 견적 묶음 | `project_id`, `title` 1~120, `created_by`(트리거), `archived_at`, `version` | `20261006000200`, `20261013000210` |
| `estimate_versions` | 견적 PDF 버전. 공개는 버전 단위 | `estimate_id`, `version_no`(트리거가 max+1로 부여), `version_label` 1~40, `file_id unique`(바꿀 수 없음), `change_note` 1~1000, `is_public`, `published_at`(처음 공개한 시각, 트리거), `uploaded_by`(트리거), `archived_at`, `version`. UNIQUE(estimate_id,version_no) | `20261006000200` |

#### 확정

| 테이블 | 목적 | 주요 컬럼·제약 | 정의 위치 |
|---|---|---|---|
| `confirmations` | 고객 확정 기록. 지우지 않고 무효화만 기록 | `target_type` 'designs'\|'materials', `target_id`, `target_revision`, `snapshot jsonb`(확정 당시 핵심 값), `confirmed_by`, `confirmed_at`, `invalidated_at`/`invalidated_by`/`invalidated_reason`(≤520). 부분 UNIQUE `confirmations_active_uniq`(target_type,target_id) WHERE invalidated_at IS NULL: 유효한 확정은 대상당 1건 | `20261006000200`, `20261013000200_b_confirmations_reconfirm` |

#### 요청

| 테이블 | 목적 | 주요 컬럼·제약 | 정의 위치 |
|---|---|---|---|
| `requests` | 고객 요청(메모). 제목·원문은 바꿀 수 없음 | `author_id`(트리거), `title` 1~120, `body` 1~4000, `status request_status` 기본 open, `target_type` 'designs'\|'materials' + `target_id`(둘 다 있거나 둘 다 없음. 연결 항목이며 만든 뒤에는 바꿀 수 없음), `archived_at`, `version` | `20261006000300_c_requests_photos_schedule`, `20261025000300_c_request_target` |
| `request_corrections` | 원문 정정(추가만 가능) | `request_id`, `author_id`(트리거), `body` 1~4000, `created_at` | `20261006000300` |
| `request_replies` | 편집자 답변(추가만 가능) | `request_id`, `author_id`(트리거), `body` 1~4000, `created_at` | `20261006000300` |

#### 사진·댓글

| 테이블 | 목적 | 주요 컬럼·제약 | 정의 위치 |
|---|---|---|---|
| `photos` | 현장 사진 | `file_id unique`, `thumb_file_id unique`(원본에서 파생된 photo_thumb여야 함), `phase photo_phase` 기본 other, `captured_on date`, `description` ≤500, `is_public`, `uploaded_by`, `uploader_role` 'staff'\|'field'(트리거가 정함), `archived_at`, `version` | `20261006000300`, `20261026000200` |
| `photo_comments` | 공개 사진에 단 고객 댓글과 편집자 답글. 고객별 스레드, 추가만 가능 | `photo_id`, `author_id`(트리거), `thread_owner`(그 고객), `body` 1~1000, `created_at`(트리거) | `20261025000400_c_photo_comments` |

#### 일정

| 테이블 | 목적 | 주요 컬럼·제약 | 정의 위치 |
|---|---|---|---|
| `schedule_events` | 프로젝트 일정(KST 날짜·시각) | `title` 1~120, `description` ≤2000, `start_date not null`, `start_time`, `end_date ≥ start_date`, `end_time`(start_time이 있어야 함, 같은 날이면 end≥start), `is_public`, `related_type`(designs/materials/estimate_versions/requests/photos) + `related_id`(쌍으로), `progress` 'planned'\|'in_progress'\|'done' 기본 planned, `created_by`(트리거), `archived_at`, `version` | `20261006000300`, `20261024000400_c_schedule_progress` |

#### 파일

| 테이블 | 목적 | 주요 컬럼·제약 | 정의 위치 |
|---|---|---|---|
| `files` | 업로드 파일의 메타데이터(공통 파일 어댑터) | `company_id`, `project_id`(company_logo면 null), `kind file_kind`, `bucket` 기본 'project-files', `path unique`, `original_name` 1~255, `mime`, `size_bytes >0`, `sha256`, `status file_status` 기본 pending(pending → ready/rejected 한 방향만), `reject_reason`, `width`/`height`, `derived_from → files`(썸네일의 원본), `owner_type`/`owner_id`(연결된 업무 행), `uploaded_by`, `created_at`, `finalized_at`. version 없음 | foundation, `20261013000120_a_file_visibility` |

#### 알림·변경이력

| 테이블 | 목적 | 주요 컬럼·제약 | 정의 위치 |
|---|---|---|---|
| `notifications` | 앱 안 알림. 제목·본문 없이 대상 참조만 저장 | `recipient_id`, `company_id`, `project_id`, `type`(CHECK 13종, 알림 생성 규칙 참고), `object_type`, `object_id`, `created_at`, `read_at`(사용자가 바꿀 수 있는 유일한 컬럼) | foundation, `20261025000400` |
| `audit_events` | 업무 테이블 변경 이력(추가만 가능) | `id bigint identity`, `company_id`, `project_id`, `actor_id`, `event_type`(created/updated/archived/restored/published/unpublished/revoked), `object_type`(=테이블명), `object_id`, `before`/`after jsonb`(바뀐 키만. version/updated_at/created_at/token_hash 제외), `occurred_at` | foundation |
| `admin_audit_events` | 사이트 관리자 조치 기록(추가만 가능) | `id bigint identity`, `actor_id`, `action`(CHECK 13종: company_owner_changed, user_suspended, user_unsuspended, user_anonymized, self_withdrawn, site_settings_updated, company_quota_updated, files_purged, notifications_purged, password_reset_issued, portfolio_site_name_changed, portfolio_business_locked, portfolio_business_unlocked), `target_type` company/user/site/file/notification, `target_id`, `detail jsonb`, `occurred_at` | `20261026000100`, `20261108000900_a_portfolio_site_admin` |

#### 사이트 관리·설정·할당량

| 테이블 | 목적 | 주요 컬럼·제약 | 정의 위치 |
|---|---|---|---|
| `site_settings` | 사이트 전체 업로드 한도. 단일 행(`id boolean PK default true check(id)`) | `photo_max_bytes` 기본 20MB(1~100MB), `photo_batch_max` 기본 20(1~100), `design_max_bytes` 기본 50MB(1~500MB), `default_quota_bytes`(null이면 무제한, 값이 있으면 ≥100MB), `updated_at`, `updated_by` | `20261026000100` |
| `company_quotas` | 업체별 저장공간 한도 | `company_id` PK, `quota_bytes`(null이면 사이트 기본값, 값이 있으면 ≥100MB), `updated_at`, `updated_by` | `20261026000100` |

#### 포트폴리오(공개 홈페이지)

| 테이블 | 목적 | 주요 컬럼·제약 | 정의 위치 |
|---|---|---|---|
| `company_portfolios` | 업체별 공개 홈페이지 설정. 업체당 1행 | `company_id` PK, `id`(생성 컬럼), `is_public`, `intro` ≤300, `contact_phone`(정규식), `contact_url`(https, ≤300), `contact_email`, `page_tone`(default/paper/ivory/sand/greige/sage/mist/clay, 기본 default), `logo_path`/`custom_logo_path`(`<company>/logo/<uuid>.webp`, custom은 자기 업체 폴더만), `logo_hidden`, `logo_only`, `title_logo`, 사업자 정보 `business_name`/`representative`/`business_reg_no`(000-00-00000)/`address`/`cs_hours`/`mail_order_no`, `business_locked_at`(운영자 잠금), `featured_limit` 1~6 기본 3, `footer_slogan` ≤60, `sns_links jsonb`(https 문자열 최대 5개), `footer_tone` same/soft/deep, `works_layout` gallery/carousel/list, `gallery_filter`, `carousel_per` 3\|4, `title_font` serif/pretendard/noto_sans/system 기본 noto_sans, `body_font` pretendard/noto_sans/system 기본 noto_sans, `title_weight` 400/500/600, `mobile_works_layout`(null이면 PC와 같음), `mobile_gallery_cols` 1\|2, `site_name`(사이트 관리자 전용), `page_labels jsonb`(introKicker/worksKicker/worksTitle/followUs/contact), `version` | `20261108000100_a_portfolio` ~ `20261209000200_a_portfolio_title_logo` |
| `portfolio_works` | 시공 사례 | `company_id`, `project_id`(선택, 원본 프로젝트. 같은 업체여야 함), `title` 1~80, `area_label` ≤30(번지·호수 패턴 금지 CHECK), `size_pyeong numeric(5,1)`, `spaces material_space[]`, `completed_on`, `duration_weeks` 1~104, `is_featured`(featured_limit까지), `summary` ≤1000, `cover_image_id → portfolio_images`, `status portfolio_status` 기본 draft, `consent_at`/`consent_by`/`consent_note`(공개 조건 CHECK는 `20261130000100`에서 제거되어 지금은 기록용), `sort_order`, `created_by default auth.uid()`, `archived_at`, `version` | `20261108000100`, `20261130000100_a_edit1_spaces_phase_consent` |
| `portfolio_images` | 사례 사진의 공개용 사본(WebP, 공개 버킷) | `company_id`(트리거), `work_id`, `source_file_id → files`(null 허용: 프로젝트 없이 바로 올린 사진), `path`/`thumb_path`(`<company>/<work>/<uuid>[_t].webp`, unique), `width`/`height`/`thumb_width`/`thumb_height >0`, `space`, `space_label` ≤20, `caption` ≤120, `role portfolio_image_role` 기본 gallery(before/after는 사례당 1장씩, 부분 UNIQUE), `sort_order`, `created_by`, `archived_at`, `version` | `20261108000100`, `20261130000200_a_edit1_main_photos_direct` |
| `portfolio_main_photos` | 홈페이지 메인 사진 보드(프로젝트와 무관) | `company_id`, `zone portfolio_main_zone` 기본 unsorted, `also_case`(zone=slide일 때만 true 가능), `path`/`thumb_path`(`<company>/main/<uuid>[_t].webp`), 크기 4종, `caption` ≤120, `sort_order`, `created_by`, `archived_at`, `version`. 한도는 트리거가 지킴(메인에 보이는 slide+case 20장, 전체 40장) | `20261130000200` |
| `portfolio_access_requests` | pm이 포트폴리오 권한 단계를 요청한 기록 | `company_id`, `user_id`, `level` works/full, `note` ≤500, `status` pending/approved/rejected, `decided_by`/`decided_at`, `created_at`. 부분 UNIQUE(company_id,user_id) WHERE pending | `20261108000300` |
### 열거형

| 열거형 | 최종 값(순서대로) | 비고 |
|---|---|---|
| `member_role` | owner, manager, pm | foundation |
| `participant_role` | pm, customer, field | foundation |
| `project_status` | planned, active, on_hold, completed | foundation |
| `file_status` | pending, ready, rejected | foundation |
| `file_kind` | design_original, design_preview, material_image, estimate_pdf, photo_original, photo_thumb, company_logo | foundation. 홈 배경·페이지 이미지도 `company_logo` 종류를 재사용한다 |
| `confirm_state` | none, confirmed, needs_reconfirm | foundation |
| `request_status` | open, in_progress, resolved | foundation |
| `material_space` | living, kitchen, bathroom, bedroom, entrance, balcony, utility, common, other, **bedroom_a, bedroom_b, bedroom_c, bedroom_d, bathroom_a, bathroom_b, bathroom_c, dressing, all_bedrooms, all** | 굵은 값은 `20261130000100`에서 끝에 추가됐다. 기존 bedroom·bathroom 값은 지우지 않고 남겼다 |
| `photo_phase` | **before_demolition**, demolition, plumbing, electrical, carpentry, tile, paint, film, wallpaper, flooring, furniture, lighting, finishing, other | `before_demolition`은 `20261130000100`에서 demolition 앞에 추가됐다 |
| `portfolio_status` | draft, published | `20261108000100` |
| `portfolio_image_role` | gallery, before, after | `20261108000100` |
| `portfolio_main_zone` | slide, case, unsorted | `20261130000200` |

열거형이 아니고 CHECK로 묶인 텍스트 값: `companies.status`, `company_members.portfolio_access`, `schedule_events.progress`, `photos.uploader_role`, `notifications.type`, `admin_audit_events.action`, 각종 tone/font/layout 컬럼, `*_requests.status`.
### 함수·RPC

모든 함수는 `set search_path = ''`이다. 표의 "DEF"는 SECURITY DEFINER, "INV"는 SECURITY INVOKER(기본값)다.

#### 1) 클라이언트·서버가 호출하는 public RPC (50개)

| RPC | 인자 → 반환 | 보안 | 하는 일 | 실행 권한 | 최종 정의 |
|---|---|---|---|---|---|
| `create_company_with_owner` | (p_user, p_company_name, p_slug, p_display_name) → uuid | DEF | 셀프 가입: 업체(status='pending')+settings+owner 구성원을 만들고 표시 이름을 설정. slug가 겹치면 `slug_taken` | service_role | `20261024000110` |
| `accept_invitation` | (p_user, p_token_hash) → jsonb{company_id,project_id,area} | DEF | 초대 검증(없음·이미 사용·만료·이메일 불일치·초대자 권한 상실) 뒤 구성원 또는 참여자를 upsert하고 수락 기록 | service_role | foundation |
| `can_issue_password_reset` | (p_actor, p_company, p_target) → bool | DEF | 관리자가 비밀번호 재설정 링크를 발급할 수 있는 대상인지 판정. 어떤 업체의 owner나 다른 업체 구성원은 제외하고, 다른 업체에도 참여한 참여자도 제외 | service_role | `20261013000100_a_password_reset_scope` |
| `company_storage_usage` | (p_company) → bigint | DEF | 업체의 ready 파일 용량 합계. manager 이상만 | authenticated | foundation |
| `my_inactive_companies` | () → table(id,name,status) | DEF | 내가 속한 업체 중 아직 승인되지 않았거나 정지된 업체(안내용) | authenticated | `20261024000110` |
| `set_company_status` | (p_company, p_status) → void | DEF | 업체 승인·정지(system_write) | service_role | `20261024000110` |
| `assign_external_participant` | (p_project, p_email, p_role, p_can_confirm, p_valid_from, p_valid_until) → uuid | DEF | 편집자가 이메일로 고객 또는 시공팀 계정을 배정(upsert, 회수된 배정은 되살림). 같은 업체 구성원은 거부 | authenticated | `20261024000110` |
| `update_participant_name` | (p_project, p_participant, p_display_name) → void | DEF | 편집자가 고객·시공팀의 표시 이름을 수정. 업체 구성원, 회수된 참여, 익명화된 계정은 거부 | authenticated | `20261029000100_a_participant_name` |
| `project_brief` | (p_project) → table(id,company_id,name,site_address,is_public,archived_at) | DEF | 접근 판정용 최소 정보(편집자·고객·시공팀) | authenticated | `20261013000110_a_field_project_scope` |
| `field_projects` | () → table(id,company_id,name,site_address) | DEF | 내가 유효하게 배정된 시공 현장 목록 | authenticated | `20261013000110` |
| `request_project_create` | (p_company, p_note='') → uuid | DEF | pm이 생성 권한을 요청. 대기 중인 요청이 있으면 그 id를 돌려줌 | authenticated | `20261025000110` |
| `set_project_create_permission` | (p_member, p_allowed) → void | DEF | manager가 pm의 생성 권한을 켜고 끔. 대기 요청도 승인·거절 처리 | authenticated | `20261025000110` |
| `decide_project_create_request` | (p_request, p_approve) → void | DEF | manager가 요청을 승인·거절. 승인하면 권한이 켜짐 | authenticated | `20261025000110` |
| `create_design` | (p_project, p_title, p_description, p_file, p_note, p_is_public) → uuid | DEF | 도안과 1번 버전을 함께 만들고 파일을 연결 | authenticated | `20261006000200` |
| `add_design_version` | (p_design, p_file, p_note) → uuid | DEF | 새 버전 추가, current_version+1. 확정 상태였으면 needs_reconfirm으로 바꾸고 확정을 무효화('new_version') | authenticated | `20261006000200` |
| `set_main_design` | (p_design) → void | **INV** | 대표 도안 지정(기존 대표는 해제) | authenticated | `20261024000300` |
| `reorder_designs` | (p_project, p_ids uuid[]) → void | **INV** | 받은 순서대로 sort_order를 0,1,2…로 | authenticated | `20261024000300` |
| `confirm_target` | (p_target_type, p_target_id, p_revision) → uuid | DEF | 확정권 고객의 확정. 공개·미보관이고 리비전이 일치해야 하며 이미 확정이면 거부. confirmations에 넣고 confirm_state를 confirmed로 | authenticated | `20261006000200` |
| `request_reconfirm` | (p_target_type, p_target_id, p_reason) → void | DEF | 편집자가 재확인을 요청(사유 1~500자): 확정 무효화 후 needs_reconfirm | authenticated | `20261006000200` |
| `create_estimate` | (p_id, p_version_id, p_project, p_title, p_version_label, p_change_note, p_file, p_is_public) → int | **INV** | 견적과 첫 버전을 한 트랜잭션으로. RLS와 트리거가 그대로 적용됨(결과적으로 manager만 가능) | authenticated | `20261024000200_b_create_estimate` |
| `field_sites` | () → table(id,company_id,company_name,name,site_address,valid_from,valid_until,today_events text[]) | DEF | 시공팀 현장 목록. 일정 탭이 켜진 현장만 오늘 일정 제목을 넣음 | authenticated | `20261026000200` |
| `field_site` | (p_project) → table(…, page_tone, show_*, photo_auto_public) | DEF | 시공팀 현장 1곳의 머리글·탭 정보 | authenticated | `20261026000200` |
| `field_schedule` | (p_project) → table | DEF | 일정 탭이 켜졌을 때 보관 안 된 일정 전체(공개 여부와 무관) | authenticated | `20261026000200` |
| `field_designs` | (p_project) → table(id,title,description,confirmed_version,original_file_id,preview_file_ids[],preview_labels[]) | DEF | 확정된 도안만 | authenticated | `20261026000200` |
| `field_materials` | (p_project) → table(단가 제외) | DEF | 확정된 자재만(unit_price 없음) | authenticated | `20261026000200` |
| `is_platform_admin` | () → bool | DEF | 사이트 관리자인지 | authenticated | `20261026000100` |
| `admin_dashboard` | () → table(companies,users,projects,storage_bytes,signups_7d,suspended_users) | DEF | 관리자 대시보드 숫자 | authenticated(+관리자 검사) | `20261026000100` |
| `admin_companies` | (p_search, p_limit=50, p_offset=0) → table | DEF | 업체 목록, 소유자·인원·용량·한도. **status 열은 반환하지 않음** | 〃 | `20261026000100` |
| `admin_company_members` | (p_company) → table | DEF | 소유자 변경 후보 | 〃 | `20261026000100` |
| `admin_change_company_owner` | (p_company, p_new_owner) → void | DEF | 소유자 교체(기존 소유자는 manager로) 후 기록 | 〃 | `20261026000100` |
| `admin_users` | (p_search, p_limit, p_offset) → table | DEF | 사용자 목록(이메일·최근 로그인·소속·참여 수·관리자 여부) | 〃 | `20261026000100` |
| `admin_set_user_suspended` | (p_user, p_suspended) → void | DEF | 정지·해제(본인은 대상 불가) | 〃 | `20261026000100` |
| `admin_anonymize_user` | (p_user) → void | DEF | 익명화(유일한 소유자는 거부) | 〃 | `20261026000100` |
| `admin_log_password_reset` | (p_user) → void | DEF | 재설정 링크 발급 기록만 남김 | 〃 | `20261026000100` |
| `admin_update_site_settings` | (bigint, int, bigint, bigint) → void | DEF | 사이트 한도 변경 후 기록 | 〃 | `20261026000100` |
| `admin_set_company_quota` | (p_company, p_quota_bytes) → void | DEF | 업체별 한도 upsert 후 기록 | 〃 | `20261026000100` |
| `admin_cleanup_candidates` | () → table | DEF | 정리 대상 파일: rejected이거나, 24시간 넘게 연결되지 않았고 파생본·로고로 참조되지 않는 파일 | 〃 | `20261026000100` |
| `admin_purge_files` | (p_ids uuid[]) → int | DEF | 후보 파일 행을 **DELETE** | 〃 | `20261026000100` |
| `admin_purge_read_notifications` | (p_days=90) → int | DEF | 읽은 지 N일(최소 30) 지난 알림을 **DELETE** | authenticated(관리자) + service_role/cron | `20261026000100` |
| `admin_audit` | (p_limit=100, p_offset) → table | DEF | 관리 기록 목록 | authenticated(관리자) | `20261026000100` |
| `withdraw_me` | () → void | DEF | 본인 탈퇴 = 익명화 + 기록 | authenticated | `20261026000100` |
| `admin_company_portfolio` | (p_company) → jsonb | DEF | 업체 상세의 '공개 홈페이지' 칸 | authenticated(관리자) | `20261108000900` |
| `admin_set_portfolio_site_name` | (p_company, p_name) → void | DEF | 홈페이지 이름 변경 후 기록 | 〃 | `20261108000900` |
| `admin_set_portfolio_business_lock` | (p_company, p_locked) → timestamptz | DEF | 대표자·사업자번호 잠금·해제 후 기록 | 〃 | `20261108000900` |
| `request_portfolio_access` | (p_company, p_level, p_note='') → uuid | DEF | pm이 works 또는 full 단계를 요청. 대기 중이면 단계만 갱신 | authenticated | `20261108000300` |
| `set_portfolio_access` | (p_member, p_level) → void | DEF | manager가 pm의 단계를 지정. 대기 요청은 지정 단계 이상이면 승인, 아니면 거절 | authenticated | `20261108000300` |
| `decide_portfolio_access_request` | (p_request, p_approve) → void | DEF | 요청 승인(요청한 단계로) 또는 거절 | authenticated | `20261108000300` |
| `get_public_portfolio` | (p_slug) → jsonb{company, mainSlides, mainCases, works[]} | DEF | 공개 홈페이지 목록. is_public 업체, published·미보관 사례만, 안전한 열만 반환 | **anon**, authenticated | `20261130000200` |
| `get_public_portfolio_work` | (p_slug, p_work) → jsonb | DEF | 공개 사례 상세(사진 목록 포함) | **anon**, authenticated | `20261108000400_a_portfolio_footer` |
| `portfolio_viewer` | (p_slug) → jsonb{role: guest/none/staff/customer, projects?} | DEF | 지금 보는 사람과 이 업체의 관계(헤더 버튼용) | **anon**, authenticated | `20261108000200_a_portfolio_viewer` |

#### 2) RLS 헬퍼·판정 함수 (private 스키마, 모두 DEF·stable)

| 함수 | 판정 내용 | 최종 정의 |
|---|---|---|
| `today_kst()` | `now()`의 Asia/Seoul 날짜 | foundation |
| `is_system_context()` | service_role 요청이거나 `app.system_write=on`(INV) | foundation |
| `member_role_for(user, company)` | 제거되지 않은 구성원의 역할. **업체 status='approved'일 때만** | `20261024000110` |
| `is_company_staff/manager/owner(company)`, `is_company_manager_for(user, company)` | 위 함수 기반. manager는 owner 또는 manager | foundation |
| `has_participation_for(user, project, role)` | 미회수 + KST 기준 기간 안 + 승인된 업체 | `20261024000110` |
| `can_edit_project_for(user, project)` | 업체 manager 이상이거나, (구성원이면서 유효한 pm 참여) | foundation |
| `can_edit_project(project)` | 위 함수를 auth.uid()로. **고객 미리보기 헤더가 붙은 그 프로젝트에서는 false** | `20261029000200_a_customer_preview` |
| `can_view_as_customer(project)` | 유효한 customer 참여 + 프로젝트 공개 + 미보관. **또는** 미리보기 중인 그 프로젝트(미보관, 공개 여부 무관) | `20261029000200` |
| `is_field_on(project)` | 유효한 field 참여 + 미보관 | foundation |
| `can_confirm_on(project)` | 고객 열람 가능 + can_confirm 참여 | foundation |
| `can_see_profile(target)` | 본인, 같은 업체 구성원, 같은 프로젝트 참여자, 내가 편집하는 프로젝트의 참여자 | foundation |
| `can_see_company(company)` | 직원이거나 그 업체 프로젝트의 미회수 참여자 | foundation |
| `can_create_project_for/can_create_project` | owner·manager이거나 `can_create_projects`가 켜진 pm | `20261025000110` |
| `can_manage_estimates(project)` | 프로젝트 업체의 manager 이상 | `20261025000200_b_estimate_admin_only` |
| `project_company(project)` | 프로젝트의 company_id(files_insert에서 사용) | `20261013000110` |
| `can_view_file(files)` | ready 전이면 업로더 본인만 → company_logo는 can_see_company → 편집자는 전부 → 연결 전이면 업로더 → 시공팀 분기(field_can_view_owner) → `can_view_owner` | `20261026000200` |
| `can_view_owner(owner_type, owner_id)` | 동적 SQL로 `private.row_visible_<table>` 호출(INV 아님, plpgsql DEF) | foundation |
| `row_visible_designs/design_versions/design_previews/materials/estimates/estimate_versions/confirmations` | 편집자이거나 고객 공개 규칙(도안 버전·미리보기는 고객에게 현재 버전만) | `20261006000200` |
| `row_visible_requests` | 편집자이거나 (작성 고객 본인 + 미보관 + 고객 열람 가능) | `20261006000300` |
| `row_visible_photos` | 편집자, 또는 시공팀(미보관 사진 또는 본인이 보관한 사진), 또는 고객(공개·미보관) | `20261026000200` |
| `row_visible_schedule_events` | 편집자이거나 고객(공개·미보관) | `20261006000300` |
| `field_sees(project, what)` | is_field_on + project_field_settings의 해당 탭이 켜졌는지 | `20261026000200` |
| `field_can_view_owner(type, id)` | 시공팀이 확정 도안의 현재 버전·미리보기, 확정 자재 이미지 파일을 볼 수 있는지 | `20261026000200` |
| `customer_can_see_photo(photo)`, `customer_commented(photo, customer)` | 댓글 정책용 | `20261025000400` |
| `is_platform_admin()`, `require_platform_admin()` | 관리자 판정과 예외 발생 | `20261026000100` |
| `company_quota_bytes(company)` | 업체 한도 → 사이트 기본값 → null | `20261026000100` |
| `portfolio_level_for/portfolio_level(company)` | 'full'(owner·manager) / pm의 portfolio_access / null | `20261108000300` |
| `portfolio_can_edit_work(company, project, status)` | full이면 true. works이면 draft이면서 내가 유효한 pm인 프로젝트의 사례일 때만 | `20261108000300` |
| `preview_project()`, `has_preview_header()` | `x-customer-preview` 요청 헤더 + 읽기 전용 트랜잭션 + 진짜 편집자일 때 프로젝트 id(has_preview_header는 INV) | `20261029000200` |
| `is_sole_owner_somewhere(user)` | 어떤 업체의 유일한 owner인지 | `20261026000100` |
| 값 검사(immutable, INV): `valid_home_sections`, `valid_home_theme`, `valid_page_tone`, `valid_page_images`, `valid_sns_links`, `valid_page_labels`; `page_images_ok`(DEF: 같은 업체의 ready company_logo인지) | CHECK·트리거용 | 각 도입 파일 |
| 공용 내부 동작(DEF): `notify_participants`, `attach_file`, `invalidate_confirmation`, `admin_log`, `anonymize_user`, `cleanup_file_ids`, `portfolio_company_json`, `portfolio_main_json`, `set_portfolio_business_lock`(service_role 전용) | 알림 생성, 파일 연결(같은 프로젝트·ready·미연결·업로더 본인·허용 종류만), 확정 무효화, 관리 기록, 익명화(이름 '탈퇴한 사용자', 고객 카드 연락처 삭제, 구성원 제거, 참여 회수), 공개 JSON 생성 | 각 도입 파일 |

> 실행 권한: `20261006000900_a_grants_hardening`에서 public 함수의 PUBLIC/anon/authenticated 실행 권한을 일괄 회수하고 필요한 것만 다시 GRANT했다. private 스키마는 `usage`와 당시 존재하던 함수 전체 실행 권한을 authenticated·service_role에 줬다. 이후 마이그레이션도 같은 패턴을 반복한다. 기본 권한(default privileges)에 따라 새로 만드는 public 함수는 기본적으로 실행할 수 없다.
> 삭제된 함수: `home_background_ok`, `company_settings_background_check`, `project_background_check`(`20261025000100`에서 drop).

#### 3) 트리거 함수

트리거 섹션에 정리했다. 주요 함수: `touch_row`, `guard_immutable`, `guard_system_columns`, `set_scope_from_project`, `set_scope_from_parent`, `set_created_by`, `audit_row`, `handle_new_user`, `project_defaults`, `project_add_creator`, `participant_checks`, `participant_notify`, `guard_owner_role`, `invitation_supersede`, `client_project_scope`, `company_logo_check`, `file_inherit_owner`, `file_status_guard`, `material_*`, `estimate_version_*`, `design_preview_attach`, `design_unset_main_on_archive`, `request_*`, `photo_*`, `schedule_defaults`, `notify_*`, `field_settings_defaults`, `guard_account_state`, `portfolio_*_check`, `portfolio_access_on_insert`, `company_settings_page_images_check`, `project_page_images_check`.
### 트리거

BEFORE 트리거는 이름의 알파벳 순서대로 실행된다. 마이그레이션은 이 성질을 이용해 `a_*` → `b_*` 순서를 의도적으로 맞춘다.

#### 공통 패턴

| 목적 | 트리거 이름 / 함수 | 적용 테이블 |
|---|---|---|
| company_id(·project_id) 강제 복사 | `scope` BEFORE INSERT / `set_scope_from_project` | projects 하위: project_participants, designs, materials, estimates, requests, photos, schedule_events, project_field_settings |
| 〃 (부모 행에서 복사) | `scope` / `set_scope_from_parent(parent, fk)` | design_versions·design_previews(←designs), estimate_versions(←estimates), request_corrections·request_replies(←requests), portfolio_images(`a_scope`, ←portfolio_works) |
| version+1, updated_at 갱신 | `touch` BEFORE UPDATE / `touch_row` | profiles, companies, company_settings, company_members, projects, project_participants, clients, designs, materials, estimates, estimate_versions, requests, photos, schedule_events, company_portfolios, portfolio_works, portfolio_images, portfolio_main_photos |
| 변경 금지 컬럼 | `immutable` / `guard_immutable(cols…)` | profiles(id), companies(id,slug,created_by), company_members(company_id,user_id), projects(company_id,created_by), project_participants(company_id,project_id,user_id,role), invitations(company_id,project_id,email,member_role,participant_role,token_hash,created_by), clients(company_id,created_by), client_projects(company_id,client_id,project_id,created_at), notifications(read_at 외 모두), files(company_id,project_id,kind,bucket,path,uploaded_by), designs/materials/estimates(company_id,project_id,created_by), estimate_versions(+estimate_id,version_no,file_id,uploaded_by), design_previews(+design_id,design_version_id,file_id), requests(company_id,project_id,author_id,title,body,created_at), photos(company_id,project_id,file_id,thumb_file_id,uploaded_by,uploader_role), schedule_events(company_id,project_id,created_by), project_field_settings(project_id,company_id,id), company_portfolios(company_id), portfolio_works(company_id,project_id,created_by), portfolio_images(company_id,work_id,source_file_id,path,thumb_path,created_by), portfolio_main_photos(company_id,path,thumb_path,created_by) |
| 시스템 전용 컬럼(시스템 문맥 밖에서는 변경 불가) | `system_cols` 등 / `guard_system_columns` | designs(confirm_state,current_version), companies(status), profiles(must_change_password,temp_password_expires_at), company_members(`guard_create_permission`: can_create_projects, `guard_portfolio_permission`: portfolio_access) |
| 감사 기록 | `audit` AFTER INSERT/UPDATE / `audit_row` | companies, company_settings, company_members, projects, project_participants, invitations, clients, client_projects, designs, design_versions, design_previews, materials, estimates, estimate_versions, confirmations, requests, photos, schedule_events, project_field_settings, company_portfolios, portfolio_works, portfolio_images, portfolio_main_photos. request_corrections·request_replies는 INSERT만. **기록하지 않는 테이블**: files, notifications, photo_comments, profiles, *_requests, 사이트 관리 테이블 |
| created_by·작성자 강제(auth.uid()) | `a_created_by`/`set_created_by`, `a_defaults` | clients, estimates, design_previews(set_created_by). materials(`material_insert_defaults`: confirm_state=none, revision=1), requests(author_id, status=open), request_corrections/replies(author_id), schedule_events(created_by), projects(`project_defaults`) |

#### 테이블별 특수 트리거

| 테이블 | 트리거 | 하는 일 | 최종 정의 |
|---|---|---|---|
| `auth.users` | `on_auth_user_created` AFTER INSERT | profiles 생성(display_name = 메타데이터 또는 이메일 앞부분, locale) | foundation |
| `projects` | `a_defaults` BEFORE INSERT | 값이 비어 있거나 컬럼 기본값이면 업체 템플릿(안내문·home_sections·home_theme·page_images·page_tone)을 복사하고 created_by를 강제 | `20261116000100` |
| 〃 | `b_page_images` BEFORE INSERT/UPDATE OF page_images | 값이 모두 같은 업체의 ready company_logo 파일인지 검사 | `20261025000100` |
| 〃 | `add_creator` AFTER INSERT | 생성자를 pm 참여자로 자동 등록 | foundation |
| `company_settings` | `page_images` BEFORE UPDATE | 위와 같은 page_images 검사 | `20261025000100` |
| `companies` | `logo` BEFORE UPDATE OF logo_file_id | 같은 업체의 ready company_logo인지 검사 후 files.owner를 연결 | foundation |
| `company_members` | `owner_guard` | owner 역할의 부여·변경·제거 금지(시스템 문맥 제외) | foundation |
| 〃 | `portfolio_access_default` BEFORE INSERT | 시스템 문맥이 아니면 portfolio_access='none' | `20261108000300` |
| `profiles` | `account_state` | suspended_at·anonymized_at은 시스템 문맥에서만 변경 | `20261026000100` |
| `project_participants` | `checks` BEFORE INSERT | role=pm이면 업체 구성원이어야 함 | foundation |
| 〃 | `notify` AFTER INSERT/UPDATE OF valid_from,valid_until,revoked_at,can_confirm | 대상 1명에게 assignment_changed 알림 | `20261013000130_a_assignment_notify` |
| `invitations` | `supersede` AFTER INSERT | 같은 업체·프로젝트·이메일의 이전 미사용 초대를 revoke | foundation |
| `client_projects` | `scope` BEFORE INSERT | 고객 카드와 프로젝트가 같은 업체인지 검사 후 company_id 설정 | foundation |
| `files` | `a_inherit_owner` BEFORE INSERT | 파생 파일(썸네일)이 원본의 owner 연결을 물려받음 | `20261013000120` |
| 〃 | `b_status_guard` BEFORE UPDATE | status는 pending에서만 바뀜(되돌릴 수 없음) | `20261013000120` |
| `designs` | `b_unset_main` BEFORE UPDATE OF archived_at | 보관하면 is_main=false | `20261024000300` |
| 〃 | `notify_published`, `notify_reconfirm` | 알림 생성 규칙 참고 | `20261006000200` |
| `materials` | `b_core` BEFORE UPDATE | confirm_state·revision 직접 변경 금지. 핵심 필드(name,category,space,spec,quantity,unit,unit_price,image_file_id)가 바뀌면 revision+1. 확정 상태였으면 needs_reconfirm + 확정 무효화('core_changed') | `20261006000200` |
| 〃 | `attach` AFTER INSERT/UPDATE OF image_file_id | material_image 파일 연결 | `20261006000200` |
| `design_previews` | `attach` AFTER INSERT | design_version이 같은 도안의 것인지 검사하고 design_preview 파일 연결 | `20261006000200` |
| `estimate_versions` | `a_number` BEFORE INSERT | 견적 행을 잠근 뒤 version_no=max+1, uploaded_by 강제, 공개 상태면 published_at 기록 | `20261006000200` |
| 〃 | `b_publish` BEFORE UPDATE | 최초 공개 때 published_at 기록. 사용자는 바꿀 수 없음 | 〃 |
| 〃 | `attach` AFTER INSERT | estimate_pdf 파일 연결 | 〃 |
| `requests` | `b_target` BEFORE INSERT/UPDATE | 연결 항목이 같은 프로젝트의 공개·미보관 도안 또는 자재인지 검사. 이후 변경 금지 | `20261025000300` |
| 〃 | `c_status_guard` BEFORE UPDATE OF status | 허용된 전환만: open→in_progress/resolved, in_progress→resolved/open, resolved→in_progress. 위반하면 23514 | `20261013000300_c_request_status_guard` |
| `photos` | `a_defaults` BEFORE INSERT | uploaded_by 강제. 편집자면 'staff', 아니면 'field'이고 is_public = 시공팀 설정의 photo_auto_public | `20261026000200` |
| 〃 | `b_field_guard` BEFORE UPDATE | 편집자가 아니면 본인 사진만 수정 가능, 공개 여부 변경 불가, 보관은 비공개인 본인 사진에서만 한 번(되돌리기 불가) | `20261026000200` |
| 〃 | `attach` AFTER INSERT | photo_original 연결과 썸네일 일치 검사 | `20261006000300` |
| `photo_comments` | `a_defaults` BEFORE INSERT | 사진에서 project·company 복사, author_id·created_at 강제 | `20261025000400` |
| `project_field_settings` | `a_defaults` BEFORE INSERT/UPDATE | updated_at, updated_by=auth.uid() | `20261026000200` |
| `company_portfolios` | `check_business_lock` | INSERT 때는 잠금 없이 생성. business_locked_at 직접 변경 금지. 잠긴 상태에서는 대표자·사업자번호 변경 금지 | `20261108000600_a_portfolio_business_lock` |
| 〃 | `check_site_admin` | custom_logo_path는 자기 업체 폴더만. site_name은 시스템 문맥에서만 | `20261108000900` |
| `portfolio_works` | `check_level` → `check_row` | works 단계는 is_featured/status/sort_order를 못 바꿈. 원본 프로젝트가 같은 업체인지, 대표 사진이 이 사례의 미보관 사진인지, featured_limit 초과 여부 검사. consent_by는 auth.uid()로 강제 | `20261108000300`, `20261108000100` |
| `portfolio_images` | `a_scope` → `b_check` → `c_level` | 원본 파일(있을 때)이 같은 업체의 ready 이미지(photo_original/design_preview/material_image)인지, path 접두사 검사. works 단계는 사례의 원본 프로젝트 파일만 | `20261130000200`, `20261108000300` |
| `portfolio_main_photos` | `check_row` | path 접두사, 미보관 기준 메인(slide+case) 20장·전체 40장 한도(`main_photo_limit`) | `20261130000200` |
### 접근 정책(RLS)·스토리지

#### 테이블 공통 권한(GRANT)

- **anon**: 모든 public 테이블 권한을 회수했다(`20261006000900`, 이후 테이블도 개별 revoke와 default privileges). anon이 실행할 수 있는 것은 `get_public_portfolio`, `get_public_portfolio_work`, `portfolio_viewer` 세 RPC뿐이다.
- **authenticated**: 테이블에는 `select, insert, update`만 있고 **DELETE·TRUNCATE GRANT는 없다**(물리 삭제 없음).
  - INSERT 회수: audit_events(UPDATE도 회수), notifications, confirmations, design_versions, companies, company_settings, company_members. 이 테이블들은 RPC나 트리거로만 쓴다.
  - SELECT만 허용: project_create_requests, portfolio_access_requests, platform_admins, site_settings, company_quotas, admin_audit_events.
  - SELECT·INSERT만 허용: photo_comments.
- 각 테이블에 DELETE 정책은 하나도 없다.

#### 테이블별 정책

| 테이블 | 읽기(SELECT) | 추가(INSERT) | 수정(UPDATE) |
|---|---|---|---|
| profiles | `can_see_profile` | 정책 없음(트리거로만 생성) | 본인 행만. 상태·비밀번호 표시 컬럼은 트리거가 막음 |
| companies | `can_see_company`(직원·참여자) | 회수(RPC) | manager 이상. slug·status는 변경 불가 |
| company_settings | 직원 | 회수 | manager 이상 |
| company_members | 같은 업체 직원 또는 본인 행 | 회수(RPC: 업체 생성·초대 수락) | owner만. owner 역할과 권한 컬럼은 트리거로 보호 |
| projects | 편집자 또는 고객 열람 가능(시공팀은 제외, RPC로 최소 정보만) | `can_create_project` + created_by=본인 | 편집자 |
| project_participants | 편집자 또는 본인 행 | 편집자이고 role='pm'일 때만(고객·시공팀은 RPC) | 편집자 |
| project_field_settings | 편집자 | 편집자 | 편집자 |
| invitations | 업체 초대는 manager, 프로젝트 초대는 편집자 | 본인 created_by, 미수락·미회수. pm 초대는 manager, manager 초대는 owner, 프로젝트 초대는 편집자이면서 같은 업체 | 위와 같은 범위, 수락된 초대는 불가 |
| clients | 직원 | 직원 | 직원 |
| client_projects | 직원 | 편집자 | 편집자(보관 = 연결 해제) |
| designs | `row_visible_designs`(편집자, 또는 고객: 공개·미보관) | 정책 없음(RPC `create_design`) | 편집자 |
| design_versions | 편집자, 또는 고객: 현재 버전만 | 회수(RPC) | 정책 없음 |
| design_previews | 편집자, 또는 고객: 현재 버전 또는 공통 미리보기 | 편집자 + created_by=본인 | 편집자 |
| materials | 편집자, 또는 고객: 공개·미보관 | 편집자 | 편집자 |
| estimates | 편집자, 또는 고객: 공개된 버전이 1개 이상 | **manager 이상**(`can_manage_estimates`) | manager 이상 |
| estimate_versions | 편집자, 또는 고객: 공개·미보관 | manager 이상 | manager 이상 |
| confirmations | 편집자, 또는 대상을 볼 수 있는 고객 | 회수(RPC) | 정책 없음 |
| requests | 편집자, 또는 작성 고객 본인 | 고객 열람 가능 + author=본인 | 편집자(상태·보관만. 원문은 트리거로 불변) |
| request_corrections | 원 요청을 볼 수 있는 사람 | 원 요청 작성자 본인(미보관, 고객 열람 가능) | 정책 없음 |
| request_replies | 원 요청을 볼 수 있는 사람 | 편집자 + author=본인 | 정책 없음 |
| photos | `row_visible_photos` | uploaded_by=본인 + (편집자 또는 시공팀) | 편집자, 또는 시공팀 본인 사진(트리거가 추가로 제한) |
| photo_comments | 편집자, 또는 thread_owner=본인 + 사진을 볼 수 있는 고객 | 고객: 자기 스레드. 편집자: 이미 댓글을 단 고객의 스레드에 답글 | 회수 |
| schedule_events | 편집자, 또는 고객: 공개·미보관 | 편집자 | 편집자 |
| files | `can_view_file` | uploaded_by=본인, status=pending, 미연결. company_logo는 manager 이상(project 없음), photo_original은 편집자 또는 시공팀, photo_thumb는 불가(서버 생성), 나머지는 편집자. 모두 같은 업체여야 함 | 정책 없음(서버 service_role이 상태 갱신) |
| notifications | 수신자 본인 | 회수 | 수신자 본인(read_at만, 트리거) |
| audit_events | 프로젝트 이력은 편집자, 업체 이력은 manager 이상. 고객·시공팀은 볼 수 없음 | 회수 | 회수 |
| project_create_requests | 본인 또는 manager 이상 | 회수(RPC) | 회수 |
| platform_admins | 본인 행만 | 회수 | 회수 |
| site_settings | 로그인 사용자 전체(`using (true)`) | 회수 | 회수(RPC) |
| company_quotas | 관리자 또는 그 업체 manager 이상 | 회수 | 회수 |
| admin_audit_events | 사이트 관리자 | 회수 | 회수 |
| company_portfolios | 직원 | portfolio_level='full' | portfolio_level='full' |
| portfolio_works | 직원 | `portfolio_can_edit_work` + created_by=본인 | `portfolio_can_edit_work`(using·check 모두) |
| portfolio_images | 직원 | 상위 사례를 편집할 수 있을 때 | 상위 사례를 편집할 수 있을 때 |
| portfolio_main_photos | 직원 | manager 이상 | manager 이상 |
| portfolio_access_requests | 본인 또는 manager 이상 | 회수(RPC) | 회수 |

여기서 "편집자"는 `can_edit_project`(업체 owner·manager, 또는 유효한 pm 참여 구성원)다. 업체가 승인 상태(approved)가 아니면 구성원·참여 판정이 모두 거짓이 되므로, 대기·정지된 업체의 모든 사용자는 접근이 막힌다.

고객 미리보기: `x-customer-preview: <project>` 헤더가 붙은 읽기 전용 요청이 진짜 편집자에게서 오면, 그 프로젝트에 한해 편집자 권한이 꺼지고 고객 규칙으로 RLS가 평가된다(`20261029000200`).

#### 스토리지

| 버킷 | 공개 | 한도 | 정책 |
|---|---|---|---|
| `project-files` | 비공개 | 50MB(52428800) | `storage.objects` 정책이 없어 service_role(서버)만 접근한다. 브라우저는 서버가 발급한 서명 URL로만 업로드한다(추정: `uploadToSignedUrl`). 다운로드는 서버가 사용자 권한으로 files 행(RLS `can_view_file`)을 확인한 뒤 내려준다(추정) — foundation |
| `portfolio-public` | 공개(공개 URL로 누구나 읽기) | 3MB, `image/webp`만 | 쓰기·삭제는 service_role만(정책 없음) — `20261108000100` |
### 알림 생성 규칙

모두 `private.notify_participants`(행위자 본인은 제외, 현재 유효한 배정만 대상)나 직접 INSERT로 만든다. **고객 대상 알림은 프로젝트가 고객 공개 상태이고 보관되지 않았을 때만** 만든다.

| type | 언제 | 받는 사람 | object_type / object_id | 정의 |
|---|---|---|---|---|
| `assignment_changed` | project_participants INSERT, 또는 valid_from·valid_until·revoked_at·can_confirm 변경 | 그 참여자 1명(본인이 바꾼 경우 제외). 고객은 프로젝트가 공개·미보관일 때만. 회수·만료·시작 전 배정도 알림 | project_participants / 참여 id | `20261013000130` |
| `item_published` | designs·materials·estimate_versions가 공개 상태로 INSERT되거나 비공개→공개로 바뀔 때(미보관) | 유효한 고객 전원 | 테이블명 / 행 id | `20261006000200` |
| `reconfirm_requested` | designs·materials의 confirm_state가 needs_reconfirm으로 바뀔 때(새 버전, 핵심 필드 변경, PM 요청) | 확정권(can_confirm)이 있는 고객만 | designs/materials / id | `20261006000200` |
| `item_confirmed` | confirmations INSERT | 유효한 pm 참여자 | target_type / target_id | `20261006000200` |
| `request_created` | requests INSERT | pm | requests / id | `20261006000300` |
| `request_corrected` | request_corrections INSERT | pm | requests / request_id | 〃 |
| `request_replied` | request_replies INSERT | 요청 작성 고객 1명 | requests / request_id | 〃 |
| `request_status_changed` | requests.status 변경 | 요청 작성 고객 1명 | requests / id | 〃 |
| `photo_uploaded` | 시공팀(uploader_role='field')이 사진 INSERT | pm | photos / id | 〃 |
| `photo_published` | 사진이 공개 상태로 INSERT(시공팀 바로 공개 포함)되거나 비공개→공개로 바뀔 때(미보관) | 고객 전원 | photos / id | 〃 |
| `schedule_changed` (고객) | 공개·미보관 일정의 INSERT, 날짜·시간 변경, 비공개→공개 전환 | 고객 전원 | schedule_events / id | `20261026000200` |
| `schedule_changed` (시공팀) | 미보관 일정의 INSERT 또는 날짜·시간 변경이면서 그 프로젝트의 `show_schedule`이 켜져 있을 때(공개 여부와 무관) | 유효한 시공팀 전원 | schedule_events / id | `20261026000200` |
| `photo_commented` | 고객이 자기 스레드에 댓글 | pm | photos / photo_id | `20261025000400` |
| `photo_comment_replied` | 편집자가 고객 스레드에 답글 | 그 스레드의 고객 1명 | photos / photo_id | `20261025000400` |

- 알림 정리: 읽은 지 90일(최소 30일) 지난 알림을 `admin_purge_read_notifications`가 DELETE한다. pg_cron이 있으면 `purge-read-notifications`를 매일 18:00 UTC(03:00 KST)에 등록한다(`20261026000100`).
- 포트폴리오·사이트 관리·권한 요청(project_create/portfolio_access)에는 알림이 없다.
### DB 테스트

`supabase/tests/*.sql` 18개 파일이다. 각 파일은 `no_plan()`으로 트랜잭션 안에서 실행된 뒤 롤백된다. 괄호 안 숫자는 단언 호출의 대략적인 개수다. 대부분 owner1·pm1·pm2·cust1·cust2·field1·out1·stranger와 P1·P2·P3로 이루어진 공통 시드를 파일마다 복제해 쓴다.

| 파일 | 다루는 영역 |
|---|---|
| `a_core.test.sql` (~43) | 모든 테이블의 RLS 활성, anon 차단, 프로필·업체·구성원·프로젝트·참여자·초대·고객·파일·감사·알림 RLS와 업체 생성·초대 수락 RPC(TC-001~099, 900대) |
| `a_customer_preview.test.sql` (~16) | `x-customer-preview` 헤더 미리보기: 헤더 없음, 쓰기 트랜잭션에서는 무시, 읽기 전용에서 고객 규칙, 다른 프로젝트·잘못된 헤더 |
| `a_home_template.test.sql` (~28) | 고객 홈 템플릿: 기본값·CHECK, page_images·tone 검사, owner 저장, pm 거부, 새 프로젝트로 템플릿 복사, 직접 지정한 값 우선 |
| `a_p2_security_scope.test.sql` (~30) | 비밀번호 재설정 대상 범위, 시공팀의 프로젝트 열람 축소, ready 전 파일은 업로더만, 상태 되돌림 금지, 배정 알림, client_projects 보관, created_by 기본값 |
| `a_p3_designer_accounts.test.sql` (~27) | 업체 승인 대기·정지 시 권한 차단, `my_inactive_companies`, `set_company_status`, 첫 로그인 비밀번호 표시 보호, `assign_external_participant` |
| `a_p4_project_create_permission.test.sql` (~28) | pm 담당 프로젝트 범위, 프로젝트 생성 권한 기본값, 직접 변경 금지, 요청·승인·거절·켜기/끄기 RPC |
| `a_participant_name.test.sql` (~15) | `update_participant_name`의 정상·예외(회수·구성원·익명화·길이)·권한 거부 |
| `a_site_admin.test.sql` (~35) | 사이트 관리자 판별, 대시보드·업체, 정지·익명화, 본인 탈퇴, 사이트 설정, 파일·알림 정리, 관리 기록 |
| `b_designs_materials_estimates.test.sql` (~37) | 도안·버전·미리보기·자재·견적·확정 RLS, 확정·재확인 RPC, 핵심 필드 변경 시 재확인, 공개 알림(TC-100~199) |
| `b_p2_reconfirm.test.sql` (~14) | 재확인 후 같은 리비전 재확정(DB-01), 사유 500자(DB-02), estimates.created_by 트리거 |
| `b_p3_create_estimate.test.sql` (~13) | `create_estimate` 원자성, pm 거부·manager 허용 |
| `b_p3_design_space.test.sql` (~20) | 도안 space, 대표 도안 1개, 보관 시 대표 해제, `reorder_designs` |
| `c_field_access.test.sql` (~26) | 시공팀 현장 목록, 탭 설정 기본 꺼짐과 담당자만 설정, 켜진 탭 보기 전용, 사진 바로 공개, 본인 사진 보관, 일정 알림 |
| `c_p2_status_guard.test.sql` (~6) | 요청 상태 전환표 강제 |
| `c_p3_schedule_progress.test.sql` (~7) | 일정 progress: 편집자만 변경, 고객은 읽기만 |
| `c_p4_photo_comments.test.sql` (~18) | 사진 댓글·답글 작성 권한, 알림, 스레드 열람 범위 |
| `c_p4_request_target.test.sql` (~15) | 요청의 연결 항목 정상·예외(비공개·보관·다른 프로젝트·짝 불일치), 남의 메모 열람 차단 |
| `c_requests_photos_schedule.test.sql` (~30) | 요청·정정·답변·사진·일정 RLS, 원문 불변, 알림(TC-200~299) |

**테스트가 없는 영역**: 포트폴리오 전체(`20261108000100`~`20261209000200`: 권한 단계, featured_limit, 사업자 잠금, 메인 사진 한도, 공개 RPC, anon 실행), `20261116000100`(고객 홈 글꼴·순서), `20261130000100/000200`(열거형 추가, 동의 제약 제거, source_file_id null 허용).

`supabase/seed.sql`은 개발 전용이다. `app.seed_password`를 설정하지 않으면 중단된다. 계정 11개(OX, PM1, PM2, U1~U3, F1~F4, OY), 업체 X·Y, 프로젝트 P1·P2·Q1을 만든다. 도안·자재 등 B·C 영역 자료는 넣지 않는다.

## 5. 공통 규약·테스트

### 공통 규약

#### 결과·오류 계약 (`src/shared/contracts/errors.ts`)

- 모든 Server Action / Route Handler 반환: `ActionResult<T> = {ok:true, data:T} | {ok:false, error:{code, fieldErrors?, ref?}}`. 도우미 `ok()`, `fail(code, extra)`. 화면 문구 키 `errors.<CODE>`.
- `fieldErrors` 값은 `messages/<locale>/errors.json` 의 `field.*` 키(인자 필요 시 `'field.tooLong|120'`). `ref` 는 서버 로그 상관관계 ID(10자), 사용자에게 "문의 코드"로만.

| 코드 | 의미 (`messages/ko/errors.json`) |
|---|---|
| UNAUTHENTICATED | 로그인 필요/세션 만료 (로그인 실패도 이것 하나) |
| FORBIDDEN | 권한 없음 (존재를 숨길 때는 NOT_FOUND) |
| NOT_FOUND | 없음 또는 볼 수 없음 |
| VALIDATION_FAILED | 입력 검증 실패 (fieldErrors 포함) |
| VERSION_CONFLICT | 낙관적 잠금 실패 → 최신 불러오기 |
| STALE_REVISION | 확정 대상이 바뀜 → 다시 확인 후 확정 |
| ALREADY_CONFIRMED | 이미 확정됨 |
| FILE_TYPE_REJECTED / FILE_TOO_LARGE / FILE_CORRUPT / FILE_NOT_READY | 파일 형식·크기·손상·처리 중 |
| INVITE_INVALID | 초대 없음·만료·폐기(구분 안 함) |
| INVITE_USED / INVITE_EMAIL_MISMATCH | 사용된 초대 / 이메일 불일치 |
| SLUG_TAKEN | 주소명 중복 |
| RATE_LIMITED | 요청 제한 |
| CONFLICT | 일반 중복·현재 상태에서 불가 (가입 실패 중립 응답 포함) |
| INTERNAL | 예상 못 한 오류(상세는 로그) |

- `mapDbError`: `P0001` 메시지 → `DB_MESSAGE_MAP`(forbidden, project_not_found, stale_revision, already_confirmed, not_confirmed, reason_required, invalid_target, archived, file_*, scope_mismatch, invite_*, slug_taken, owner_role_locked, pm_must_be_member, featured_limit, business_locked, not_found), `immutable_column:`/`system_column:` 접두 → FORBIDDEN. SQLSTATE `42501`→FORBIDDEN(RLS), `23505`→CONFLICT, `23514`/`23503`/`22P02`→VALIDATION_FAILED, `PGRST116`→NOT_FOUND, 그 외 INTERNAL.
- 액션 도우미 (`src/shared/lib/action.ts`): `parseInput(schema, raw)`(zod → `VALIDATION_FAILED`+fieldErrors, 키 없는 메시지는 `field.invalid`), `dbFail(msg, error, fields)`(ref 생성·warn 로그·원문 비노출), `formToObject(FormData)`.

#### 도메인 상수 (`src/shared/contracts/domain.ts`, DB 열거형의 TS 사본 — DB 가 원본)

- 역할·상태 열거형(위 절들), `CONFIRM_STATES = none|confirmed|needs_reconfirm`, `REQUEST_STATUSES` + 허용 전환 `REQUEST_TRANSITIONS`, `MATERIAL_SPACES`(19값) / `DESIGN_SPACE_OPTIONS` / `MATERIAL_SPACE_OPTIONS` / `SPACE_GROUPS`, `PHOTO_PHASES`(14), `HOME_SECTION_KEYS`, `FILE_KINDS`(7).
- `FILE_RULES`: design_original 50MB(CAD·3D·이미지·PDF·AI·PSD 확장자), design_preview·material_image·photo_original 20MB 이미지, estimate_pdf 20MB PDF, company_logo 1MB 이미지. `IMAGE_MAX_PIXELS=40M`, `PHOTO_BATCH_MAX=20`, `THUMB_WIDTH=640`, `PDF_PREVIEW_MAX_EDGE=2400`.
- `INVITE_TTL_HOURS=72`, `SIGNUP_RATE_LIMIT`, `LOGIN_RATE_LIMIT`, `PASSWORD_RULE`, `SLUG_PATTERN`(소문자·숫자·하이픈 3~40자), `RESERVED_SLUGS`(13개), `BUSINESS_TZ='Asia/Seoul'`, `LOCALES`, `PAGE_SIZE=30`.

#### 연동 계약 (`src/shared/contracts/integration.ts`)

1. `AccessContext`/`ProjectAccess`(as: editor\|customer\|field, canConfirm, preview?)/`AccessApi`.
2. `ProjectHeaderData` — 프로젝트 셸 머리.
3. `SummaryItem` + `SummaryProvider.recent` / `NextScheduleProvider.next` / `DocumentsProvider.documents` — 호출자 권한(RLS)으로 조회, 별도 필터 없음.
4. `NotificationTarget`/`NotificationTargetResolver` + `NOTIFICATION_TARGET_OWNERS`.
5. 파일 업로드 `UploadIntentInput`/`UploadIntent`(버킷 `project-files`, 서명 토큰 2시간)/`FinalizedFile`/`FilesApi`.
6. 확정 권한: DB `private.can_confirm_on` 이 원본, 화면은 `canConfirm` 으로 버튼 표시만.

#### 화면 레지스트리·경로

- `SCREENS` (`src/shared/contracts/screens.ts`): id·parent·depth(0~4 정보 계층)·area·route·owner·reqs·status(active\|state\|retired)·titleKey. ID 재번호·재사용 금지. 모든 page 의 최상위 `<main data-screen-id>` 가 레지스트리와 일치해야 함(`src/features/core/registry.test.ts`). `EXCLUDED_SCREENS` 9개는 만들지 않음.
- `routes` 가 앱 내 URL 문자열을 만드는 유일한 곳. `withQuery`(`src/features/core/url.ts`)로 쿼리만 덧붙임. 화면 상태는 `?mode=new|edit` 등 쿼리(새 뎁스 아님) — `useSearchParamState` (`src/shared/hooks/use-search-param-state.ts`).
- Route Handler 리다이렉트는 상대 Location 만 (`redirectPath`, `src/shared/lib/redirect.ts` — 프록시 뒤 내부 주소 방지).

#### 공용 lib (`src/shared/lib`)

- 날짜 `dates.ts`: KST 기준. timestamptz 는 KST 로 바꿔 표시, `date`/`time` 달력 값은 변환 없음. `todayKst`, `toKstDate`, `formatDateTime/Date/CalendarDate/CalendarTime`, `weekdayOf`(일=0), `isWithin`(양 끝 포함).
- 금액 `money.ts`: `formatWon` (KRW 정수, ko `45,000원` / en `₩45,000`).
- 로그 `logger.ts`: JSON 한 줄, 허용 필드(ref·route·action·userId·companyId·projectId·objectId·code·dbCode·status·durationMs)만, `LOG_LEVEL`. `newRef()`.
- 요청 제한 `rate-limit.ts`: 메모리 sliding log(단일 인스턴스 전제, 재시작 시 초기화), 키 최대 10,000(차단 중 버킷은 축출 안 함), 클라이언트 IP 는 `X-Forwarded-For` 오른쪽에서 `TRUSTED_PROXY_HOPS`(기본 1) 번째.
- Supabase: `createServerSupabase()`(쿠키 세션, fetch 10초 타임아웃, 미리보기 헤더) — 서버 데이터 접근의 기본. `createBrowserSupabase()` 는 `uploadToSignedUrl` 전용. `createAdminSupabase()`(service_role, 60초 타임아웃)는 eslint 허용 파일만: `core/server/auth-actions.ts`, `files/server/**`, `admin/server/auth-admin.ts`, `portfolio/server/public-copy.ts` (+ `core/server/invitation-queries.ts` 는 인라인 eslint-disable) (`eslint.config.mjs`).
- 금지 패키지 목록·`eval` 금지·상대 경로 `../../` 금지 (`eslint.config.mjs`).

#### 데이터 쓰기 규약 (코드에서 확인된 반복 패턴)

- **낙관적 잠금**: 수정 입력에 `baseVersion`, `.eq('version', baseVersion).select('version').maybeSingle()` → 0행이면 `VERSION_CONFLICT`, 성공 시 새 `version` 반환 (예: `project-actions.ts`, `client-actions.ts`, `company-actions.ts`, `participant-actions.ts`, 포트폴리오 액션). 화면은 `ActionError` 의 [최신 내용 불러오기](`src/shared/ui/action-error.tsx`) + 폼 `key=version` 으로 재렌더.
- **클라이언트 UUID 생성(POL-038)**: 생성 폼이 열릴 때 id 를 만들고, 같은 id 재시도가 `23505` 면 같은 업체의 기존 행일 때만 성공 처리 (`createProject`, `createClient`, `createWork`).
- **삭제 대신 보관**: `archived_at`/`revoked_at`/`removed_at` 설정. 연결 해제도 행 보관(DB-08). 사이트 관리 정리(거절·미연결 파일, 90일 지난 읽은 알림)와 저장소 객체 삭제만 예외.
- 존재 숨김: 남의 업체·권한 없는 대상은 화면 404, 액션 `NOT_FOUND`.

#### 공용 UI (`src/shared/ui`)

- 상태 6종 `states.tsx`: `EmptyState`, `FilterEmptyState`, `ErrorState`, `ForbiddenState`, `NotFoundState`, `ConflictState`, `ListSkeleton` — 루트 `data-ui-key` `state-empty|state-filter-empty|state-error|state-forbidden|state-not-found|state-conflict`(E2E 가 문구 대신 판정).
- `FormSheet`(데스크톱 우측 ≤512px / 모바일 전체 화면, 포커스 가두기·Esc·닫히면 입력 초기화), `ConfirmDialog`(위험 동작 확인: bind 된 Server Action 또는 콜백), `form-parts.tsx`(`FormField`/`FormRow` aria 자동 연결·`FieldError` role=alert·`SubmitButton` 중복 제출 방지·`FormError`), `record-actions.tsx`(`ArchiveToggle` 보관은 확인·복원 즉시, `PublishToggle` role=switch), `ActionError`, `PageHeader`/`LoadMore`/`Breadcrumbs`, `SegmentedTabs`, `Section`, `Notice`, `StatusBadge`/`ToneBadge`(7톤, 라벨+아이콘), `DateText`/`PeriodText`, `SwitchField`, `FileDropArea`, `NoDrag`(사이트 전체 드래그 금지, 입력칸 예외), `test-intl.tsx`(테스트용 래퍼).

#### i18n 네임스페이스

`messages/{ko,en}/*.json` 18개: common, auth, errors, projects, clients, history, notifications, settings, files, designs, materials, estimates, requests, photos, schedule, admin, field, portfolio (`src/i18n/request.ts` `NAMESPACES`). ko·en 키 일치는 `npm run check:messages`(`scripts/check-messages.mjs`)가 검사.
### 테스트 구성

#### 명령 (`package.json`)

`test`=vitest run, `test:e2e`=playwright test, `check` = lint → typecheck → format:check → check:messages → test → build. `db:test` = `supabase test db --linked`(pgTAP).

#### 단위·컴포넌트 (Vitest) — `vitest.config.ts`

- jsdom, `@vitejs/plugin-react`, `@` 별칭, `server-only` 는 빈 모듈(`tests/server-only.ts`)로 대체, setup `tests/setup.ts`(jest-dom). 대상 `src/**/*.test.{ts,tsx}`, `tests/unit/**`.
- 테스트 파일은 기능 폴더 옆에 둔다: 총 121개 (core 28, portfolio 16, shared/ui 10, admin 5, field 4, 그 밖 B·C 기능).
- 코어가 다루는 범위: 접근 판정(`access.test.ts`, `access-rpc.test.ts`), 가입·초대 중립 응답과 시간 평준화(`auth-actions.test.ts`, `timing.test.ts`), 정규 slug(`canonical-slug.test.ts`), 생성 권한(`create-permission.test.ts`), 고객 미리보기 헤더(`customer-preview.test.ts`), 대시보드 계산(`dashboard.test.ts`), 외부 계정 생성·재발송·회수(`external-account.test.ts`), 초대 미리보기·수락 제한(`invitation.test.ts`), 첫 로그인(`login-first.test.ts`), 알림 영역·해석 동시성(`notification-queries.test.ts`), 참여자 액션(`participant-actions.test.ts`), 재설정 증명(`recovery.test.ts`), 화면 레지스트리·DB 열거형 일치·제외 화면(`registry.test.ts`), 스키마(`schema.test.ts`), 편집 범위 쿼리·고객 카드 경계(`scope-queries.test.ts`), 고객 홈·템플릿·폼 충돌 처리 등.
- 테스트 대역: `src/features/core/testing/fake-supabase.ts`(체인형 쿼리 빌더 대역 — "앱이 어떤 조건으로 묻는가"를 검사), `access-fixture.ts`(업체 X·Y, 프로젝트 P1·P2·Q1 고정 id). C 쪽 `src/features/requests/testing`(`createSupabaseFake`, `NotFoundSignal`)을 field 액션 테스트가 재사용.
- 포트폴리오: 권한 단계·뷰어 판정·파싱·격자·라벨·SNS·스키마·브랜드 색 대비(WCAG)·공개 사본 메타데이터 제거(`public-variants.test.ts`, node 환경)·컴포넌트.
- shared: 날짜·요청 제한·리다이렉트, UI 표준 컴포넌트 접근성·상태 키.
- DB 보안(RLS·RPC)은 pgTAP `supabase/tests/*.test.sql` 18개가 담당 (a_core, a_customer_preview, a_home_template, a_p2_security_scope, a_p3_designer_accounts, a_p4_project_create_permission, a_participant_name, a_site_admin, b_*, c_* …).

#### E2E (Playwright) — `playwright.config.ts`

- `tests/e2e/<a|b|c>/`, 직렬 실행, 재시도 0, 프로젝트 `desktop`(Desktop Chrome)·`mobile`(Pixel 7), locale ko-KR·Asia/Seoul, `npm run dev` 웹서버 재사용, baseURL `APP_ORIGIN`.
- dev Supabase + 통합 시드(`supabase/seed.sql`) 필요. 비밀번호는 `E2E_SEED_PASSWORD` 환경변수 — 없으면 시드 흐름 테스트는 skip. 판정은 문구가 아니라 `data-screen-id`·`data-ui-key`·`data-status`·role·HTTP 상태로(A-15).
- `a/a-core.spec.ts`: 랜딩·`/api/health`, 보안 헤더·CSP, 로그인 실패 무정보, PM-01→PM-03 진입, 남의 업체/미배정 프로젝트 404, pm 의 업체 설정 금지, 고객 비공개 프로젝트 404, 기간 만료 시공팀 차단.
- `b/b-core.spec.ts`(+`b/support.ts`): 자재 D3→D4→Sheet 전환, 360px 모바일, 견적 버전·다운로드(302+no-store, 비공개 404), 도안 A/B 비교 슬라이더 키보드, 자재 확정→단가 수정→재확인→재확정, 확정권 없는 고객.
- `c/*.spec.ts`(+`c/support/env.ts`): 시공팀 현장 선택·만료/회수 차단·업로드, 사진 부분 실패 재시도·고객 공개 범위, 요청 생성→답변→정정·다른 고객 차단, 일정 등록·수정과 전체 캘린더 일치·고객 공개 범위·360px.
## 6. 코드 기준 불일치·미완 항목

역공학 중 코드끼리 서로 맞지 않거나 반쯤 남은 부분. 고칠지는 결정이 필요하다.

### 6.1 동작이 비어 있는 것

| 항목 | 내용 | 근거 |
|---|---|---|
| 업체 승인 수단 없음 | 셀프 가입 업체는 `pending` 으로 생성되고 화면도 "승인되면…" 이라 안내하지만, 승인 함수 `set_company_status` 는 service_role 전용이고 앱에서 부르지 않는다. 사이트 관리 대시보드 '결정 대기'는 항상 비어 있고 `admin_companies` 는 `status` 를 돌려주지 않는다 | `create_company_with_owner`, `set_company_status` (migrations), `src/app/admin/(console)/(dashboard)/page.tsx` |
| 관리자 한도 설정 미적용 | `site_settings`·`company_quotas` 를 사이트 관리 화면 밖에서 읽지 않는다. 업로드 한도는 `FILE_RULES` 상수, PM-64 는 1GB 상수(`STORAGE_LIMIT_BYTES`). 업로드 시 저장공간 한도 검사 없음 | `src/shared/contracts/domain.ts`, `src/features/files` |
| 사이트 관리 목록 첫 쪽만 | 업체·계정·기록 목록이 50개만 보이고 다음 쪽 UI 없음 | `src/features/admin` |
| 약관·탈퇴 링크 없음 | `/terms`, `/privacy`, `/account/withdraw` 로 가는 링크가 UI 에 없음. 가입 동의 체크박스도 링크 없음 | `routes.legal`·`routes.withdraw` 사용처 없음 |
| 견적 PDF 업로드 권한 어긋남 | 파일 업로드(`files_insert`)는 pm 도 허용하지만 견적 생성은 owner/manager 만, `attach_file` 은 업로더=호출자 요구 → pm 이 올린 PDF 는 쓸 수 없음 | `20261025000200`, `attach_file` |

### 6.2 남은 열·코드

| 항목 | 내용 |
|---|---|
| `materials.unit_price` | DB 열·DB 핵심 필드 트리거·확정 스냅샷에는 있으나 화면·액션·조회에서 쓰지 않음. 앱의 `MATERIAL_CORE_FIELDS` 에도 없음 |
| `portfolio_works.consent_*` | 공개 시 동의 조건은 `20261130000100` 에서 없앴으나 열과 트리거의 `consent_by` 강제는 남음. 앱에서 읽지 않음 |
| `confirmations.snapshot` | 확정 시 기록하지만 앱에서 읽지 않음 |
| `material_space` 옛 값 | `bedroom`·`bathroom` 은 기존 데이터 표시용으로만 유지 (`SPACE_GROUPS`) |
| `estimate_versions.archived_at`, 비교 이미지 복원, 시공팀 본인 사진 보관 | DB 는 허용하지만 이를 쓰는 액션·UI 없음 |
| `createProjectInvite` | 화면에서 부르지 않음 (디자이너가 계정을 직접 만드는 방식으로 대체). 대기 초대 목록·폐기와 `invitations`·`accept_invitation` 은 여전히 사용 |
| `MaterialFormSheet` 의 `mode="edit"` | 자재 수정이 전용 페이지(PM-22)로 옮겨져 쓰이지 않음 |
| `field_projects` RPC | 새 `field_sites` 와 함께 아직 호출됨 |
| 문구 키 `auth.signup.slugPreview`·`slugHelp` | 주소 직접 입력 시절 문구. 지금은 자동 생성 |

### 6.3 일관성

| 항목 | 내용 |
|---|---|
| 시공팀 첫 화면 | 시공팀 셸은 홈을 FW-00(`/field`)으로 두지만 영역 선택·초대 수락은 `/field/photos`(FW-01)로 보냄 |
| 업체 slug 비교 | 프로젝트 layout 은 대소문자 무시·디코딩 비교(`normalizeSlug`), `requireEditorIn` 과 요청·사진·일정 PM 페이지는 원문 비교 → 대소문자가 다른 URL 이면 일부 탭만 404 (추정) |
| 액션 안 `notFound()` | `requireProjectAccess` 를 쓰는 액션(예: `saveFieldAccess`)은 권한이 없으면 `ActionResult` 대신 예외를 던짐 |
| 보관 액션 오류 | `setRequestArchived`·`setPhotoArchived`·`setScheduleEventArchived` 는 0행이면 무조건 `VERSION_CONFLICT` |
| 조용한 실패 | `createDesign` 은 공간 저장 실패를 로그만 남기고 성공 반환, 클라이언트 UUID 를 쓰지 않아 멱등이 아님. 요청·사진 summary provider 는 조회 오류 시 빈 목록 |
| 설정 메뉴 | PM-60 목록은 4개(포트폴리오 없음), 설정 탭 layout 은 5개 |
| 일정 공개 여부 | `field_schedule`·`field_sites.today_events` 는 일정 탭이 켜져 있으면 비공개 일정도 시공팀에게 돌려줌 (의도일 수 있음) |
| 변경이력·알림 공백 | `files`, `profiles`, `photo_comments`, `*_requests`, 사이트 관리 테이블은 감사 행·알림 없음 (사이트 관리 RPC 는 `admin_audit_events`) |

### 6.4 운영·환경

| 항목 | 내용 |
|---|---|
| 배포 | 실제 배포는 Vercel(GitHub 연동). 저장소에 Vercel 설정 파일은 없고, `render.yaml`·`.env.example`·일부 코드(`redirect.ts`, `rate-limit.ts`, health route)는 Render 를 전제로 함 |
| 환경변수 | `MAIL_API_KEY`·`MAIL_FROM`(`src/features/core/server/mail.ts`), `TRUSTED_PROXY_HOPS`(`src/shared/lib/rate-limit.ts`)는 코드가 읽지만 `.env.example` 에 없음. `NODE_VERSION`·`SUPABASE_DB_PASSWORD` 는 코드가 읽지 않음 |
| 요청 제한 | 프로세스 메모리 Map 기반. 서버리스(Vercel)에서는 인스턴스마다 따로라 효과가 약함 (추정) |
| admin 클라이언트 허용 목록 | `src/features/core/server/invitation-queries.ts` 는 허용 목록 대신 `eslint-disable` 로 import. eslint 오류 메시지의 허용 파일 목록이 실제 override 보다 짧음 |
| prefetch 요청 | proxy matcher 가 prefetch 를 제외해 세션 갱신·CSP 헤더를 받지 않음 |
| `site_settings` 정책 | authenticated 대상 `using (true)` 조회 정책 |
| 테스트 공백 | pgTAP 이 포트폴리오 마이그레이션과 `20261116*`·`20261130*` 을 다루지 않음. E2E 지원 파일이 없는 `tools/seed-extra.mjs` 를 언급 |
