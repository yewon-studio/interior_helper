import type { ActionResult } from '@/shared/contracts/errors';
import type { FinalizedFile } from '@/shared/contracts/integration';
import { routes } from '@/shared/contracts/routes';

/** 응답을 받지 못하면 예외를 던진다(호출하는 쪽이 네트워크 실패로 처리) */
export async function finalizeUpload(fileId: string): Promise<ActionResult<FinalizedFile>> {
  const res = await fetch(routes.fileFinalize(fileId), {
    method: 'POST',
    credentials: 'same-origin',
  });
  return (await res.json()) as ActionResult<FinalizedFile>;
}
