// The browser offers installation once per page load, often before the hint is on screen, so the
// offer is kept here.
export type InstallOffer = Event & { prompt: () => Promise<unknown> };

let offer: InstallOffer | null = null;
const listeners = new Set<() => void>();

function publish(next: InstallOffer | null): void {
  offer = next;
  listeners.forEach((listener) => listener());
}

export function watchInstallOffer(): () => void {
  const keep = (event: Event) => {
    event.preventDefault();
    publish(event as InstallOffer);
  };
  const forget = () => publish(null);
  window.addEventListener('beforeinstallprompt', keep);
  window.addEventListener('appinstalled', forget);
  return () => {
    window.removeEventListener('beforeinstallprompt', keep);
    window.removeEventListener('appinstalled', forget);
  };
}

export function subscribeToInstallOffer(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getInstallOffer = (): InstallOffer | null => offer;

/** An offer can be used only once. */
export async function acceptInstallOffer(): Promise<void> {
  const current = offer;
  publish(null);
  await current?.prompt();
}
