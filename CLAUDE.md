# CLAUDE.md

## 원본(SoT)

판단 근거는 `INTENT.md`(무엇을·왜), `SPEC.md`(기술 구조), 소스코드뿐이다. 셋이 다르면 소스코드가 맞다.
그 밖의 문서, 커밋 메시지, 이슈, 기억은 참고하지 않는다.

## 규칙

- 커밋 메시지·PR 본문에 `Co-Authored-By: Claude …` 줄을 넣지 않는다.
- 커밋 전에 정적 검사를 돌리고 통과한 것만 커밋한다:
  `npm run lint && npm run typecheck && npm run format:check && npm run check:messages`

## 컨텍스트 맵

```
INTENT.md              제품 의도 — 누구를 위해, 무엇을, 왜
SPEC.md                기술 큰그림 — 스택, 요청 흐름, 권한, 데이터 규칙, 확장 체크리스트
src/
  proxy.ts             요청 전처리: CSP·보안 헤더, 세션 갱신
  app/                 라우트
    (public)/          랜딩, 약관, 포트폴리오 공개 페이지 /c/[slug]
    (auth)/            로그인, 가입, 초대, 비밀번호, 영역 선택, 관리자 로그인
    app/[company]/     업체 화면: 대시보드, 프로젝트, 고객, 캘린더, 이력, 알림, 설정
    portal/            고객 화면
    field/             시공팀 화면
    admin/             사이트 관리 콘솔
    account/ auth/ api/ portfolio-preview/   탈퇴, 인증 콜백, 파일·헬스, 포트폴리오 미리보기
  features/<기능>/      components/ · server/(조회·액션·접근 검사) · lib/ · schema.ts(zod)
    core               인증·접근 판정·프로젝트·참여자·고객 카드·대시보드·알림·이력·설정
    files              업로드·처리·다운로드 파이프라인
    designs materials estimates requests photos schedule   프로젝트 탭 기능
    field portfolio admin                                  시공팀, 포트폴리오, 사이트 관리
  shared/
    contracts/         domain.ts(상수·열거형) errors.ts routes.ts screens.ts integration.ts database.types.ts
    lib/               supabase 클라이언트 3종, dates·money, 로거, 요청 제한, 액션 헬퍼
    ui/                공통 UI(shadcn 기반)
  i18n/request.ts      로캘·네임스페이스
messages/{ko,en}/      화면 문구 (두 언어 키 집합 동일)
supabase/
  migrations/          스키마·RLS·트리거·RPC 원본 (적용된 파일은 수정 금지, 새 파일로 추가)
  tests/               pgTAP
  seed.sql             개발 DB 전용 시드
tests/                 Vitest setup·server-only 스텁, e2e/(Playwright). 단위 테스트는 소스 옆 *.test.ts(x)
scripts/               env 초기화, DB 타입 생성, 메시지 키 검사
```
