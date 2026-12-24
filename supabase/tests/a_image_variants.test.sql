begin;
create extension if not exists pgtap with schema extensions;
set local search_path to public, extensions;
select * from no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-0000-0000-000000000001', 'owner1@test.local', '{"display_name":"소유자1"}'),
  ('a0000000-0000-0000-0000-000000000004', 'cust1@test.local',  '{"display_name":"고객1"}'),
  ('a0000000-0000-0000-0000-000000000005', 'other@test.local',  '{"display_name":"외부인"}');
insert into public.companies (id, slug, name, created_by) values
  ('c0000000-0000-0000-0000-000000000001', 'studio-one', '스튜디오 원', 'a0000000-0000-0000-0000-000000000001');
insert into public.company_members (company_id, user_id, role) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner');
insert into public.projects (id, company_id, name, is_public, created_by) values
  ('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', '현장1', true, 'a0000000-0000-0000-0000-000000000001');
insert into public.project_participants (project_id, company_id, user_id, role, can_confirm) values
  ('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', 'customer', false);

insert into public.files (id, company_id, project_id, kind, path, original_name, mime, size_bytes, status, uploaded_by) values
  ('f0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001',
   'material_image', 'v/1.png', '타일.png', 'image/png', 1000, 'ready', 'a0000000-0000-0000-0000-000000000001');
insert into public.files (id, company_id, project_id, kind, path, original_name, mime, size_bytes, status, uploaded_by, derived_from) values
  ('f0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001',
   'image_thumb', 'v/1t.webp', '타일.webp', 'image/webp', 10, 'ready', 'a0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into public.materials (id, company_id, project_id, name, is_public, image_file_id, created_by) values
  ('d3000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001',
   '타일', false, 'f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001');

select is((select owner_id from public.files where id = 'f0000000-0000-0000-0000-000000000002'),
  'd3000000-0000-0000-0000-000000000001'::uuid, '원본을 연결하면 변환본도 같은 자재에 연결된다');

insert into public.files (id, company_id, project_id, kind, path, original_name, mime, size_bytes, status, uploaded_by, derived_from) values
  ('f0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001',
   'image_view', 'v/1v.webp', '타일.webp', 'image/webp', 100, 'ready', 'a0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001');
select is((select owner_id from public.files where id = 'f0000000-0000-0000-0000-000000000003'),
  'd3000000-0000-0000-0000-000000000001'::uuid, '나중에 만든 변환본도 원본의 연결을 물려받는다');

select throws_ok($$
  insert into public.files (company_id, project_id, kind, path, original_name, mime, size_bytes, status, uploaded_by, derived_from) values
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'image_view', 'v/dup.webp', '타일.webp',
   'image/webp', 100, 'ready', 'a0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001')
$$, '23505', null, '같은 종류의 변환본은 하나만');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
select is((select count(*)::int from public.files), 0, '고객: 비공개 자재의 원본·변환본이 모두 보이지 않는다');

reset role;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
update public.materials set is_public = true where id = 'd3000000-0000-0000-0000-000000000001';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
select is((select count(*)::int from public.files), 3, '고객: 공개하면 원본·변환본이 함께 보인다');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000005","role":"authenticated"}', true);
select is((select count(*)::int from public.files), 0, '외부인: 아무것도 보이지 않는다');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$
  insert into public.files (company_id, project_id, kind, path, original_name, mime, size_bytes, status, uploaded_by) values
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'image_thumb', 'v/x.webp', 'x.webp',
   'image/webp', 1, 'pending', 'a0000000-0000-0000-0000-000000000001')
$$, '42501', null, '편집자도 변환본을 직접 등록할 수 없다');

select * from finish();
rollback;
