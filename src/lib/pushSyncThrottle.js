import { readTimedStorageCache, writeTimedStorageCache } from './timedStorageCache.js';

export const PUSH_SYNC_CACHE_KEY = 'vizagjobs:push-sync:v1';
export const PUSH_SYNC_TTL_MS = 24 * 60 * 60 * 1000;

const normalizeSyncIdentity = (endpoint, userId) => ({
  endpoint: typeof endpoint === 'string' ? endpoint.trim() : '',
  userId: userId ? String(userId) : null,
});

/**
 * Determine whether `register_web_push_subscription` needs to be sent again.
 * Skips redundant RPC calls across repeat page loads when endpoint + userId match within 24h.
 */
export const shouldSyncPushSubscription = (
  endpoint,
  userId = null,
  { storage, now = () => Date.now(), ttlMs = PUSH_SYNC_TTL_MS } = {},
) => {
  const identity = normalizeSyncIdentity(endpoint, userId);
  if (!identity.endpoint) return false;

  const cached = readTimedStorageCache(PUSH_SYNC_CACHE_KEY, ttlMs, { storage, now });
  if (!cached?.data) return true;

  const cachedIdentity = normalizeSyncIdentity(cached.data.endpoint, cached.data.userId);
  return (
    cachedIdentity.endpoint !== identity.endpoint ||
    cachedIdentity.userId !== identity.userId
  );
};

/** Record a successful push subscription registration so subsequent page loads skip redundant RPCs. */
export const markPushSubscriptionSynced = (
  endpoint,
  userId = null,
  { storage, now = () => Date.now() } = {},
) => {
  const identity = normalizeSyncIdentity(endpoint, userId);
  if (!identity.endpoint) return;
  writeTimedStorageCache(PUSH_SYNC_CACHE_KEY, identity, { storage, now });
};
