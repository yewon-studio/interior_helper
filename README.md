<div align="center">

<img src="docs/images/banner.png" alt="인테리어 서포터 배너" width="100%">

<br>

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ecf8e?logo=supabase&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?logo=tailwindcss&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6e9f18?logo=vitest&logoColor=white)

**인테리어 업체와 고객이 프로젝트 정보를 한곳에서 확인하는 웹 서비스**
*A web service where interior companies and clients manage and view project information in one place.*

[데모](#데모) · [대표 화면](#대표-화면) · [주요 기능](#주요-기능) · [기술 스택](#기술-스택) · [기술적 하이라이트](#기술적으로-신경-쓴-부분) · [실행 방법](#실행-방법)

</div>

---

## 데모

- **주소:** <!-- TODO: 스테이징/운영 주소를 여기에 넣기. 없으면 "요청 시 시연"으로 바꾸기 -->준비 중
- **제작:** 박예원 (기획·설계·개발·배포 전 과정 1인 진행)

## 대표 화면

<!-- TODO: 캡처 이미지를 docs/images/ 에 넣고 아래 표의 주석을 풀어 주세요. 데모 데이터 화면만 사용하고 실명·실제 업체 정보는 가리세요. -->

<table>
  <tr>
    <td align="center"><b>공개 포트폴리오 (PC)</b></td>
    <td align="center"><b>공개 포트폴리오 (모바일)</b></td>
  </tr>
  <tr>
    <td align="center"><!-- <img src="docs/images/main-pc.png" width="100%"> -->캡처 준비 중</td>
    <td align="center"><!-- <img src="docs/images/main-mobile.png" width="60%"> -->캡처 준비 중</td>
  </tr>
  <tr>
    <td align="center"><b>포트폴리오 관리</b></td>
    <td align="center"><b>자재 수정</b></td>
  </tr>
  <tr>
    <td align="center"><!-- <img src="docs/images/manage.png" width="100%"> -->캡처 준비 중</td>
    <td align="center"><!-- <img src="docs/images/material-edit.png" width="100%"> -->캡처 준비 중</td>
  </tr>
</table>

---

## 만든 이유

인테리어 업체에서 디자이너는 고객에게 도안, 자재, 견적, 현장 사진을 메신저로 소통합니다. 또한 기존에 수정에 대해서 매번 캡처를 하여 ppt를 수정하는 번거로움이 있습니다. 
메신저에는 디자인 도안과 현장사진으로 넘쳐나고 용량 또한 부족합니다. 여러명 고객과 소통할때 한번에 연락이 들어오면 요구조건을 놓치는 일도 빈번합니다.  

> [!NOTE]
> 이 서비스는 **한 프로젝트의 정보를 한곳에 모으고, 업체·고객·시공팀이 각자 볼 수 있는 범위만 보게** 하는 것을 목표로 만들었습니다.

## 주요 기능

| 대상 | 기능 |
|---|---|
| **업체 관리자** | 프로젝트별 도안·자재·견적·요청·현장 사진·일정 관리<br>자재 수정 전용 페이지, 공간 14개와 공정(철거 전 포함) 선택<br>포트폴리오 관리: 메인 사진 보드(슬라이드·사례·미분류), 시공 사례 직접 만들기 |
| **고객** | 자기 프로젝트의 허용된 정보만 확인 |
| **공개 포트폴리오** | 업체별 주소(`/c/<업체 주소>`)로 메인 사진 슬라이드와 시공 사례 공개<br>한국어·영어 지원 |

## 기술 스택

| 분류 | 사용 기술 | 선택 이유 |
|---|---|---|
| 프레임워크 | Next.js 16, React, TypeScript | 화면과 서버 로직을 한 프로젝트에서 관리 |
| 데이터베이스·인증 | Supabase (PostgreSQL) | 권한 규칙을 DB에서 직접 걸 수 있음 |
| 스타일 | Tailwind CSS v4 | 일관된 디자인을 빠르게 적용 |
| 다국어 | next-intl | 한국어·영어 문구 분리 |
| 검증 | zod, vitest, pgTAP | 입력값 검사와 자동 테스트 |
| 배포 | Render | `render.yaml`로 배포 설정 관리 |

---

## 기술적으로 신경 쓴 부분

### 1. 업체·고객·시공팀별 데이터 접근 분리

- **문제:** 같은 서비스를 쓰지만 사람마다 볼 수 있는 데이터가 달라야 합니다.
- **해결:** 화면에서 숨기는 데 그치지 않고, DB 단계에서 접근 권한을 걸었습니다(Supabase RLS).
- **결과:** 화면 실수가 있어도 다른 업체·고객의 데이터는 조회되지 않습니다. DB 테스트로 확인합니다.

```mermaid
flowchart LR
    A[업체 관리자] --> D[(Supabase DB<br>접근 규칙 RLS)]
    B[고객] --> D
    C[시공팀] --> D
    D --> A2[자기 업체 데이터 전체]
    D --> B2[자기 프로젝트의 허용된 정보]
    D --> C2[배정된 현장 정보]
```

### 2. 대용량 사진 업로드

- **문제:** 서버 액션의 요청 크기 제한(1MB) 때문에 원본 사진은 올릴 수 없었습니다.
- **해결:** 브라우저에서 사진을 줄인 뒤 한 장씩 올리고, 서버에서 형식을 다시 검증해 웹용 크기(원본·썸네일)로 저장합니다.
- **결과:** 용량 제한 안에서도 사진 품질을 유지하며 안정적으로 올립니다.

```mermaid
flowchart LR
    P[사진 선택] --> S[브라우저에서 축소<br>긴 변 1800px, 약 1MB 이하]
    S --> U[한 장씩 업로드]
    U --> V[서버에서 형식 재검증]
    V --> W[웹용 변환<br>2000px + 썸네일 640px]
    W --> ST[(Storage 저장)]
```

### 3. 품질 관리 자동화

- **문제:** 기능이 늘수록 한국어·영어 문구 누락과 숨은 오류가 생기기 쉽습니다.
- **해결:** 한/영 문구 키 일치를 자동 검사하고, 테스트 909개와 타입·린트·빌드를 `npm run check` 한 번으로 돌립니다.
- **결과:** 수정 후 바로 문제를 확인할 수 있습니다.

---

## 개발 방식

<!-- TODO: 실제 작업 방식에 맞게 고쳐 주세요. -->
AI 도구를 활용해 개발했습니다. 요구사항 정리, 화면·데이터 설계 결정, 결과 검증과 배포는 직접 진행했습니다.
요구사항과 결정 사항은 `docs/` 문서로 남겨 두었습니다.

## 배운 점

<!-- TODO: 본인이 겪은 어려움을 2개 정도 적어 주세요. 예: 권한 설계, 배포 환경 설정 등 -->
- (작성 예정)
- (작성 예정)

## 다음 계획

- 스테이징 환경에서 전체 화면 점검 후 운영 배포
- 데모 주소와 화면 캡처 추가
- 알림·결제 등 업체 운영 기능 확장 검토

---

## 실행 방법

<details>
<summary><b>로컬에서 실행하기</b> (펼치기)</summary>

```bash
npm install
npm run env:init            # .env.local 값 채우기 (키는 코드나 채팅에 붙이지 않는다)
npx supabase login
npx supabase link --project-ref <내 ref>
npm run db:push             # 마이그레이션 적용
npm run dev                 # http://localhost:3000
```

변경 후에는 `npm run check`로 린트·타입·서식·문구·테스트·빌드를 한 번에 확인합니다.
운영 DB보다 스테이징에 먼저 적용합니다.

</details>

<details>
<summary><b>폴더 구조</b> (펼치기)</summary>

| 경로 | 내용 |
|---|---|
| `src/app/` | 화면(라우트) |
| `src/features/` | 기능별 코드 (프로젝트·자재·견적·사진·일정·포트폴리오 등) |
| `src/shared/` | 공통 계약·Supabase 클라이언트·유틸 |
| `supabase/migrations/` | DB 마이그레이션 (파일명 순서대로 적용) |
| `supabase/tests/` | DB 테스트 (pgTAP) |
| `messages/{ko,en}/` | 한국어·영어 문구 |

</details>

## 프로젝트 문서

[`docs/`](docs/) (제품 정의·화면 구조·아키텍처) · [`수정1차_변경내역.md`](docs/참고/수정1차_변경내역.md) · [`AGENTS.md`](AGENTS.md)
