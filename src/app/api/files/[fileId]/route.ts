import type { NextRequest } from 'next/server';
import { parseImageSize, respondWithFile } from '@/features/files/server/download';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ fileId: string }> },
) {
  const { fileId } = await params;
  const query = request.nextUrl.searchParams;
  return respondWithFile(fileId, query.get('download') === '1', parseImageSize(query.get('size')));
}
