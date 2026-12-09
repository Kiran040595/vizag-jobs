import { inferJobAdminSourceId } from './jobSourceFilter.js';

/**
 * Resolve the LinkedIn bucket (`linkedin_jobs` or `linkedin_posts`) for a DB job row,
 * or `null` if it is not an external LinkedIn job/post.
 * @param {Record<string, unknown>} job
 * @returns {'linkedin_jobs' | 'linkedin_posts' | null}
 */
export function getLinkedInJobChannel(job) {
  if (!job || job.created_by || job.createdBy) {
    return null;
  }
  const bucket = inferJobAdminSourceId(job);
  if (bucket === 'linkedin_jobs' || bucket === 'linkedin_posts') {
    return bucket;
  }
  return null;
}

/**
 * True when an external LinkedIn job or post is awaiting Admin approval (`status === 'pending'`).
 * @param {Record<string, unknown>} job
 */
export function isPendingLinkedInReviewJob(job) {
  return String(job?.status || '').trim().toLowerCase() === 'pending' && getLinkedInJobChannel(job) !== null;
}

const sortTimeMs = (job) => {
  const value = job?.created_at || job?.posted_at || '';
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : 0;
};

/**
 * Summarize pending LinkedIn jobs and posts awaiting Admin approval.
 * @param {Array<Record<string, unknown>>} jobs
 */
export function summarizePendingLinkedInJobs(jobs = []) {
  let total = 0;
  let linkedinJobs = 0;
  let linkedinPosts = 0;

  for (const job of jobs || []) {
    if (String(job?.status || '').trim().toLowerCase() !== 'pending') continue;
    const channel = getLinkedInJobChannel(job);
    if (!channel) continue;
    total += 1;
    if (channel === 'linkedin_jobs') linkedinJobs += 1;
    else if (channel === 'linkedin_posts') linkedinPosts += 1;
  }

  return { total, linkedinJobs, linkedinPosts };
}

/**
 * Filter and sort pending LinkedIn jobs/posts for the Admin approval queue (newest first).
 * @param {Array<Record<string, unknown>>} jobs
 * @param {{ channel?: 'all' | 'linkedin_jobs' | 'linkedin_posts', search?: string }} [options]
 */
export function filterPendingLinkedInJobs(jobs = [], { channel = 'all', search = '' } = {}) {
  const normalizedChannel = String(channel || 'all').trim().toLowerCase();
  const term = String(search || '').trim().toLowerCase();

  return (jobs || [])
    .filter((job) => {
      if (String(job?.status || '').trim().toLowerCase() !== 'pending') {
        return false;
      }
      const jobChannel = getLinkedInJobChannel(job);
      if (!jobChannel) {
        return false;
      }
      if (normalizedChannel !== 'all' && jobChannel !== normalizedChannel) {
        return false;
      }
      if (!term) {
        return true;
      }
      const haystack = [
        job.title,
        job.company,
        job.location,
        job.category,
        job.slug,
        job.source_url,
        job.apply_link,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    })
    .sort((left, right) => sortTimeMs(right) - sortTimeMs(left));
}
