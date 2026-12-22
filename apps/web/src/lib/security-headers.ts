type HeaderSources = {
  isDevelopment: boolean;
  /** Origin of the object storage the browser uploads to. */
  storageOrigin?: string;
  sentryDsn?: string;
};

function originOf(url: string | undefined): string[] {
  return url ? [new URL(url).origin] : [];
}

// Next.js writes inline scripts and styles of its own, so both stay allowed without nonces, which
// would make every page dynamic.
export function contentSecurityPolicy(sources: HeaderSources): string {
  const { isDevelopment, storageOrigin, sentryDsn } = sources;
  const connect = ["'self'", ...originOf(storageOrigin), ...originOf(sentryDsn)];
  const scripts = ["'self'", "'unsafe-inline'"];
  if (isDevelopment) {
    scripts.push("'unsafe-eval'");
    connect.push('ws:');
  }
  const directives = {
    'default-src': ["'self'"],
    'script-src': scripts,
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:'],
    'font-src': ["'self'"],
    'connect-src': connect,
    'worker-src': ["'self'"],
    'manifest-src': ["'self'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');
}

export function securityHeaders(sources: HeaderSources) {
  return [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy(sources) },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    // Invite and reset links carry tokens: other origins only ever see the origin.
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
  ];
}
