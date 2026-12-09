/** @typedef {'naukri' | 'linkedin_jobs' | 'linkedin_posts'} AutomationChannel */

const PENDING_APPROVAL_CHANNELS = new Set(['linkedin_jobs', 'linkedin_posts']);

/**
 * LinkedIn Jobs and LinkedIn Posts are saved as `pending` so only Admin can
 * review and approve them before they become visible to the public.
 * @param {AutomationChannel | string} channel
 * @returns {'pending' | 'published'}
 */
export function getAutomationPublishStatus(channel) {
  return PENDING_APPROVAL_CHANNELS.has(String(channel || '').trim()) ? 'pending' : 'published';
}

/** @param {AutomationChannel | string} channel */
export function isPendingApprovalChannel(channel) {
  return getAutomationPublishStatus(channel) === 'pending';
}

export const AUTOMATION_CHANNELS = {
  naukri: {
    id: 'naukri',
    label: 'Naukri',
    fetchHint: '2 sequential Apify scrapes (fresher, then roles), then SEO + publish',
  },
  linkedin_jobs: {
    id: 'linkedin_jobs',
    label: 'LinkedIn Jobs',
    fetchHint: 'Apify jobs scraper, then SEO + save as Pending (admin approval)',
  },
  linkedin_posts: {
    id: 'linkedin_posts',
    label: 'LinkedIn Posts',
    fetchHint: 'Hiring post search (preset), then SEO + save as Pending (admin approval)',
  },
};

/** @param {AutomationChannel} channel */
export function getAutomationChannelMeta(channel) {
  return AUTOMATION_CHANNELS[channel] || { id: channel, label: channel, fetchHint: '' };
}

/** @param {AutomationChannel} channel */
export function buildAutomationConfirmMessage(channel, seoGapMs) {
  const meta = getAutomationChannelMeta(channel);
  const gapMin = Math.round(seoGapMs / 60_000);
  const savesPending = isPendingApprovalChannel(channel);
  let fetchStep = '1. Fetch listings from the source';
  if (channel === 'naukri') {
    fetchStep = '1. Fetch Naukri jobs via Apify (fresher finishes, then roles)';
  } else if (channel === 'linkedin_jobs') {
    fetchStep = '1. Fetch LinkedIn Jobs listings (Apify)';
  } else if (channel === 'linkedin_posts') {
    fetchStep = '1. Fetch LinkedIn hiring posts for the selected preset';
  }

  const finalStep = savesPending
    ? '3. Save new jobs as Pending for Admin approval (hidden from public until approved)'
    : '3. Auto-publish jobs with a valid apply link (not already in the database)';

  return (
    `Start ${meta.label} automation?\n\n` +
    `This will:\n` +
    `${fetchStep}\n` +
    `2. Run Make SEO on each new job (${gapMin} min between jobs)\n` +
    `${finalStep}\n\n` +
    'Keep this tab open until finished. You can cancel anytime.'
  );
}
