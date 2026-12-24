-- 이미지 변환본 종류: image_thumb(목록용 640px), image_view(화면용 1600px)
-- 새 열거값은 추가한 트랜잭션 안에서 쓸 수 없어 색인은 다음 마이그레이션에 둔다
alter type public.file_kind add value if not exists 'image_thumb';
alter type public.file_kind add value if not exists 'image_view';
