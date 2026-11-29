import { registerSW } from 'virtual:pwa-register';
import {
  createThrottledSwUpdateChecker,
  SW_UPDATE_POLL_INTERVAL_MS,
} from './swUpdateThrottle.js';

export {
  createThrottledSwUpdateChecker,
  SW_UPDATE_MIN_INTERVAL_MS,
  SW_UPDATE_POLL_INTERVAL_MS,
} from './swUpdateThrottle.js';

const LEGACY_RUNTIME_CACHES = ['supabase-api-cache'];

/** Drop obsolete Workbox runtime caches that used to intercept Supabase. */
export const clearLegacyRuntimeCaches = async () => {
  if (!('caches' in window)) {
    return;
  }

  try {
    await Promise.all(LEGACY_RUNTIME_CACHES.map((name) => caches.delete(name)));
  } catch (error) {
    console.warn('[PWA] Could not clear legacy runtime caches:', error);
  }
};

/** Clear legacy service workers that can serve stale index.html after deploys. */
export const unregisterLegacyServiceWorkers = async () => {
  if (!('serviceWorker' in navigator)) {
    return;
  }

  try {
    const registrations = await navigator.serviceWorker.getRegistrations().catch(() => []);
    await Promise.all(
      (registrations || [])
        .filter((registration) => {
          const scriptUrl = registration?.active?.scriptURL || registration?.installing?.scriptURL || '';
          return /\/service-worker\.js(\?|$)/.test(scriptUrl);
        })
        .map((registration) => registration?.unregister?.().catch(() => false)),
    );
  } catch (error) {
    console.warn('[PWA] Could not unregister legacy service worker:', error);
  }
};

/**
 * Register the Vite PWA service worker and check for updates on a throttled cadence.
 * Mobile installed PWAs still check on resume after idle windows without spamming
 * /sw.js and /push-handler.js on every tab or focus switch.
 */
export const registerPwaAutoUpdate = () => {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
    return;
  }

  try {
    void clearLegacyRuntimeCaches();

    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        window.__vizagJobsSwRegistration = registration;

        const checkForUpdate = createThrottledSwUpdateChecker(registration);

        // Installed PWAs often resume from background without a full reload,
        // but throttle resume checks so tab switching doesn't spam SW assets.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            checkForUpdate();
          }
        });
        window.addEventListener('focus', checkForUpdate);

        // Poll while the app stays open.
        window.setInterval(checkForUpdate, SW_UPDATE_POLL_INTERVAL_MS);
      },
      onRegisterError(error) {
        console.warn('[PWA] Service worker registration error:', error);
      },
    });
  } catch (error) {
    console.warn('[PWA] Could not register service worker updates:', error);
  }
};

/** Reload once when a stale JS chunk fails to load after deployment. */
export const registerStaleAssetRecovery = () => {
  const reloadKey = 'vizagjobs:stale-asset-reload';

  const shouldReload = () => {
    try {
      if (sessionStorage.getItem(reloadKey) === '1') {
        return false;
      }
      sessionStorage.setItem(reloadKey, '1');
      return true;
    } catch {
      return true;
    }
  };

  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    if (shouldReload()) {
      window.location.reload();
    }
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const message = reason instanceof Error ? reason.message : String(reason || '');
    if (/Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk .* failed/i.test(message)) {
      event.preventDefault();
      if (shouldReload()) {
        window.location.reload();
      }
    }
  });
};
