# 성능 개선 기록

공개 홈페이지(`/c/{업체}`)가 느리다는 체감에서 시작한 개선 기록이다. 단계마다 고치고, 배포한 뒤 같은 조건으로 다시 잰다.

## 측정 방법

- 도구: PageSpeed Insights (Lighthouse 13.7, **모바일**: Moto G Power 에뮬레이션 · 느린 4G 제한)
- 대상: `https://interior-helper-eta.vercel.app/c/welfare143-9fhm` (테스트 업체)
- 단계마다 3번 재서 **중앙값**을 적는다. 점수·시간 값은 잴 때마다 흔들리므로, 가장 안정적인 **네트워크 페이로드(총 전송량)** 를 함께 본다.
- 태그: 측정한 코드 시점에 `perf-before`, `perf-step1`, `perf-step2`, `perf-step3`

## 결과 요약

| 단계 | 태그 | 성능 점수 | FCP | LCP | TBT | Speed Index | 페이로드 |
|---|---|---|---|---|---|---|---|
| 개선 전 | `perf-before` | 93 | 1.4 s | 2.0 s | 10 ms | 5.1 s | 2,772 KiB |
| 1차: 글꼴 · 슬라이드 | `perf-step1` | 98 | 1.0 s | 1.9 s | 20 ms | 2.8 s | **697 KiB (−75%)** |

참고: 개발자 노트북의 Chrome DevTools(확장 프로그램 켜진 상태)에서는 점수 40 · LCP 14.6 s · TBT 1,470 ms 까지 나왔다. 같은 원인(아래)이 느린 기기·회선에서 크게 증폭된 결과로 본다.

## 개선 전 원인 진단

| # | 원인 | 영향 |
|---|---|---|
| 1 | 루트 레이아웃이 Pretendard 전체 파일(`PretendardVariable.woff2`, **2.0 MB**)을 모든 페이지에서 preload | 페이로드의 대부분 · LCP · Speed Index |
| 2 | 슬라이드 사진이 휴대폰에서도 긴 변 2000px 원본(display 변형)만 사용, `srcset` 없음 | LCP |
| 3 | `NextIntlClientProvider` 가 번역 문구 전체(약 140 KB)를 모든 페이지 HTML 에 실음 | TBT · 페이지 크기 |
| 4 | 공개 페이지를 요청마다 새로 만듦(DB 조회 + 렌더) | 첫 응답 시간 |
| 5 | 슬라이드가 같은 자리에 투명하게 겹쳐 있어 `loading="lazy"` 가 듣지 않고 모든 슬라이드 사진을 처음에 받음 | LCP · 페이로드 |

## 1차 — 글꼴 · 슬라이드 (원인 1, 5)

**바꾼 것**
- Pretendard 를 `next/font/local`(2 MB 통짜 파일 preload) 에서 **dynamic subset** 으로 교체. 92개 조각(`public/fonts/pretendard-subset/`) 중 화면에 쓰인 글자 묶음만 `unicode-range` 로 받는다 (`src/app/pretendard-subset.css`).
- 슬라이드는 처음에 **첫 장만** 그리고, 지금 사진이 다 뜨면 **다음 한 장**을 미리 받는다 (`PortfolioSlideshow.tsx`).

**대비책**
- 글꼴은 외부 CDN 이 아닌 우리 서버(`public/`)에서 내려줘 CSP `font-src 'self'` 를 그대로 지킨다. `--font-pretendard` 변수는 CSS 에서 직접 정의해 관리 셸의 노토 산스 덮어쓰기가 그대로 동작한다.
- 다음 사진을 미리 받아 두어 자동 넘김 때 빈 화면이 생기지 않게 했다. 하이드레이션 전에 이미 뜬 사진은 `complete` 로 한 번 더 확인한다.

**결과** (2026-12-13, PageSpeed 모바일 3회 중앙값)

| 지표 | 개선 전 | 1차 후 | 변화 |
|---|---|---|---|
| 페이로드 | 2,772 KiB | 697 KiB | −2,075 KiB (−75%) |
| Speed Index | 5.1 s | 2.8 s | −2.3 s |
| FCP | 1.4 s | 1.0 s | −0.4 s |
| LCP | 2.0 s | 1.9 s | 거의 같음 |
| 성능 점수 | 93 | 98 | +5 |

- 3회 값: 98 / 99 / 93점, LCP 1.9 / 1.9 / 3.2 s. 페이로드는 1회차에서 확인.
- 배포 화면 확인: 공개 페이지에서 Pretendard 조각 1개(약 37 KB)만 받음. 슬라이드 3장 중 사진은 2장(현재 + 다음)만 그려짐.
- LCP 는 거의 그대로다 → 첫 슬라이드 사진 크기(원인 2)가 남은 병목. 2차에서 다룬다.
