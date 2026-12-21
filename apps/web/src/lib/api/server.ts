import 'server-only';
import { headers } from 'next/headers';
import { apiUrl } from './api-url';
import { API_BASE_PATH, createApiClient } from './client';

// A server component has no origin for a relative URL and no cookie jar, so it calls the API
// directly and forwards the visitor's cookies.
export async function createServerApiClient() {
  const cookie = (await headers()).get('cookie');
  return createApiClient({
    baseUrl: `${apiUrl()}${API_BASE_PATH}`,
    headers: cookie ? { cookie } : {},
  });
}
