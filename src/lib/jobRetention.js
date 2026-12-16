/** Archive published jobs older than this many days (strips heavy SEO fields). */
export const JOB_ARCHIVE_AFTER_DAYS = 90;

/** Permanently delete archived jobs older than this many days. */
export const JOB_PURGE_ARCHIVED_AFTER_DAYS = 180;

/** Admin panel cleanup threshold: permanently delete jobs posted more than this many days ago. */
export const ADMIN_DELETE_OLD_JOBS_AFTER_DAYS = 90;

export const ADMIN_OLD_JOB_SCOPES = ['all', 'admin', 'employer', 'external', 'platform'];

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const getOldJobsCutoffIso = (days = ADMIN_DELETE_OLD_JOBS_AFTER_DAYS, nowMs = Date.now()) => {
  const safeDays = Math.max(1, Number(days) || ADMIN_DELETE_OLD_JOBS_AFTER_DAYS);
  return new Date(nowMs - safeDays * MS_PER_DAY).toISOString();
};

export const isExternalFetchJobSource = (sourceName) => {
  const normalized = String(sourceName || '').trim().toLowerCase();
  if (!normalized) return false;
  return (
    normalized.includes('naukri') ||
    normalized.includes('linkedin') ||
    normalized.includes('indeed.com')
  );
};

export const matchesAdminOldJobsScope = (job, scope = 'all') => {
  const normalizedScope = String(scope || 'all').trim().toLowerCase();
  const hasOwner = Boolean(job?.created_by);
  const isExternal = !hasOwner && isExternalFetchJobSource(job?.source_name);

  if (normalizedScope === 'all') return true;
  if (normalizedScope === 'platform') return !hasOwner;
  if (normalizedScope === 'employer') return hasOwner;
  if (normalizedScope === 'admin') return !hasOwner && !isExternal;
  if (normalizedScope === 'external') return isExternal;
  return false;
};

export const isJobOlderThanDays = (
  job,
  days = ADMIN_DELETE_OLD_JOBS_AFTER_DAYS,
  nowMs = Date.now(),
) => {
  const timestamp = job?.posted_at || job?.created_at;
  if (!timestamp) return false;
  const parsed = new Date(timestamp).getTime();
  if (Number.isNaN(parsed)) return false;
  const safeDays = Math.max(1, Number(days) || ADMIN_DELETE_OLD_JOBS_AFTER_DAYS);
  return parsed < nowMs - safeDays * MS_PER_DAY;
};
