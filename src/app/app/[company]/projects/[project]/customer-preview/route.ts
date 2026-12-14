import { NextResponse, type NextRequest } from 'next/server';
import { findProjectAccess } from '@/features/core';
import {
  CUSTOMER_PREVIEW_COOKIE,
  CUSTOMER_PREVIEW_MAX_AGE,
} from '@/features/core/server/customer-preview';
import { routes } from '@/shared/contracts/routes';
import { redirectPath } from '@/shared/lib/redirect';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ company: string; project: string }> },
) {
  const { company, project } = await params;
  const access = await findProjectAccess(project, ['editor']);
  if (!access || access.companySlug.toLowerCase() !== decodeURIComponent(company).toLowerCase()) {
    return new NextResponse(null, { status: 404 });
  }
  const res = redirectPath(routes.portal.project(project, 'home'));
  res.cookies.set(CUSTOMER_PREVIEW_COOKIE, project, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: CUSTOMER_PREVIEW_MAX_AGE,
  });
  return res;
}
