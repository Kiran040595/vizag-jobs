import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  clearTimedStorageCacheByPrefix,
  readTimedStorageCache,
  writeTimedStorageCache,
} from '../src/lib/timedStorageCache.js';
import {
  markPushSubscriptionSynced,
  PUSH_SYNC_TTL_MS,
  shouldSyncPushSubscription,
} from '../src/lib/pushSyncThrottle.js';
import {
  clearAuthRoleCache,
  readAuthRoleCache,
  writeAuthRoleCache,
} from '../src/lib/authRoleCache.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const createMockStorage = () => {
  const store = new Map();
  return {
    get length() {
      return store.size;
    },
    key(index) {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
  };
};

// 1. Timed storage cache honors TTL, handles corruption, and clears prefixes
{
  const storage = createMockStorage();
  let clock = 10_000;
  writeTimedStorageCache('prefix:a', { total: 42 }, { storage, now: () => clock });
  writeTimedStorageCache('prefix:b', { total: 99 }, { storage, now: () => clock });
  writeTimedStorageCache('other:c', { total: 1 }, { storage, now: () => clock });

  assert.deepEqual(readTimedStorageCache('prefix:a', 5_000, { storage, now: () => clock + 4_999 })?.data, { total: 42 });
  assert.equal(readTimedStorageCache('prefix:a', 5_000, { storage, now: () => clock + 5_000 }), null);

  storage.setItem('prefix:corrupt', '{bad-json');
  assert.equal(readTimedStorageCache('prefix:corrupt', 5_000, { storage, now: () => clock }), null);

  clearTimedStorageCacheByPrefix('prefix:', { storage });
  assert.equal(storage.getItem('prefix:a'), null);
  assert.equal(storage.getItem('prefix:b'), null);
  assert.ok(storage.getItem('other:c'));
}

// 2. Push sync throttle prevents redundant register_web_push_subscription RPCs
{
  const storage = createMockStorage();
  let clock = 100_000;
  const endpoint = 'https://fcm.googleapis.com/fcm/send/abc123';

  assert.equal(shouldSyncPushSubscription('', null, { storage, now: () => clock }), false);
  assert.equal(shouldSyncPushSubscription(endpoint, null, { storage, now: () => clock }), true);

  markPushSubscriptionSynced(endpoint, null, { storage, now: () => clock });
  assert.equal(shouldSyncPushSubscription(endpoint, null, { storage, now: () => clock + 60_000 }), false);

  // Changing signed-in student identity must trigger a fresh sync
  assert.equal(shouldSyncPushSubscription(endpoint, 'user-1', { storage, now: () => clock + 60_000 }), true);
  markPushSubscriptionSynced(endpoint, 'user-1', { storage, now: () => clock + 60_000 });
  assert.equal(shouldSyncPushSubscription(endpoint, 'user-1', { storage, now: () => clock + 120_000 }), false);

  // Expired after 24h must re-sync
  assert.equal(
    shouldSyncPushSubscription(endpoint, 'user-1', { storage, now: () => clock + 60_000 + PUSH_SYNC_TTL_MS }),
    true,
  );
}

// 3. Verify high-traffic client modules wire the throttling, caching, and zero-Realtime guards
const alertsSrc = readFileSync(path.join(repoRoot, 'src/components/JobAlertNotifications.jsx'), 'utf8');
assert.match(alertsSrc, /shouldSyncPushSubscription/);
assert.match(alertsSrc, /markPushSubscriptionSynced/);
assert.doesNotMatch(alertsSrc, /postgres_changes/);
assert.doesNotMatch(alertsSrc, /\.channel\(/);

const bellSrc = readFileSync(path.join(repoRoot, 'src/components/QuestionNotificationBell.jsx'), 'utf8');
assert.match(bellSrc, /BELL_POLL_INTERVAL_MS = 5 \* 60 \* 1000/);
assert.match(bellSrc, /BELL_VISIBILITY_COOLDOWN_MS = 2 \* 60 \* 1000/);
assert.match(bellSrc, /refreshIfStale/);
assert.doesNotMatch(bellSrc, /postgres_changes/);
assert.doesNotMatch(bellSrc, /\.channel\(/);

const migrationSql = readFileSync(
  path.join(repoRoot, 'supabase/migrations/20261214210500_prune_stale_notifications_and_disable_realtime.sql'),
  'utf8',
);
assert.match(migrationSql, /drop table public\.reply_notifications/);
assert.match(migrationSql, /drop table public\.job_alerts/);
assert.match(migrationSql, /purge_stale_notifications/);
assert.match(migrationSql, /reply_notifications_user_active_idx/);

const teaserSrc = readFileSync(path.join(repoRoot, 'src/components/BlogTeaserSection.jsx'), 'utf8');
const blogListSrc = readFileSync(path.join(repoRoot, 'src/pages/BlogListPage.jsx'), 'utf8');
assert.match(teaserSrc, /includeBody:\s*false/);
assert.match(blogListSrc, /includeBody:\s*false/);

const blogsSrc = readFileSync(path.join(repoRoot, 'src/services/blogs.js'), 'utf8');
const jobQuestionsSrc = readFileSync(path.join(repoRoot, 'src/services/jobQuestions.js'), 'utf8');
const jobsSrc = readFileSync(path.join(repoRoot, 'src/services/jobs.js'), 'utf8');
assert.match(blogsSrc, /readTimedStorageCache/);
assert.match(jobQuestionsSrc, /RECENT_COMMUNITY_QA_TTL_MS = 10 \* 60 \* 1000/);
assert.match(jobQuestionsSrc, /readTimedStorageCache/);
assert.match(jobsSrc, /PUBLIC_STATS_TTL_MS = 10 \* 60 \* 1000/);
assert.match(jobsSrc, /PUBLIC_JOB_DETAIL_STORAGE_PREFIX/);
assert.match(jobsSrc, /readTimedStorageCache/);
assert.match(jobQuestionsSrc, /JOB_QUESTIONS_STORAGE_PREFIX/);

// 4. Auth role cache shares lookups across tabs and clears both storages cleanly
{
  const local = createMockStorage();
  const session = createMockStorage();
  let clock = 50_000;

  writeAuthRoleCache('role-key', 'user-a', { isAdmin: false }, { localStorage: local, now: () => clock });
  assert.deepEqual(
    readAuthRoleCache('role-key', 'user-a', 60_000, {
      localStorage: local,
      sessionStorage: session,
      now: () => clock + 10_000,
    }),
    { userId: 'user-a', isAdmin: false },
  );
  assert.equal(
    readAuthRoleCache('role-key', 'user-b', 60_000, {
      localStorage: local,
      sessionStorage: session,
      now: () => clock + 10_000,
    }),
    null,
  );
  clearAuthRoleCache('role-key', { localStorage: local, sessionStorage: session });
  assert.equal(local.getItem('role-key'), null);
}

// 5. Verify SiteChatBot avoids mount-time GET ping and auth/service callers use shared helpers
const siteChatBotSrc = readFileSync(path.join(repoRoot, 'src/components/SiteChatBot.jsx'), 'utf8');
assert.doesNotMatch(siteChatBotSrc, /fetchSiteChatMeta/);
assert.match(siteChatBotSrc, /DEFAULT_CHAT_SUGGESTIONS/);

for (const contextFile of [
  'src/context/AdminAuthContext.jsx',
  'src/context/EmployerAuthContext.jsx',
  'src/context/StudentAuthContext.jsx',
]) {
  const src = readFileSync(path.join(repoRoot, contextFile), 'utf8');
  assert.match(src, /readAuthRoleCache/);
  assert.match(src, /writeAuthRoleCache/);
  assert.match(src, /clearAuthRoleCache/);
}

for (const serviceFile of [
  'src/services/jobApplications.js',
  'src/services/studentJobs.js',
  'src/services/studentConsent.js',
]) {
  const src = readFileSync(path.join(repoRoot, serviceFile), 'utf8');
  assert.match(src, /getSessionUser/);
}

console.log('supabase-log-ingestion-reduction.test.mjs: ALL TESTS PASSED! OK');
