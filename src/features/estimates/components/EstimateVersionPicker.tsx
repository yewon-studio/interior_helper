'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { NativeSelect } from '@/shared/ui/native-fields';

export function EstimateVersionPicker({
  versions,
  selectedNo,
  hrefs,
}: {
  versions: { versionNo: number; versionLabel: string; isPublic: boolean }[];
  selectedNo: number;
  hrefs: Record<number, string>;
}) {
  const t = useTranslations('estimates');
  const router = useRouter();
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-sm sm:w-64">
      <span className="font-medium">{t('action.selectVersion')}</span>
      <NativeSelect
        value={selectedNo}
        onChange={(e) => {
          const href = hrefs[Number(e.target.value)];
          if (href) router.push(href, { scroll: false });
        }}
        data-ui-key="estimate-version-select"
      >
        {versions.map((v) => (
          <option key={v.versionNo} value={v.versionNo}>
            {t('field.version', { no: v.versionNo })} · {v.versionLabel}
          </option>
        ))}
      </NativeSelect>
    </label>
  );
}
