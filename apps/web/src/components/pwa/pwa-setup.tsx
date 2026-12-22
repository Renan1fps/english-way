'use client';

import * as React from 'react';
import { watchInstallOffer } from '@/lib/pwa';

/** Registers the service worker, only in production: in development it would keep stale files. */
export function PwaSetup() {
  React.useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
        console.error('Could not register the service worker', error);
      });
    }
    return watchInstallOffer();
  }, []);
  return null;
}
