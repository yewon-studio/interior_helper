import { redirect } from 'next/navigation';
import { routes } from '@/shared/contracts/routes';

export default function AppRoot() {
  redirect(routes.selectArea());
}
