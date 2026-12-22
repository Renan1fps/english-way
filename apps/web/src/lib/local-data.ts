// What the app keeps in this browser. Every key starts with 'th:', so that signing out leaves
// nothing of the account behind.
const APP_PREFIX = 'th:';

// Storage can be full or blocked (private browsing). The app works without it, so a failure here
// only costs what would have been kept.
export function withStorage<T>(work: (storage: Storage) => T): T | null {
  try {
    return work(window.localStorage);
  } catch (error) {
    console.warn('Armazenamento local indisponível', error);
    return null;
  }
}

export function clearLocalData(): void {
  withStorage((storage) =>
    Object.keys(storage)
      .filter((key) => key.startsWith(APP_PREFIX))
      .forEach((key) => storage.removeItem(key)),
  );
}
