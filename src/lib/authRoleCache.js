import { readTimedStorageCache, writeTimedStorageCache } from './timedStorageCache.js';

const getStorage = (kind) => {
  try {
    if (typeof window === 'undefined') return null;
    return kind === 'session' ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
};

/**
 * Read a cached auth-role lookup (`userId` scoped) from localStorage across tabs,
 * checking legacy sessionStorage as fallback.
 */
export const readAuthRoleCache = (
  storageKey,
  userId,
  ttlMs,
  { localStorage = getStorage('local'), sessionStorage = getStorage('session'), now = () => Date.now() } = {},
) => {
  if (!storageKey || !userId) return null;

  const entry =
    readTimedStorageCache(storageKey, ttlMs, { storage: localStorage, now }) ||
    readTimedStorageCache(storageKey, ttlMs, { storage: sessionStorage, now });

  if (!entry?.data || entry.data.userId !== userId) {
    return null;
  }

  return entry.data;
};

/** Persist an auth-role lookup into localStorage so new browser tabs skip redundant role queries. */
export const writeAuthRoleCache = (
  storageKey,
  userId,
  payload,
  { localStorage = getStorage('local'), now = () => Date.now() } = {},
) => {
  if (!storageKey || !userId) return;
  writeTimedStorageCache(storageKey, { userId, ...payload }, { storage: localStorage, now });
};

/** Clear both localStorage and legacy sessionStorage role caches cleanly on sign-out. */
export const clearAuthRoleCache = (
  storageKey,
  { localStorage = getStorage('local'), sessionStorage = getStorage('session') } = {},
) => {
  if (!storageKey) return;
  for (const storage of [localStorage, sessionStorage]) {
    try {
      storage?.removeItem(storageKey);
    } catch {
      // Ignore storage clear errors.
    }
  }
};
