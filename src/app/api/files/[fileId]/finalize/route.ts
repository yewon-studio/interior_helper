import { finalizeFile } from '@/features/files/server/finalize';
import type { ErrorCode } from '@/shared/contracts/errors';

export const dynamic = 'force-dynamic';

const STATUS: Partial<Record<ErrorCode, number>> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION_FAILED: 400,
  FILE_NOT_READY: 409,
};

export async function POST(_request: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await params;
  const result = await finalizeFile(fileId);
  return Response.json(result, {
    status: result.ok ? 200 : (STATUS[result.error.code] ?? 500),
    headers: { 'Cache-Control': 'no-store' },
  });
}
