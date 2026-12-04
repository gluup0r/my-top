'use client';

import { useEffect } from 'react';
import { IS_MOBILE_BUILD } from '@/lib/platform';

/**
 * Реєструє service worker лише у веб-production-збірці.
 * В Android-застосунку файли й так лежать усередині APK, SW там не потрібен.
 */
export function PwaRegister() {
  useEffect(() => {
    if (IS_MOBILE_BUILD || process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) {
      return;
    }
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('[pwa] service worker registration failed', err);
    });
  }, []);
  return null;
}
