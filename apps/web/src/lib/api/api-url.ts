const LOCAL_API_URL = 'http://localhost:3000';

export function apiUrl(): string {
  return process.env.API_URL || LOCAL_API_URL;
}
