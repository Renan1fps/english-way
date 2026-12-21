/**
 * The absolute URL of `path` inside the web app, or null when `path` is not a relative path of it.
 * The origin is compared after parsing because `//host`, `/\host` and tabs all change the host.
 */
export function appUrlFor(path: string | undefined, appUrl: string): string | null {
  if (!path?.startsWith('/')) return null;
  const app = new URL(appUrl);
  const target = new URL(path, app);
  return target.origin === app.origin ? target.toString() : null;
}
