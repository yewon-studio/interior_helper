import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { LoginForm } from '@/features/core/components/auth-forms';
import { routes } from '@/shared/contracts/routes';

export default async function AdminLoginPage() {
  const t = await getTranslations('admin');
  return (
    <main
      data-screen-id="ADM-00"
      className="bg-card flex flex-col gap-6 rounded-lg border p-6 shadow-sm"
    >
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{t('screen.login')}</h1>
        <p className="text-muted-foreground mt-2">{t('login.description')}</p>
      </div>
      <LoginForm next={routes.admin.dashboard()} />
      <Link
        href={routes.login()}
        className="text-meta text-muted-foreground underline-offset-4 hover:underline"
      >
        {t('login.normalLogin')}
      </Link>
    </main>
  );
}
