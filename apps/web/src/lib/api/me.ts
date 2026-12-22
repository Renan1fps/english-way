import 'server-only';
import { cache } from 'react';
import type { Me } from '@/lib/session';
import { unwrap } from './errors';
import { createServerApiClient } from './server';

const UNAUTHORIZED = 401;

// Cached per request, so a layout and its page share one call. Null without a valid session.
export const getMe = cache(async (): Promise<Me | null> => {
  const client = await createServerApiClient();
  const request = client.GET('/auth/me');
  const { response } = await request;
  if (response.status === UNAUTHORIZED) return null;
  return (await unwrap(request)) as unknown as Me;
});
