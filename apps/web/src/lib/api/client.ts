import createClient, { type ClientOptions } from 'openapi-fetch';
import type { paths } from './schema';

export const API_BASE_PATH = '/api/v1';

export function createApiClient(options: ClientOptions = {}) {
  return createClient<paths>({ baseUrl: API_BASE_PATH, credentials: 'include', ...options });
}

// For client components. Server components use createServerApiClient.
export const api = createApiClient();
