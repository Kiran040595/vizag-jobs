const getDefaultStorage = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

/**
 * Read a JSON `{ data, timestamp }` entry from Web Storage when younger than `ttlMs`.
 * Returns `{ data, timestamp } | null`.
 */
export const readTimedStorageCache = (
  key,
  ttlMs,
  { storage = getDefaultStorage(), now = () => Date.now() } = {},
) => {
  if (!key || !storage) return null;

  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const timestamp = Number(parsed?.timestamp);
    if (!parsed || parsed.data === undefined || !Number.isFinite(timestamp)) {
      return null;
    }
    if (now() - timestamp >= ttlMs) {
      return null;
    }
    return { data: parsed.data, timestamp };
  } catch {
    return null;
  }
};

/** Persist `{ data, timestamp }` safely into Web Storage. */
export const writeTimedStorageCache = (
  key,
  data,
  { storage = getDefaultStorage(), now = () => Date.now() } = {},
) => {
  if (!key || !storage) return;
  try {
    storage.setItem(key, JSON.stringify({ data, timestamp: now() }));
  } catch {
    // Ignore storage quota or private-browsing errors.
  }
};

/** Remove all storage keys matching a prefix cleanly. */
export const clearTimedStorageCacheByPrefix = (
  prefix,
  { storage = getDefaultStorage() } = {},
) => {
  if (!prefix || !storage) return;
  try {
    for (let index = storage.length - 1; index >= 0; index -= 1) {
      const storageKey = storage.key(index);
      if (storageKey && storageKey.startsWith(prefix)) {
        storage.removeItem(storageKey);
      }
    }
  } catch {
    // Ignore storage cleanup errors.
  }
};
