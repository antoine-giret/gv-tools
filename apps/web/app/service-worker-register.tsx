'use client';

import { useEffect } from 'react';

import { isNativeApp } from './utils/native-app';

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator) || isNativeApp()) {
      return;
    }

    navigator.serviceWorker
      .register('/sw.js')
      .catch((error: unknown) => console.error('Service worker registration failed:', error));
  }, []);

  return null;
}
