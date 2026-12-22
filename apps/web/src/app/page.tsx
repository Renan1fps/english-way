import * as React from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { Landing } from '@/components/landing/landing';
import { getMe } from '@/lib/api/me';
import { homeFor } from '@/lib/session';
import { SESSION_COOKIE } from '@/proxy';

// Null for visitors. The landing page also stands when the API cannot answer.
async function signedInHome(): Promise<string | null> {
  if (!(await cookies()).has(SESSION_COOKIE)) return null;
  try {
    const me = await getMe();
    return me ? homeFor(me) : null;
  } catch (error) {
    console.error('Could not check the session on the landing page', error);
    return null;
  }
}

export default async function RootPage() {
  const home = await signedInHome();
  if (home) redirect(home);
  return <Landing />;
}
