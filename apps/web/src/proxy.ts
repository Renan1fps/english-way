import { NextResponse, type NextRequest } from 'next/server';

// Set by the API when someone signs in.
export const SESSION_COOKIE = 'th_session';
const SIGN_IN_PATH = '/entrar';

// Only keeps visitors without a session out of the app. It does not validate the session or the
// role: the API does that, and the layouts ask it through GET /auth/me.
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.next();
  }
  return NextResponse.redirect(new URL(SIGN_IN_PATH, request.url));
}

export const config = {
  matcher: ['/app/:path*', '/aluno/:path*'],
};
