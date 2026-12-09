/**
 * Unit tests for LinkedIn Jobs & Posts admin-approval workflow.
 *
 * Run with: node --test tests/linkedin-admin-approval.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildAutomationConfirmMessage,
  getAutomationPublishStatus,
  isPendingApprovalChannel,
} from '../src/lib/automationChannels.js';
import {
  filterPendingLinkedInJobs,
  getLinkedInJobChannel,
  isPendingLinkedInReviewJob,
  summarizePendingLinkedInJobs,
} from '../src/lib/pendingLinkedInJobs.js';
import {
  AUTOMATION_STATUS_LABELS,
  createEmptyAutomationReport,
} from '../src/lib/naukriAutomationReport.js';

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('automationChannels LinkedIn approval policy', () => {
  it('saves linkedin_jobs and linkedin_posts as pending while keeping naukri published', () => {
    assert.equal(getAutomationPublishStatus('linkedin_jobs'), 'pending');
    assert.equal(getAutomationPublishStatus('linkedin_posts'), 'pending');
    assert.equal(getAutomationPublishStatus('naukri'), 'published');

    assert.equal(isPendingApprovalChannel('linkedin_jobs'), true);
    assert.equal(isPendingApprovalChannel('linkedin_posts'), true);
    assert.equal(isPendingApprovalChannel('naukri'), false);
  });

  it('updates confirmation prompt copy for LinkedIn pending approval vs Naukri auto-publish', () => {
    const liJobsPrompt = buildAutomationConfirmMessage('linkedin_jobs', 180_000);
    const liPostsPrompt = buildAutomationConfirmMessage('linkedin_posts', 180_000);
    const naukriPrompt = buildAutomationConfirmMessage('naukri', 180_000);

    assert.match(liJobsPrompt, /Pending for Admin approval/i);
    assert.match(liPostsPrompt, /Pending for Admin approval/i);
    assert.match(naukriPrompt, /Auto-publish jobs/i);
  });
});

describe('pendingLinkedInJobs helpers', () => {
  const sampleJobs = [
    {
      id: 'li-job-1',
      title: 'Software Engineer',
      company: 'Acme Tech',
      location: 'Visakhapatnam',
      category: 'IT & Software',
      status: 'pending',
      created_by: null,
      source_name: 'linkedin.com',
      source_url: 'https://www.linkedin.com/jobs/view/123456',
      apply_link: 'https://www.linkedin.com/jobs/view/123456',
      created_at: '2026-12-09T10:00:00Z',
    },
    {
      id: 'li-post-1',
      title: 'Hiring Java Developer',
      company: 'Vizag Systems',
      location: 'Vizag',
      category: 'IT & Software',
      status: 'pending',
      created_by: null,
      source_name: 'linkedin.com',
      source_url: 'https://www.linkedin.com/posts/hr_hiring-activity-999',
      apply_link: 'mailto:hr@vizagsystems.in',
      created_at: '2026-12-09T12:00:00Z',
    },
    {
      id: 'li-published',
      title: 'Approved LinkedIn Role',
      company: 'Approved Corp',
      status: 'published',
      created_by: null,
      source_name: 'linkedin.com',
      source_url: 'https://www.linkedin.com/jobs/view/777',
      created_at: '2026-12-09T13:00:00Z',
    },
    {
      id: 'employer-pending',
      title: 'Employer Pending Role',
      company: 'Local Co',
      status: 'pending',
      created_by: '11111111-1111-1111-1111-111111111111',
      source_name: 'linkedin.com',
      source_url: 'https://www.linkedin.com/jobs/view/888',
      created_at: '2026-12-09T14:00:00Z',
    },
    {
      id: 'naukri-pending',
      title: 'Naukri Role',
      company: 'Other Co',
      status: 'pending',
      created_by: null,
      source_name: 'naukri.com',
      source_url: 'https://www.naukri.com/job-listings-1',
      created_at: '2026-12-09T15:00:00Z',
    },
  ];

  it('classifies external LinkedIn jobs vs posts and excludes employer/published/other sources', () => {
    assert.equal(getLinkedInJobChannel(sampleJobs[0]), 'linkedin_jobs');
    assert.equal(getLinkedInJobChannel(sampleJobs[1]), 'linkedin_posts');
    assert.equal(getLinkedInJobChannel(sampleJobs[3]), null);
    assert.equal(getLinkedInJobChannel(sampleJobs[4]), null);

    assert.equal(isPendingLinkedInReviewJob(sampleJobs[0]), true);
    assert.equal(isPendingLinkedInReviewJob(sampleJobs[1]), true);
    assert.equal(isPendingLinkedInReviewJob(sampleJobs[2]), false);
    assert.equal(isPendingLinkedInReviewJob(sampleJobs[3]), false);
    assert.equal(isPendingLinkedInReviewJob(sampleJobs[4]), false);
  });

  it('summarizes and filters pending LinkedIn jobs and posts newest first', () => {
    assert.deepEqual(summarizePendingLinkedInJobs(sampleJobs), {
      total: 2,
      linkedinJobs: 1,
      linkedinPosts: 1,
    });

    const allPending = filterPendingLinkedInJobs(sampleJobs);
    assert.deepEqual(
      allPending.map((j) => j.id),
      ['li-post-1', 'li-job-1'],
    );

    const postsOnly = filterPendingLinkedInJobs(sampleJobs, { channel: 'linkedin_posts' });
    assert.deepEqual(
      postsOnly.map((j) => j.id),
      ['li-post-1'],
    );

    const searchAcme = filterPendingLinkedInJobs(sampleJobs, { search: 'acme' });
    assert.deepEqual(
      searchAcme.map((j) => j.id),
      ['li-job-1'],
    );
  });
});

describe('automation report and pipeline wiring', () => {
  it('supports pending_review status and savedPending count in report model', () => {
    const report = createEmptyAutomationReport('linkedin_jobs', 'LinkedIn Jobs');
    assert.equal(report.stats.savedPending, 0);
    assert.equal(AUTOMATION_STATUS_LABELS.pending_review.label, 'Pending admin approval');
  });

  it('CLI and browser pipelines both route through getAutomationPublishStatus', () => {
    const cliSrc = readFileSync(path.join(repoRoot, 'scripts/auto-external-pipeline.mjs'), 'utf8');
    const browserSrc = readFileSync(path.join(repoRoot, 'src/lib/externalFetchAutomation.js'), 'utf8');

    assert.match(cliSrc, /getAutomationPublishStatus\(CHANNEL\)/);
    assert.match(cliSrc, /publishJob\(optimized,\s*targetStatus\)/);
    assert.doesNotMatch(cliSrc, /publishJob\(optimized,\s*['"]published['"]\)/);

    assert.match(browserSrc, /getAutomationPublishStatus\(channel\)/);
    assert.match(browserSrc, /createAdminJob\(job,\s*targetStatus\)/);
    assert.doesNotMatch(browserSrc, /createAdminJob\(job,\s*['"]published['"]\)/);
  });
});
