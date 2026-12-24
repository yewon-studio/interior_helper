-- 원본 → 변환본 조회(다운로드 라우트, attach_file, 정리 후보)용 색인
create index files_derived_from_idx on public.files (derived_from) where derived_from is not null;

-- 원본 하나에 종류별 변환본은 하나만 (동시 처리·변환 스크립트 재실행 대비)
create unique index files_image_variant_uniq on public.files (derived_from, kind)
  where kind in ('image_thumb', 'image_view');

-- 새 변환본 종류도 사용자가 직접 등록할 수 없다 (20261013000110 의 정책에서 이 조건만 넓힌다)
drop policy files_insert on public.files;
create policy files_insert on public.files for insert to authenticated
  with check (
    uploaded_by = (select auth.uid()) and status = 'pending' and owner_id is null
    and case
      when kind = 'company_logo' then project_id is null and private.is_company_manager(company_id)
      when kind in ('photo_original') then
        (private.can_edit_project(project_id) or private.is_field_on(project_id))
        and company_id = private.project_company(project_id)
      when kind in ('photo_thumb', 'image_thumb', 'image_view') then false   -- 변환본은 서버가 생성
      else private.can_edit_project(project_id)
        and company_id = private.project_company(project_id)
    end);
