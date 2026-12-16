import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  ADMIN_DELETE_OLD_JOBS_AFTER_DAYS,
  JOB_ARCHIVE_AFTER_DAYS,
  JOB_PURGE_ARCHIVED_AFTER_DAYS,
  getOldJobsCutoffIso,
  isExternalFetchJobSource,
  isJobOlderThanDays,
  matchesAdminOldJobsScope,
} from '../src/lib/jobRetention.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const adminJobsSrc = readFileSync(path.join(repoRoot, 'src/services/adminJobs.js'), 'utf8');
const adminJobsPageSrc = readFileSync(path.join(repoRoot, 'src/pages/AdminJobsPage.jsx'), 'utf8');
const externalFetchPageSrc = readFileSync(
  path.join(repoRoot, 'src/pages/AdminExternalFetchPage.jsx'),
  'utf8',
);
const modalSrc = readFileSync(
  path.join(repoRoot, 'src/components/admin/DeleteOldJobsModal.jsx'),
  'utf8',
);
const migrationSrc = readFileSync(
  path.join(repoRoot, 'supabase/migrations/20261216155836_admin_delete_old_jobs.sql'),
  'utf8',
);
const protectMigrationSrc = readFileSync(
  path.join(repoRoot, 'supabase/migrations/20261216161602_protect_admin_employer_from_old_job_delete.sql'),
  'utf8',
);

test('jobRetention exports expected constants and 90-day cutoff helper', () => {
  assert.equal(ADMIN_DELETE_OLD_JOBS_AFTER_DAYS, 90);
  assert.equal(JOB_ARCHIVE_AFTER_DAYS, 90);
  assert.equal(JOB_PURGE_ARCHIVED_AFTER_DAYS, 180);

  const nowMs = Date.UTC(2026, 11, 16, 12, 0, 0);
  const cutoffIso = getOldJobsCutoffIso(90, nowMs);
  assert.equal(cutoffIso, new Date(nowMs - 90 * 24 * 60 * 60 * 1000).toISOString());
});

test('isJobOlderThanDays checks 90-day boundary using posted_at with created_at fallback', () => {
  const nowMs = Date.UTC(2026, 11, 16, 12, 0, 0);
  const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;

  assert.equal(
    isJobOlderThanDays({ posted_at: new Date(nowMs - ninetyDaysMs - 1000).toISOString() }, 90, nowMs),
    true,
  );
  assert.equal(
    isJobOlderThanDays({ posted_at: new Date(nowMs - ninetyDaysMs).toISOString() }, 90, nowMs),
    false,
  );
  assert.equal(
    isJobOlderThanDays({ posted_at: new Date(nowMs - 10 * 24 * 60 * 60 * 1000).toISOString() }, 90, nowMs),
    false,
  );
  assert.equal(
    isJobOlderThanDays({ posted_at: null, created_at: new Date(nowMs - ninetyDaysMs - 5000).toISOString() }, 90, nowMs),
    true,
  );
  assert.equal(isJobOlderThanDays({ posted_at: null, created_at: null }, 90, nowMs), false);
  assert.equal(isJobOlderThanDays({ posted_at: 'not-a-date' }, 90, nowMs), false);
});

test('matchesAdminOldJobsScope separates admin, employer, external, platform, and all scopes', () => {
  const adminJob = { created_by: null, source_name: 'Admin Post' };
  const companyCareerJob = { created_by: null, source_name: 'Direct Company Website' };
  const employerJob = { created_by: 'emp-123', source_name: '' };
  const naukriJob = { created_by: null, source_name: 'Naukri Vizag' };
  const linkedInJob = { created_by: null, source_name: 'LinkedIn Posts' };
  const indeedJob = { created_by: null, source_name: 'Indeed.com' };

  assert.equal(isExternalFetchJobSource('Naukri Vizag'), true);
  assert.equal(isExternalFetchJobSource('Direct Company Website'), false);

  for (const job of [adminJob, companyCareerJob, employerJob, naukriJob, linkedInJob, indeedJob]) {
    assert.equal(matchesAdminOldJobsScope(job, 'all'), true);
  }

  assert.equal(matchesAdminOldJobsScope(adminJob, 'admin'), true);
  assert.equal(matchesAdminOldJobsScope(companyCareerJob, 'admin'), true);
  assert.equal(matchesAdminOldJobsScope(employerJob, 'admin'), false);
  assert.equal(matchesAdminOldJobsScope(naukriJob, 'admin'), false);

  assert.equal(matchesAdminOldJobsScope(employerJob, 'employer'), true);
  assert.equal(matchesAdminOldJobsScope(adminJob, 'employer'), false);

  assert.equal(matchesAdminOldJobsScope(naukriJob, 'external'), true);
  assert.equal(matchesAdminOldJobsScope(linkedInJob, 'external'), true);
  assert.equal(matchesAdminOldJobsScope(indeedJob, 'external'), true);
  assert.equal(matchesAdminOldJobsScope(adminJob, 'external'), false);
  assert.equal(matchesAdminOldJobsScope(employerJob, 'external'), false);

  assert.equal(matchesAdminOldJobsScope(adminJob, 'platform'), true);
  assert.equal(matchesAdminOldJobsScope(naukriJob, 'platform'), true);
  assert.equal(matchesAdminOldJobsScope(employerJob, 'platform'), false);
});

test('adminJobs service and SQL migration implement admin-gated external-only preview and delete RPCs', () => {
  assert.match(adminJobsSrc, /export const previewOldJobsDelete = async/);
  assert.match(adminJobsSrc, /export const deleteOldJobs = async/);
  assert.match(adminJobsSrc, /scope = 'external'/);
  assert.match(adminJobsSrc, /rpc\('preview_old_jobs_delete'/);
  assert.match(adminJobsSrc, /rpc\('delete_old_jobs'/);
  assert.match(adminJobsSrc, /invalidatePublicJobCache\(\)/);

  assert.match(migrationSrc, /create policy "Admins can delete jobs"/);
  assert.match(protectMigrationSrc, /create or replace function public\.preview_old_jobs_delete/);
  assert.match(protectMigrationSrc, /create or replace function public\.delete_old_jobs/);
  assert.match(protectMigrationSrc, /matches_admin_job_scope\('external'/);
  assert.match(protectMigrationSrc, /Admin-posted and employer-posted jobs are protected from bulk deletion/);
  assert.match(protectMigrationSrc, /security invoker/);
  assert.match(protectMigrationSrc, /public\.is_admin\(\(select auth\.uid\(\)\)\)/);
  assert.match(protectMigrationSrc, /revoke all on function public\.delete_old_jobs\(integer, text\) from public/);
  assert.match(protectMigrationSrc, /grant execute on function public\.delete_old_jobs\(integer, text\) to authenticated/);
});

test('DeleteOldJobsModal uses native accessible dialog and is wired into admin job pages', () => {
  assert.match(modalSrc, /<dialog[\s\S]*aria-labelledby=\{titleId\}/);
  assert.match(modalSrc, /dialog\.showModal\(\)/);
  assert.match(modalSrc, /autoFocus/);
  assert.doesNotMatch(modalSrc, /role="dialog"|aria-modal/);
  assert.match(modalSrc, /previewOldJobsDelete\(\{ olderThanDays, scope: 'external' \}\)/);
  assert.match(modalSrc, /deleteOldJobs\(\{ olderThanDays, scope: 'external' \}\)/);
  assert.match(modalSrc, /Protected: Jobs posted by Admin or Employers/);

  assert.match(adminJobsPageSrc, /Delete old external jobs \(90d\+\)/);
  assert.match(adminJobsPageSrc, /<DeleteOldJobsModal/);
  assert.match(externalFetchPageSrc, /Delete old external jobs \(90d\+\)/);
  assert.match(externalFetchPageSrc, /<DeleteOldJobsModal/);
});
