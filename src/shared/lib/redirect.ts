import { NextResponse } from 'next/server';

export function redirectPath(path: string, status: 303 | 307 = 307): NextResponse {
  if (!path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) {
    throw new Error('redirectPath: 사이트 안 경로만 보낼 수 있습니다');
  }
  return new NextResponse(null, { status, headers: { Location: path } });
}
