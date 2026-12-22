import { NextResponse, type NextRequest } from 'next/server';
import { REQUEST_PATH_HEADER, signInPath } from '@/lib/session';

// Set by the API when someone signs in.
export const SESSION_COOKIE = 'th_session';

// Only keeps visitors without a session out of the app. It does not validate the session or the
// role: the API does that, and the layouts ask it through GET /auth/me.
export function proxy(request: NextRequest) {
  const path = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  if (!request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.redirect(new URL(signInPath(path), request.url));
  }
  const headers = new Headers(request.headers);
  headers.set(REQUEST_PATH_HEADER, path);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ['/app/:path*', '/aluno/:path*'],
};
