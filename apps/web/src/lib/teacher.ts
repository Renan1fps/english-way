import 'server-only';
import { redirect } from 'next/navigation';
import { getMe } from '@/lib/api/me';
import { SIGN_IN_PATH } from '@/lib/session';

export async function getTeacherTimeZone(): Promise<string> {
  const me = await getMe();
  if (!me?.teacher) redirect(SIGN_IN_PATH);
  return me.teacher.timezone;
}
