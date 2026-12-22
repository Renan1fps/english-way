import { execSync } from 'node:child_process';
import { withSentryConfig } from '@sentry/nextjs/config';
import type { NextConfig } from 'next';
import { apiUrl } from './src/lib/api/api-url';
import { securityHeaders } from './src/lib/security-headers';

const isDevelopment = process.env.NODE_ENV === 'development';

// The commit of the build: the Sentry release. Deploys set GIT_SHA, or Vercel sets its own.
function commit(): string {
  const fromEnvironment = process.env.GIT_SHA ?? process.env.VERCEL_GIT_COMMIT_SHA;
  if (fromEnvironment) return fromEnvironment;
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    // Not a git checkout: events just carry no release.
    return '';
  }
}

const storageOrigin =
  process.env.STORAGE_ORIGIN || (isDevelopment ? 'http://localhost:9000' : undefined);
if (!storageOrigin) {
  console.warn('STORAGE_ORIGIN is not set: the Content-Security-Policy will block file uploads.');
}

const release = commit();

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_SENTRY_RELEASE: release },
  // The default corner covers the bottom navigation on a phone.
  devIndicators: { position: 'top-right' },
  async headers() {
    const headers = securityHeaders({
      isDevelopment,
      storageOrigin,
      sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    });
    return [
      { source: '/:path*', headers },
      // The browser must always check for a new service worker.
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    ];
  },
  // The API is reached through the web origin so its session cookie stays first-party (ADR-007).
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl()}/api/:path*` }];
  },
};

// Source maps are uploaded only where the token and the project are configured (the deploy).
export default process.env.SENTRY_AUTH_TOKEN
  ? withSentryConfig(nextConfig, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      release: { name: release },
      sourcemaps: { deleteSourcemapsAfterUpload: true },
      telemetry: false,
      silent: !process.env.CI,
    })
  : nextConfig;
