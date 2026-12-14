import type { NextRequest } from 'next/server';
import { respondWithFile } from '@/features/files/server/download';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ fileId: string }> },
) {
  const { fileId } = await params;
  return respondWithFile(fileId, request.nextUrl.searchParams.get('download') === '1');
}
