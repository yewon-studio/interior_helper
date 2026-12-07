-- =====================================================================
-- 20261130000200_a_edit1_main_photos_direct.sql
-- 수정1차 (2026-11-30)
--   1) 사례 직접 만들기 — portfolio_images.source_file_id 를 비울 수 있게 (프로젝트 없이 사진을 바로 올린 사례)
--   2) 메인 사진 보드 — portfolio_main_photos : 메인 화면에 바로 올리는 사진 (프로젝트와 무관)
--        zone  slide(위 자동 넘김) · case(아래 사례 사진) · unsorted(미분류: 올려만 두고 아직 안 씀)
--        also_case : 슬라이드 사진을 아래 사례 구역에도 함께 보임
--        메인에 보이는 사진(slide·case) 합계는 최대 20장 (트리거), 미분류까지 합쳐 최대 40장
--   3) 공개 RPC get_public_portfolio 에 mainSlides · mainCases 추가
-- 원칙: DELETE 정책 없음(보관만) · 공개 버킷 쓰기는 서버 service_role 만
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 사례 직접 만들기
-- ---------------------------------------------------------------------
alter table public.portfolio_images alter column source_file_id drop not null;

create or replace function private.portfolio_image_check() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- 원본이 있으면(프로젝트에서 만든 사본) 같은 업체의 ready 이미지여야 한다. 직접 올린 사진은 원본이 없다
  if new.source_file_id is not null and not exists (
    select 1 from public.files f
     where f.id = new.source_file_id and f.company_id = new.company_id and f.status = 'ready'
       and f.kind in ('photo_original', 'design_preview', 'material_image')
  ) then
    raise exception 'file_kind_mismatch' using errcode = 'P0001';
  end if;
  if split_part(new.path, '/', 1) <> new.company_id::text
     or split_part(new.path, '/', 2) <> new.work_id::text then
    raise exception 'file_kind_mismatch' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 2. 메인 사진 보드
-- ---------------------------------------------------------------------
create type public.portfolio_main_zone as enum ('slide', 'case', 'unsorted');

create table public.portfolio_main_photos (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.companies(id),
  zone          public.portfolio_main_zone not null default 'unsorted',
  also_case     boolean not null default false,   -- slide 사진을 사례 구역에도 보일지
  path          text not null unique check (path ~ '^[0-9a-f-]{36}/main/[0-9a-f-]{36}\.webp$'),
  thumb_path    text not null unique check (thumb_path ~ '^[0-9a-f-]{36}/main/[0-9a-f-]{36}_t\.webp$'),
  width         integer not null check (width > 0),
  height        integer not null check (height > 0),
  thumb_width   integer not null check (thumb_width > 0),
  thumb_height  integer not null check (thumb_height > 0),
  caption       text not null default '' check (char_length(caption) <= 120),
  sort_order    integer not null default 0,
  created_by    uuid not null default auth.uid() references auth.users(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  version       integer not null default 1,
  archived_at   timestamptz,
  constraint portfolio_main_photos_also_case check (not also_case or zone = 'slide')
);
create index portfolio_main_photos_idx on public.portfolio_main_photos (company_id, zone, sort_order);

-- 한도 — 메인에 보이는 사진(slide·case) 20장, 올려 둔 사진 전체 40장 (보관 제외)
create function private.portfolio_main_photo_check() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_main integer; v_all integer;
begin
  if new.archived_at is not null then return new; end if;
  if split_part(new.path, '/', 1) <> new.company_id::text then
    raise exception 'file_kind_mismatch' using errcode = 'P0001';
  end if;
  select count(*) filter (where zone <> 'unsorted'), count(*)
    into v_main, v_all
    from public.portfolio_main_photos p
   where p.company_id = new.company_id and p.archived_at is null and p.id <> new.id;
  if v_all + 1 > 40 then
    raise exception 'main_photo_limit' using errcode = 'P0001';
  end if;
  if new.zone <> 'unsorted' and v_main + 1 > 20 then
    raise exception 'main_photo_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger check_row before insert or update on public.portfolio_main_photos
  for each row execute function private.portfolio_main_photo_check();
create trigger touch before update on public.portfolio_main_photos
  for each row execute function private.touch_row();
create trigger immutable before update on public.portfolio_main_photos
  for each row execute function private.guard_immutable('company_id', 'path', 'thumb_path', 'created_by');
create trigger audit after insert or update on public.portfolio_main_photos
  for each row execute function private.audit_row();

alter table public.portfolio_main_photos enable row level security;
create policy portfolio_main_photos_select on public.portfolio_main_photos for select to authenticated
  using (private.is_company_staff(company_id));
create policy portfolio_main_photos_insert on public.portfolio_main_photos for insert to authenticated
  with check (private.is_company_manager(company_id));
create policy portfolio_main_photos_update on public.portfolio_main_photos for update to authenticated
  using (private.is_company_manager(company_id)) with check (private.is_company_manager(company_id));
revoke all on public.portfolio_main_photos from anon;
grant select, insert, update on public.portfolio_main_photos to authenticated;

revoke execute on function private.portfolio_main_photo_check() from public, anon;
grant execute on function private.portfolio_main_photo_check() to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 3. 공개 RPC — 목록에 메인 사진 두 구역 추가
-- ---------------------------------------------------------------------
create or replace function private.portfolio_main_json(p_company uuid, p_zone public.portfolio_main_zone)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', m.id, 'path', m.path, 'thumbPath', m.thumb_path,
           'width', m.width, 'height', m.height, 'caption', m.caption)
         order by m.sort_order, m.created_at), '[]'::jsonb)
    from public.portfolio_main_photos m
   where m.company_id = p_company and m.archived_at is null
     and (m.zone = p_zone or (p_zone = 'case' and m.zone = 'slide' and m.also_case))
$$;
revoke execute on function private.portfolio_main_json(uuid, public.portfolio_main_zone) from public, anon;
grant execute on function private.portfolio_main_json(uuid, public.portfolio_main_zone) to authenticated, service_role;

create or replace function public.get_public_portfolio(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'company', private.portfolio_company_json(c.id),
    'mainSlides', private.portfolio_main_json(c.id, 'slide'),
    'mainCases', private.portfolio_main_json(c.id, 'case'),
    'works', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', w.id, 'title', w.title, 'areaLabel', w.area_label,
               'sizePyeong', w.size_pyeong, 'spaces', to_jsonb(w.spaces),
               'completedOn', w.completed_on, 'durationWeeks', w.duration_weeks,
               'isFeatured', w.id in (
                 select f.id from public.portfolio_works f
                  where f.company_id = c.id and f.status = 'published' and f.archived_at is null
                    and f.is_featured and f.cover_image_id is not null
                  order by f.sort_order, f.completed_on desc nulls last, f.id
                  limit cp.featured_limit),
               'cover', (select jsonb_build_object('path', i.path, 'thumbPath', i.thumb_path,
                                                   'width', i.width, 'height', i.height, 'caption', i.caption)
                           from public.portfolio_images i
                          where i.id = w.cover_image_id and i.archived_at is null))
             order by w.is_featured desc, w.sort_order, w.completed_on desc nulls last, w.id)
        from public.portfolio_works w
       where w.company_id = c.id and w.status = 'published' and w.archived_at is null), '[]'::jsonb))
  from public.companies c
  join public.company_portfolios cp on cp.company_id = c.id and cp.is_public
  where c.slug::text = lower(btrim(p_slug))
$$;
