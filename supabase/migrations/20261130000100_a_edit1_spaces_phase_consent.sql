-- =====================================================================
-- 20261130000100_a_edit1_spaces_phase_consent.sql
-- 수정1차 (2026-11-30) — 공간 목록 확장 · 철거 전 공정 · 고객 동의 제거
--   1) material_space : 침실 A~D · 욕실 A~C · 드레스룸 · 각 침실 · 전체 추가
--      (기존 bedroom·bathroom 값은 지우지 않는다 — 기존 데이터 유지, 새 선택 목록에서만 뺀다)
--   2) photo_phase    : 철거 전(before_demolition) 을 첫 공정으로 추가
--   3) portfolio_works_publish_consent 제거 — 공개에 고객 동의 기록이 필요 없다 (기존 consent_* 열·값은 유지)
-- =====================================================================

alter type public.material_space add value if not exists 'bedroom_a';
alter type public.material_space add value if not exists 'bedroom_b';
alter type public.material_space add value if not exists 'bedroom_c';
alter type public.material_space add value if not exists 'bedroom_d';
alter type public.material_space add value if not exists 'bathroom_a';
alter type public.material_space add value if not exists 'bathroom_b';
alter type public.material_space add value if not exists 'bathroom_c';
alter type public.material_space add value if not exists 'dressing';
alter type public.material_space add value if not exists 'all_bedrooms';
alter type public.material_space add value if not exists 'all';

alter type public.photo_phase add value if not exists 'before_demolition' before 'demolition';

alter table public.portfolio_works drop constraint if exists portfolio_works_publish_consent;
