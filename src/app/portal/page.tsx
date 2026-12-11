import { redirect } from 'next/navigation';
import { routes } from '@/shared/contracts/routes';

export default function PortalRoot() {
  redirect(routes.portal.projects());
}
