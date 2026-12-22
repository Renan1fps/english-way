import 'server-only';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { REQUEST_PATH_HEADER, signInPath } from '@/lib/session';

// For a session that the proxy let through but the API no longer accepts.
export async function redirectToSignIn(): Promise<never> {
  redirect(signInPath((await headers()).get(REQUEST_PATH_HEADER)));
}
