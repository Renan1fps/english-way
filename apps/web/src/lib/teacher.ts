import 'server-only';
import { getMe } from '@/lib/api/me';
import { redirectToSignIn } from '@/lib/api/sign-in';

export async function getTeacherTimeZone(): Promise<string> {
  const me = await getMe();
  if (!me?.teacher) return redirectToSignIn();
  return me.teacher.timezone;
}
