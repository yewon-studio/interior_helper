-- 홈페이지 머리: 이름 글자 대신 로고만 크게 보이기 (설정 스위치)
alter table public.company_portfolios
  add column if not exists logo_only boolean not null default false;

create or replace function private.portfolio_company_json(p_company uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'slug', c.slug::text, 'name', c.name, 'siteName', cp.site_name, 'intro', cp.intro,
    'contactPhone', cp.contact_phone, 'contactUrl', cp.contact_url, 'contactEmail', cp.contact_email,
    'pageTone', cp.page_tone,
    'logoPath', case when cp.logo_hidden then null else coalesce(cp.custom_logo_path, cp.logo_path) end,
    'logoHidden', cp.logo_hidden,
    'logoOnly', cp.logo_only,
    'businessName', cp.business_name, 'representative', cp.representative,
    'businessRegNo', cp.business_reg_no, 'mailOrderNo', cp.mail_order_no,
    'address', cp.address, 'csHours', cp.cs_hours,
    'featuredLimit', cp.featured_limit,
    'footerSlogan', cp.footer_slogan, 'footerTone', cp.footer_tone, 'snsLinks', cp.sns_links,
    'worksLayout', cp.works_layout, 'galleryFilter', cp.gallery_filter, 'carouselPer', cp.carousel_per,
    'titleFont', cp.title_font, 'bodyFont', cp.body_font, 'titleWeight', cp.title_weight,
    'mobileWorksLayout', cp.mobile_works_layout, 'mobileGalleryCols', cp.mobile_gallery_cols,
    'labels', cp.page_labels)
  from public.companies c
  join public.company_portfolios cp on cp.company_id = c.id
  where c.id = p_company
$$;
