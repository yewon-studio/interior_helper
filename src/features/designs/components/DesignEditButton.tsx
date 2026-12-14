'use client';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import type { AppError } from '@/shared/contracts/errors';
import { updateDesign } from '@/features/designs/server/actions';
import { designUpdateSchema, type DesignUpdateInput } from '@/features/designs/schema';
import { Pencil } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { FormSheet } from '@/shared/ui/form-sheet';
import { FormField, firstFieldError, useFieldErrorText } from '@/shared/ui/form-parts';
import { ActionError, useActionErrorText } from '@/shared/ui/action-error';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { DesignSpaceSelect, spaceValue } from '@/features/designs/components/DesignSpaceControls';
import type { MaterialSpace } from '@/shared/contracts/domain';

export function DesignEditButton({
  projectId,
  id,
  baseVersion,
  title,
  description,
  space = null,
}: {
  projectId: string;
  id: string;
  baseVersion: number;
  title: string;
  description: string;
  space?: MaterialSpace | null;
}) {
  const t = useTranslations('designs');
  const tc = useTranslations('common');
  const fieldText = useFieldErrorText();
  const actionText = useActionErrorText();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [serverError, setServerError] = useState<AppError | null>(null);
  const { register, handleSubmit, formState, reset, setValue } = useForm<DesignUpdateInput>({
    resolver: zodResolver(designUpdateSchema),
    defaultValues: { projectId, id, baseVersion, title, description, space },
  });

  const openSheet = () => {
    reset({ projectId, id, baseVersion, title, description, space });
    setServerError(null);
    setOpen(true);
  };

  const [seenVersion, setSeenVersion] = useState(baseVersion);
  if (seenVersion !== baseVersion) {
    setSeenVersion(baseVersion);
    if (serverError?.code === 'VERSION_CONFLICT') setServerError(null);
  }
  useEffect(() => {
    setValue('baseVersion', baseVersion);
  }, [baseVersion, setValue]);

  const submit = handleSubmit((values) =>
    start(async () => {
      setServerError(null);
      const res = await updateDesign({ ...values, baseVersion });
      if (!res.ok) {
        setServerError(res.error);
        if (res.error.code !== 'VERSION_CONFLICT') toast.error(actionText(res.error));
        return;
      }
      toast.success(tc('toast.saved'));
      setOpen(false);
      router.refresh();
    }),
  );

  const fieldErr = (name: 'title' | 'description') => {
    const msg = formState.errors[name]?.message ?? firstFieldError(serverError, name);
    return msg ? fieldText(msg) : undefined;
  };
  const close = () => {
    setOpen(false);
    setServerError(null);
  };

  return (
    <>
      <Button variant="outline" size="sm" onClick={openSheet} data-ui-key="design-edit-open">
        <Pencil aria-hidden />
        {tc('action.edit')}
      </Button>
      <FormSheet
        open={open}
        onOpenChange={(o) => (o ? setOpen(true) : close())}
        busy={pending}
        title={tc('action.edit')}
        uiKey="design-edit-sheet"
        footer={
          <>
            <Button variant="outline" onClick={close} disabled={pending}>
              {tc('action.cancel')}
            </Button>
            <Button
              type="submit"
              form="design-edit-form"
              pending={pending}
              data-ui-key="design-edit-submit"
            >
              {tc('action.save')}
            </Button>
          </>
        }
      >
        <form id="design-edit-form" onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {serverError?.code === 'VERSION_CONFLICT' ? <ActionError error={serverError} /> : null}
          <FormField label={t('field.title')} error={fieldErr('title')} required>
            <Input {...register('title')} maxLength={120} />
          </FormField>
          <FormField label={t('field.space')} hint={t('field.spaceHint')}>
            <DesignSpaceSelect legacy={space} {...register('space', { setValueAs: spaceValue })} />
          </FormField>
          <FormField label={t('field.description')} error={fieldErr('description')}>
            <Textarea {...register('description')} rows={4} maxLength={2000} />
          </FormField>
        </form>
      </FormSheet>
    </>
  );
}
