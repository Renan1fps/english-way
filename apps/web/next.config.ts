import type { NextConfig } from 'next';
import { apiUrl } from './src/lib/api/api-url';

const nextConfig: NextConfig = {
  // The default corner covers the bottom navigation on a phone.
  devIndicators: { position: 'top-right' },
  // The API is reached through the web origin so its session cookie stays first-party (ADR-007).
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl()}/api/:path*` }];
  },
};

export default nextConfig;
