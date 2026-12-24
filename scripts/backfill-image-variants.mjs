#!/usr/bin/env node
// 이미 올린 이미지에 목록용(640px)·화면용(1600px) 변환본을 만든다. 여러 번 실행해도 안전하다.
//   미리 보기: node --env-file=.env.local scripts/backfill-image-variants.mjs
//   실제 변환: node --env-file=.env.local scripts/backfill-image-variants.mjs --apply
import { createHash, randomUUID } from 'node:crypto';
import process from 'node:process';
import { createClient } from '@supabase/supabase-js';
import { buildThumb, buildView, isSmaller } from '../src/features/files/server/image-variants.ts';
import { THUMB_WIDTH } from '../src/shared/contracts/domain.ts';

const PAGE = 100;
const CONCURRENCY = 2;
const KINDS = ['material_image', 'design_preview', 'design_original', 'photo_original'];
const MIMES = ['image/png', 'image/jpeg', 'image/webp'];

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('NEXT_PUBLIC_SUPABASE_URL 과 SUPABASE_SERVICE_ROLE_KEY 가 필요합니다.');
  process.exit(2);
}
const apply = process.argv.includes('--apply');
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const count = { files: 0, missing: 0, created: 0, notSmaller: 0, unsupported: 0, failed: 0 };

function must({ data, error }, step) {
  if (error) throw new Error(`${step}: ${error.code ?? error.message ?? 'unknown'}`);
  return data;
}

async function saveVariant(file, kind, variant) {
  const id = randomUUID();
  const path = `company/${file.company_id}/project/${file.project_id ?? '_'}/${kind}/${id}.webp`;
  const storage = db.storage.from(file.bucket);
  must(
    await storage.upload(path, variant.bytes, { contentType: 'image/webp', upsert: false }),
    'upload',
  );
  const { error } = await db.from('files').insert({
    id,
    company_id: file.company_id,
    project_id: file.project_id,
    kind,
    bucket: file.bucket,
    path,
    original_name: `${file.original_name.replace(/\.[^.]+$/, '')}.webp`,
    mime: 'image/webp',
    size_bytes: variant.bytes.length,
    sha256: createHash('sha256').update(variant.bytes).digest('hex'),
    status: 'ready',
    width: variant.width,
    height: variant.height,
    derived_from: file.id,
    uploaded_by: file.uploaded_by,
    finalized_at: new Date().toISOString(),
  });
  if (!error) {
    count.created += 1;
    return;
  }
  await storage.remove([path]);
  if (error.code !== '23505') throw new Error(`insert: ${error.code}`);
}

const build = async (kind, source) =>
  kind === 'image_thumb' ? buildThumb(source, THUMB_WIDTH) : buildView(source);

async function convert(file, kinds) {
  try {
    const blob = must(await db.storage.from(file.bucket).download(file.path), 'download');
    const source = Buffer.from(await blob.arrayBuffer());
    for (const kind of kinds) {
      const variant = await build(kind, source).catch((e) => {
        count.unsupported += 1;
        console.warn(`변환 불가 ${file.id} ${kind}: ${e instanceof Error ? e.message : 'unknown'}`);
        return null;
      });
      if (!variant) continue;
      if (isSmaller(variant, source)) await saveVariant(file, kind, variant);
      else count.notSmaller += 1;
    }
  } catch (e) {
    count.failed += 1;
    console.error(`실패 ${file.id}: ${e instanceof Error ? e.message : 'unknown'}`);
  }
}

async function nextPage(after) {
  let q = db
    .from('files')
    .select('id, company_id, project_id, kind, bucket, path, original_name, uploaded_by')
    .in('kind', KINDS)
    .in('mime', MIMES)
    .eq('status', 'ready')
    .not('owner_id', 'is', null)
    .order('id')
    .limit(PAGE);
  if (after) q = q.gt('id', after);
  return must(await q, 'list');
}

console.log(`대상: ${new URL(url).host} · ${apply ? '실제 변환' : '미리 보기(변경 없음)'}`);
let after = null;
for (;;) {
  const files = await nextPage(after);
  if (!files.length) break;
  after = files.at(-1).id;
  count.files += files.length;
  const derived = must(
    await db
      .from('files')
      .select('derived_from, kind')
      .in(
        'derived_from',
        files.map((f) => f.id),
      ),
    'derived',
  );
  const have = new Set(derived.map((d) => `${d.derived_from}:${d.kind}`));
  const queue = files.flatMap((file) => {
    const wanted = file.kind === 'photo_original' ? ['image_view'] : ['image_thumb', 'image_view'];
    const kinds = wanted.filter((k) => !have.has(`${file.id}:${k}`));
    return kinds.length ? [{ file, kinds }] : [];
  });
  count.missing += queue.length;
  if (!apply) continue;
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) await convert(job.file, job.kinds);
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
}
console.log(
  `이미지 ${count.files}개 · 변환 필요 ${count.missing}개 · 생성 ${count.created}개 · ` +
    `원본보다 커서 생략 ${count.notSmaller}개 · 변환 불가 ${count.unsupported}개 · 실패 ${count.failed}개`,
);
process.exit(count.failed ? 1 : 0);
