'use client';
// PM-22 자재 수정 전용 페이지 폼 (수정1차) — 왼쪽 이미지(고정) · 오른쪽 카드 3개 · 아래 고정 저장 바
// 등록은 MaterialFormSheet(시트) 그대로. 저장 규칙(낙관적 잠금·확정 재확인 경고)은 시트와 같다.
import { useCallback, useId, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { X } from 'lucide-react';
import { MATERIAL_SPACE_OPTIONS } from '@/shared/contracts/domain';
import type { AppError } from '@/shared/contracts/errors';
import { routes } from '@/shared/contracts/routes';
import { Button } from '@/shared/ui/button';
import { FormField, firstFieldError, useFieldErrorText } from '@/shared/ui/form-parts';
import { ActionError, useActionErrorText } from '@/shared/ui/action-error';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { NativeCheckbox, NativeSelect } from '@/shared/ui/native-fields';
import { Notice } from '@/shared/ui/notice';
import { ConfirmStateBadge } from '@/features/designs/components/StateBadges';
import { UploadQueue, type UploadedFile } from '@/features/files';
import { setMaterialPublic, updateMaterial } from '@/features/materials/server/actions';
import {
  coreFieldsChanged,
  materialFieldsSchema,
  type MaterialFields,
} from '@/features/materials/schema';
import type { MaterialDetail } from '@/features/materials/types';

type FormText = Record<
  'name' | 'category' | 'spec' | 'quantity' | 'unit' | 'locationNote' | 'description',
  string
> & { space: MaterialFields['space']; imageFileId: string | null };

const toText = (m: MaterialDetail): FormText => ({
  name: m.name,
  category: m.category,
  space: m.space,
  spec: m.spec,
  quantity: m.quantity === null ? '' : String(m.quantity),
  unit: m.unit,
  imageFileId: m.imageFileId,
  locationNote: m.locationNote,
  description: m.description,
});

const toNumber = (s: string) => {
  const v = s.replaceAll(',', '').trim();
  return v === '' ? null : Number(v);
};

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bg-card flex flex-col gap-4 rounded-lg border p-5 shadow-xs">
      <h2 className="text-base font-semibold">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function MaterialEditForm({
  companySlug,
  companyId,
  projectId,
  material,
  categories,
}: {
  companySlug: string;
  companyId: string;
  projectId: string;
  material: MaterialDetail;
  categories: string[];
}) {
  const t = useTranslations('materials');
  const tc = useTranslations('common');
  const fieldText = useFieldErrorText();
  const actionText = useActionErrorText();
  const router = useRouter();
  const listId = useId();
  const formId = useId();
  const [form, setForm] = useState<FormText>(() => toText(material));
  const [isPublic, setIsPublic] = useState(material.isPublic);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [local, setLocal] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const busy = pending || uploading;
  const back = routes.app.material(companySlug, projectId, material.id);

  const set = <K extends keyof FormText>(k: K, v: FormText[K]) =>
    setForm((f) => ({ ...f, [k]: v }));
  const onUploaded = useCallback(
    (f: UploadedFile) => setForm((prev) => ({ ...prev, imageFileId: f.fileId })),
    [],
  );

  const fields = (): MaterialFields => ({
    name: form.name,
    category: form.category,
    space: form.space,
    spec: form.spec,
    quantity: toNumber(form.quantity),
    unit: form.unit,
    imageFileId: form.imageFileId,
    locationNote: form.locationNote,
    description: form.description,
  });
  const initialFields: MaterialFields = {
    name: material.name,
    category: material.category,
    space: material.space,
    spec: material.spec,
    quantity: material.quantity,
    unit: material.unit,
    imageFileId: material.imageFileId,
    locationNote: material.locationNote,
    description: material.description,
  };

  const submit = () =>
    start(async () => {
      const check = materialFieldsSchema.safeParse(fields());
      if (!check.success) {
        const next: Record<string, string> = {};
        for (const issue of check.error.issues) next[String(issue.path[0])] ??= issue.message;
        setLocal(next);
        return;
      }
      setLocal({});
      setError(null);
      const res = await updateMaterial({
        ...check.data,
        projectId,
        id: material.id,
        baseVersion: material.version,
      });
      if (!res.ok) {
        setError(res.error);
        if (res.error.code !== 'VERSION_CONFLICT') toast.error(actionText(res.error));
        return;
      }
      if (isPublic !== material.isPublic) {
        const pub = await setMaterialPublic({
          projectId,
          id: material.id,
          baseVersion: res.data.version,
          isPublic,
        });
        if (!pub.ok) {
          setError(pub.error);
          toast.error(actionText(pub.error));
          return;
        }
      }
      toast.success(res.data.reconfirm ? t('toast.savedReconfirm') : t('toast.updated'));
      router.push(back);
      router.refresh();
    });

  const fe = (k: keyof FormText) => {
    const msg = local[k] ?? firstFieldError(error, k);
    return msg ? fieldText(msg) : undefined;
  };
  const confirmed = material.confirmState === 'confirmed';
  const coreChanging = confirmed && coreFieldsChanged(initialFields, fields());

  return (
    <form
      id={formId}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) submit();
      }}
      className="flex flex-col gap-5"
      data-ui-key="material-edit-page"
    >
      <nav aria-label="breadcrumb" className="text-muted-foreground text-sm">
        <Link
          href={routes.app.project(companySlug, projectId, 'materials')}
          className="hover:underline"
        >
          {t('editPage.crumbList')}
        </Link>
        <span className="mx-1.5" aria-hidden>
          ›
        </span>
        <Link href={back} className="hover:underline">
          {material.name}
        </Link>
        <span className="mx-1.5" aria-hidden>
          ›
        </span>
        <span className="text-foreground">{t('editPage.crumbEdit')}</span>
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[24px] font-semibold tracking-tight">{t('editPage.title')}</h1>
        <ConfirmStateBadge
          state={material.confirmState}
          label={t(`confirmState.${material.confirmState}`)}
        />
      </div>
      {error?.code === 'VERSION_CONFLICT' ? <ActionError error={error} /> : null}
      {confirmed ? (
        <Notice
          tone={coreChanging ? 'attention' : 'info'}
          role={coreChanging ? 'alert' : undefined}
        >
          {t('form.coreChangeWarning')}
        </Notice>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="flex flex-col gap-3 lg:sticky lg:top-6">
          {form.imageFileId ? (
            // eslint-disable-next-line @next/next/no-img-element -- 권한 재검사 라우트(302)
            <img
              src={routes.file(form.imageFileId)}
              alt=""
              className="aspect-[4/3] w-full rounded-lg border object-cover"
            />
          ) : (
            <div className="bg-muted aspect-[4/3] w-full rounded-lg border" aria-hidden />
          )}
          <div className="flex flex-wrap items-center gap-2">
            {form.imageFileId ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => set('imageFileId', null)}
                data-ui-key="material-image-clear"
              >
                <X aria-hidden />
                {t('editPage.imageRemove')}
              </Button>
            ) : null}
          </div>
          <UploadQueue
            target={{ kind: 'material_image', projectId, companyId }}
            onUploaded={onUploaded}
            onBusyChange={setUploading}
            uiKey="material-image-upload"
          />
          <p className="text-muted-foreground text-meta">{t('editPage.imageHint')}</p>
          {fe('imageFileId') ? (
            <p className="text-destructive text-meta" role="alert">
              {fe('imageFileId')}
            </p>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Card title={t('editPage.basic')}>
            <div className="sm:col-span-2">
              <FormField label={t('field.name')} error={fe('name')} required>
                <Input
                  value={form.name}
                  onChange={(e) => set('name', e.target.value)}
                  maxLength={120}
                  data-ui-key="material-form-name"
                />
              </FormField>
            </div>
            <FormField
              label={t('field.category')}
              hint={t('form.categoryHint')}
              error={fe('category')}
            >
              <Input
                value={form.category}
                onChange={(e) => set('category', e.target.value)}
                list={listId}
                maxLength={40}
                data-ui-key="material-form-category"
              />
            </FormField>
            <datalist id={listId}>
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <FormField label={t('field.space')} error={fe('space')}>
              <NativeSelect
                value={form.space}
                onChange={(e) => set('space', e.target.value as FormText['space'])}
                data-ui-key="material-form-space"
              >
                {(MATERIAL_SPACE_OPTIONS as readonly string[]).includes(form.space) ? null : (
                  <option value={form.space}>{t(`space.${form.space}`)}</option>
                )}
                {MATERIAL_SPACE_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {t(`space.${s}`)}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          </Card>
          <Card title={t('editPage.specQty')}>
            <div className="sm:col-span-2">
              <FormField label={t('field.spec')} error={fe('spec')}>
                <Textarea
                  value={form.spec}
                  onChange={(e) => set('spec', e.target.value)}
                  rows={3}
                  maxLength={1000}
                  data-ui-key="material-form-spec"
                />
              </FormField>
            </div>
            <FormField label={t('field.quantity')} error={fe('quantity')}>
              <Input
                inputMode="decimal"
                value={form.quantity}
                onChange={(e) => set('quantity', e.target.value)}
                data-ui-key="material-form-quantity"
              />
            </FormField>
            <FormField label={t('field.unit')} error={fe('unit')}>
              <Input
                value={form.unit}
                onChange={(e) => set('unit', e.target.value)}
                maxLength={20}
                data-ui-key="material-form-unit"
              />
            </FormField>
          </Card>
          <Card title={t('editPage.locDesc')}>
            <div className="sm:col-span-2">
              <FormField label={t('field.locationNote')} error={fe('locationNote')}>
                <Input
                  value={form.locationNote}
                  onChange={(e) => set('locationNote', e.target.value)}
                  maxLength={200}
                  data-ui-key="material-form-location-note"
                />
              </FormField>
            </div>
            <div className="sm:col-span-2">
              <FormField label={t('field.description')} error={fe('description')}>
                <Textarea
                  value={form.description}
                  onChange={(e) => set('description', e.target.value)}
                  rows={4}
                  maxLength={2000}
                />
              </FormField>
            </div>
          </Card>
          <div className="bg-card rounded-lg border p-4 shadow-xs">
            <NativeCheckbox
              label={t('editPage.publicLabel')}
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              data-ui-key="material-edit-public"
            />
          </div>
        </div>
      </div>

      <div className="bg-background/95 sticky bottom-0 z-10 -mx-4 flex justify-end gap-2 border-t px-4 py-3 backdrop-blur-sm md:-mx-8 md:px-8">
        <Button type="button" variant="outline" disabled={busy} onClick={() => router.push(back)}>
          {tc('action.cancel')}
        </Button>
        <Button
          type="submit"
          disabled={uploading}
          pending={pending}
          data-ui-key="material-edit-submit"
        >
          {tc('action.save')}
        </Button>
      </div>
    </form>
  );
}
