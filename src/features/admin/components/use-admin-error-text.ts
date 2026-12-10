'use client';
import { useTranslations } from 'next-intl';
import type { AppError } from '@/shared/contracts/errors';

export function useAdminErrorText() {
  const t = useTranslations();
  return (error: AppError) => {
    const reason = error.fieldErrors?._form?.[0];
    if (reason) return t(`admin.${reason}` as Parameters<typeof t>[0]);
    return t(`errors.${error.code}`);
  };
}
