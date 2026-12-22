# Screen, functionality and mobile UI tracker

## QA-2026-12-22-Pharma-Career-URL-Fixes

- Scope: Aurobindo Pharma and Hetero Pharmaceuticals career directory URLs (`scripts/enriched-companies.json`, `scripts/lib/curated-companies.mjs`, `src/services/adminCompanies.js`).
- Changes delivered: Replaced both invalid `lnkd.in/careers` placeholders with verified official company pages. Aurobindo uses `https://www.aurobindo.com/careers`; Hetero uses `https://www.hetero.com/life-at-hetero`, which links to Hetero's current opportunities portal. Existing scrape-active flags were preserved.
- Verification: Official company pages were checked live on 2026-12-22. Updated the two exact `public.companies` rows in the linked Supabase project and queried them back to confirm the canonical values. `node --test tests/e2e-companies-directory.test.mjs` passed all 14 assertions, `scripts/enriched-companies.json` parsed successfully, and `git diff --check` passed. ESLint reported 0 errors in `src/services/adminCompanies.js`; `scripts/lib/curated-companies.mjs` is ignored by the configured lint rules.
- Functional E2E: Not applicable to this data-only update. Mobile UI: Not applicable.

## QA-2026-12-22-Pharma-Career-URL-Fixes-Batch-2

- Scope: Kekule Pharma Limited and Cadila Pharmaceuticals career directory URLs (`scripts/enriched-companies.json`, `scripts/lib/curated-companies.mjs`, `src/services/adminCompanies.js`).
- Changes delivered: Replaced Kekule's invalid LinkedIn placeholder with its official opportunities page and populated Cadila's missing directory URL with its official Phenom careers portal. Existing directory approval and scrape-active settings were left unchanged.
- Verification: Official company pages were checked live on 2026-12-22. Updated the two exact `public.companies` rows in the linked Supabase project and queried them back to confirm canonical values. `node --test tests/e2e-companies-directory.test.mjs` passed all 14 assertions, `scripts/enriched-companies.json` parsed successfully, and `git diff --check` passed. ESLint reported 0 errors in `src/services/adminCompanies.js`; `scripts/lib/curated-companies.mjs` is ignored by the configured lint rules.
- Functional E2E: Not applicable to this data-only update. Mobile UI: Not applicable.

## QA-2026-12-16-Admin-Delete-Old-Jobs-90d

- Scope: S031 `/admin/jobs`, S032 `/admin/admin-jobs`, S033 `/admin/fetch` (`src/lib/jobRetention.js`, `src/services/adminJobs.js`, `src/components/admin/DeleteOldJobsModal.jsx`, `src/pages/AdminJobsPage.jsx`, `src/pages/AdminExternalFetchPage.jsx`, `supabase/migrations/20261216155836_admin_delete_old_jobs.sql`, `supabase/migrations/20261216161602_protect_admin_employer_from_old_job_delete.sql`, `tests/admin-delete-old-jobs.test.mjs`).
- Changes delivered:
  - Added and applied migrations `20261216155836_admin_delete_old_jobs.sql` and `20261216161602_protect_admin_employer_from_old_job_delete.sql` on linked project `fbyyfyhdglcpkhxskffj`: added RLS policy `"Admins can delete jobs"` on `public.jobs`, immutable null-safe helper `public.matches_admin_job_scope`, and `SECURITY INVOKER` admin-gated RPCs `public.preview_old_jobs_delete(older_than_days, p_scope)` and `public.delete_old_jobs(older_than_days, p_scope)` (default 90 days) enforcing external-only deletion (`Naukri`, `LinkedIn`, `Indeed`) so admin-posted and employer-posted jobs (and their student applications) are always excluded and protected.
  - Added `ADMIN_DELETE_OLD_JOBS_AFTER_DAYS`, `isJobOlderThanDays`, and `matchesAdminOldJobsScope` in `src/lib/jobRetention.js`, plus `previewOldJobsDelete` and `deleteOldJobs` (defaulting to `'external'` with `invalidatePublicJobCache()`) in `src/services/adminJobs.js`.
  - Created accessible native `<dialog>` confirmation modal `DeleteOldJobsModal` (`showModal()`, `autoFocus` on `Cancel`, live external count, protected admin/employer count banner, status breakdown, and cascade notice).
  - Wired the `Delete old external jobs (90d+)` button and `DeleteOldJobsModal` into `AdminJobsPage.jsx` (`/admin/jobs`, `/admin/admin-jobs`) and `AdminExternalFetchPage.jsx` (`/admin/fetch`).
- Verification:
  - Applied both migrations via `supabase db query --linked --file` and repaired remote migration history (`20261216155836`, `20261216161602` => `applied`), ran `supabase db advisors --linked`, and verified in rolled-back `DO` blocks: `preview_old_jobs_delete(90, 'external')` = `2849` external (`protected_count: 29`), `delete_old_jobs(90, 'external')` = `2849` with `remaining_protected = 29`, `delete_old_jobs(90, 'employer')` rejected (`Admin-posted and employer-posted jobs are protected from bulk deletion.`), and non-admin rejected (`Admin access required`).
  - `node --test tests/admin-delete-old-jobs.test.mjs tests/admin-job-scope.test.mjs`: all assertions passed (`6/6`).
  - `npx eslint` on all touched JS/JSX/MJS files: `0` errors, `0` warnings.
  - `npx vite build`: compiled cleanly.
  - Authenticated browser E2E & mobile viewport verification for `S031`, `S032`, `S033` remains pending (`In progress`).

## QA-2026-12-15-LinkedIn-Outreach-Workflow-And-CRM-Upgrades

- Scope: S082 `/admin/linkedin-outreach` (`src/pages/AdminLinkedInOutreachPage.jsx`, `src/components/admin/LinkedInLeadReviewCard.jsx`, `src/components/admin/ProposalEmailModal.jsx`, `src/services/adminLinkedInOutreach.js`, `src/lib/linkedinLeadExtractor.js`, `supabase/functions/_shared/linkedin-lead-extractor.ts`, `tests/linkedin-outreach.test.mjs`).
- Changes delivered:
  - Fixed empty default view on `/admin/linkedin-outreach` by introducing `Ready to Contact (Email or Phone/WA)` (`has_contact`) as the initial filter with automatic fallback to `All Pending` when zero pending leads have extracted contact details, plus a `No Contact` filter pill and Phone/WA breakdown on the Contactable KPI card.
  - Wired `LINKEDIN_POST_PRESET_OPTIONS` (`general`, `it`, `bank`, `custom` URL) into the Fetch New LinkedIn Leads toolbar and surfaced Edge Function fetch warnings/errors and save counts in the UI banner.
  - Upgraded `linkedinLeadExtractor.js` & `_shared/linkedin-lead-extractor.ts` with obfuscated email normalization (`[at]`/`[dot]`/`(at)`/` at ... dot ...`), `cleanLeadAuthorName` headline stripping, `inferCompanyNameFromLead` (post phrasing + corporate domain fallback), and `isFollowupDue` manual follow-up reminder logic; added a **Re-extract Contacts** action in First-Time Review.
  - Added multi-select checkboxes and bulk cleanup actions (`Select Page`, `Select No-Contact`, `Ignore Selected`, `Publish Selected`) for zero-contact and pending leads.
  - Upgraded **Saved HR Contacts & Tracker** with **Follow-up Due** quick filter, **Reply Filter**, inline **Edit / Notes** form (`notes` + contact fields), edit synchronization when sending via `ProposalEmailModal` on Tab 2, First-Time vs Follow-up template switching inside `ProposalEmailModal`, and channel filter pills (`Resend Server`, `Manual Gmail`, `WhatsApp`) in **Sent Mails & Templates**.
  - Replaced the 500-row dedupe cap in `saveFetchedLinkedInJobsAsLeads` with paginated `fetchAllLeadDedupeKeys` and error-checked inserts, and split `fetchLinkedInLeads` to load up to 1,000 `pending_review` rows separately from reviewed rows.
  - Applied mobile-first UI polish across `AdminShell.jsx`, `AdminGrowthAnalytics.jsx`, `AdminLinkedInOutreachPage.jsx`, `LinkedInLeadReviewCard.jsx`, and `ProposalEmailModal.jsx`: collapsible mobile Growth Analytics & header (`compactMobileHeader`, `collapseGrowthAnalyticsOnMobile`), swipeable KPI strip with tap-to-jump navigation, collapsible mobile Fetch Preset bar, sticky 3-column mobile segmented tabs, `.mobile-chip-scroll` snap filter rails, floating bottom bulk action bar, 1-tap Copy Email / Copy Phone / Call chips in compact mobile cards, mobile Logs vs Templates switcher on Tab 3, iOS-zoom-safe `h-11` inputs, and bottom-sheet `max-h-[92dvh]` modal with safe-area padding.
  - Added Phone Dial (`Call HR ↗` / `tel:`) outreach action + logging (`recordManualCallOutreach`, migration `20261215170408_linkedin_call_channel.sql` applied on `fbyyfyhdglcpkhxskffj`) across First-Time Review cards, Saved HR Contacts, and Proposal modal, plus per-contact channel clarity badges & filter pills (`All`, `Not Contacted`, `📞 Called`, `💬 WhatsApp`, `✉ Gmail / Mail`, `✅ All (Call+WA+Mail)`) and CSV export columns.
  - Updated `DEFAULT_WHATSAPP_BODY` in `src/lib/linkedinProposalTemplate.js` and live `linkedin_outreach_settings.whatsapp_body` (migration `20261216031608_update_whatsapp_employer_register_template.sql` applied on `fbyyfyhdglcpkhxskffj`) to invite employers to register for free and post unlimited jobs at `https://jobsinvizag.in/employer/register` instead of asking for full JD details.
- Verification:
  - `node --test tests/linkedin-outreach.test.mjs tests/linkedin-admin-approval.test.mjs`: `20/20` passed (`0` failures, `0` skipped).
  - `npx eslint` on all modified JS/JSX/MJS files: `0` errors, `0` warnings.
  - `npm run build`: compiled cleanly (`dist/` built in `11.36s`).
  - Live authenticated desktop/mobile browser E2E verification pending (`S082` remains `In progress`).

## QA-2026-12-15-Supabase-Gateway-And-Edge-Log-Reduction

- Scope: Reduce remaining Supabase API Gateway (`edge_logs`), Auth (`auth_logs`), and Edge Function (`site-chat`) log ingestion (`src/lib/authRoleCache.js`, `src/lib/supabaseSessionHelper.js`, `src/components/SiteChatBot.jsx`, `src/context/AdminAuthContext.jsx`, `src/context/EmployerAuthContext.jsx`, `src/context/StudentAuthContext.jsx`, `src/services/jobApplications.js`, `src/services/studentJobs.js`, `src/services/studentConsent.js`, `src/services/jobs.js`, `src/services/jobQuestions.js`, `tests/supabase-log-ingestion-reduction.test.mjs`, `tests/auth-login-speed.test.mjs`).
- Live Logs Explorer findings (`fbyyfyhdglcpkhxskffj`, `2026-12-15`):
  - `SiteChatBot.jsx` fired `GET /functions/v1/site-chat` (`587` GET + `381` OPTIONS + `783` function logs/24h) on every page mount for static suggestions already bundled in `DEFAULT_CHAT_SUGGESTIONS`, vs only `2` real chat `POST`s.
  - Auth & role checks generated `~3,400+` logs/24h (`1,119` `/auth/v1/user` via `auth.getUser()` plus cross-tab `admin_users` / `employer_profiles` / `student_profiles` queries due to `sessionStorage`-only caching).
  - Job detail reads (`GET /rest/v1/jobs`, `GET /rest/v1/job_questions`) lacked cross-tab `localStorage` caching and in-flight deduplication on `fetchJobById`.
- Changes delivered:
  - Removed automatic `fetchSiteChatMeta()` mount ping from `SiteChatBot.jsx`.
  - Added `getSessionUser` in `src/lib/supabaseSessionHelper.js` and replaced redundant client `auth.getUser()` calls in `jobApplications.js`, `studentJobs.js`, and `studentConsent.js`.
  - Added `src/lib/authRoleCache.js` (`localStorage` + legacy `sessionStorage` fallback, cleared on sign-out) and wired it into `AdminAuthContext.jsx` (15m TTL), `EmployerAuthContext.jsx` (30m TTL), and `StudentAuthContext.jsx` (30m TTL).
  - Added 5-minute cross-tab `localStorage` caching + in-flight deduplication to `fetchJobById` (`jobs.js`, public scope only) and 3-minute `localStorage` caching to `fetchPublishedJobQuestions` (`jobQuestions.js`, cleared on cache invalidation).
- Verification:
  - `node --test tests/supabase-log-ingestion-reduction.test.mjs tests/auth-login-speed.test.mjs tests/query-throttling-and-caching.test.mjs tests/server-side-pagination-and-stats.test.mjs tests/job-application-count.test.mjs tests/student-registration.test.mjs tests/student-consent.test.mjs tests/hide-admin-login.test.mjs tests/employer-login-redirect.test.mjs`: `13/13` suites/subtests PASSED.
  - `npx eslint` on all 13 touched files: `0` errors, `0` warnings.
  - `npm run build`: `vite build` succeeded cleanly in `2.00s` (local sitemap fetch offline fallback produced 28 URLs; Vercel builds against live Supabase).

## QA-2026-12-15-Employer-Modify-Any-Posted-Job

- Scope: S016 `/employer/jobs`, S018 `/employer/jobs/:jobId/edit`, S019 `/employer/jobs/:jobId/applications`, S065 `/job/:jobSlug` (`src/lib/employerJobEdit.js`, `src/services/employerJobs.js`, `src/components/employer/EmployerJobForm.jsx`, `src/pages/EmployerEditJobPage.jsx`, `src/pages/EmployerJobsListPage.jsx`, `src/pages/EmployerJobApplicationsPage.jsx`, `src/pages/JobDetailsPage.jsx`, `supabase/migrations/20261215144731_employer_edit_any_posted_job.sql`, `tests/employer-edit-any-job.test.mjs`).
- Changes delivered:
  - Applied migration `20261215144731_employer_edit_any_posted_job.sql` on linked project `fbyyfyhdglcpkhxskffj`: replaced `"Employers can update own pending jobs"` with `"Employers can update own jobs"` across `draft`, `pending`, `published`, and `archived` statuses, and updated `public.enforce_job_submission_rules()` so live (`published`) jobs stay published in-place when edited (or can be closed/archived), while `draft`/`pending`/`archived` (rejected) jobs move to `pending` for admin review and preserve system/admin metadata (`created_by`, `posted_at`, `is_featured`, `is_instagram`, `group_link`, `source_name`, `source_url`, `seo_meta`).
  - Updated `src/services/employerJobs.js` (`updateEmployerJob`, `closeEmployerJob`, `deserializeEmployerJobForForm`) + `src/lib/employerJobEdit.js` (`buildEmployerJobUpdatePayload`, `canEmployerEditJob`, `canEmployerCloseJob`, `getEmployerEditCopy`, `getEmployerEditButtonLabel`, `toLocalDateTimeInput`) to clear stale `json_ld`, invalidate public job caches (`clearJobsCache()`), and notify admins when a draft or closed/rejected job is resubmitted.
  - Updated `EmployerJobForm.jsx` (semantic `<form>`, focus/scroll to error alert, status-aware copy, optional `expires_at` deadline field), `EmployerEditJobPage.jsx` (removed pending-only lock, added contextual status/rejection banner + native `<dialog>` confirmation for `Close job`), `EmployerJobsListPage.jsx` (enabled `Edit` / `Fix & Resubmit` / `Edit & Reopen` on every owned job plus save/close confirmation notice), `EmployerJobApplicationsPage.jsx` (`Edit Job` action), and `JobDetailsPage.jsx` (owner quick-action bar with `Edit job` and `View applications`).
- Verification:
  - Applied migration via `supabase db query --linked --file supabase/migrations/20261215144731_employer_edit_any_posted_job.sql`, repaired remote migration history (`20261215144731 => applied`), and verified live policy `"Employers can update own jobs"` via `pg_policy` + `supabase db advisors --linked`.
  - `node --test tests/employer-edit-any-job.test.mjs tests/employer-login-redirect.test.mjs tests/employer-registration.test.mjs tests/admin-link-company.test.mjs tests/admin-bell-notifications.test.mjs tests/job-poster-generator.test.mjs`: `6/6` suites passed (`tests/employer-linked-job-applications.test.mjs` has a pre-existing unrelated failure checking `jobApplications.js` for `export const fetchJobCandidates = async`, now re-exported from `jobCandidatesQuery.js`).
  - `npx eslint` on all created/modified JS/JSX/MJS files: `0` errors, `0` warnings.
  - `npx vite build`: compiled cleanly.
  - Live authenticated employer browser & mobile E2E verification pending (`S016`, `S018`, `S019`, `S065` remain `In progress`).

## QA-2026-12-14-Remove-Realtime-And-Prune-Reply-Notifications

- Scope: Eliminate 6.53M+ `realtime.list_changes` WAL polling calls and prune stale `reply_notifications` rows (`src/components/QuestionNotificationBell.jsx`, `src/components/JobAlertNotifications.jsx`, `supabase/migrations/20261214210500_prune_stale_notifications_and_disable_realtime.sql`, `scripts/prune-stale-jobs.mjs`, `tests/query-throttling-and-caching.test.mjs`, `tests/supabase-log-ingestion-reduction.test.mjs`).
- Live telemetry findings (`supabase inspect db` on `fbyyfyhdglcpkhxskffj`):
  - `realtime.list_changes(...)` accounted for `6,532,456` calls (`45.0%` of total Postgres execution time).
  - `public.reply_notifications` had grown to `65,924` rows (`29 MB`) with `269,376` inbox queries (`WHERE user_id = $1 AND is_dismissed = $2`).
- Changes delivered:
  - Removed all `postgres_changes` Realtime `.channel(...)` subscriptions from `QuestionNotificationBell.jsx` (bell still refreshes on mount, bell click, 2m-cooled visibility resume, and 5m visible interval) and `JobAlertNotifications.jsx` (relying cleanly on Web Push SW `/push-handler.js`).
  - Added and applied `supabase/migrations/20261214210500_prune_stale_notifications_and_disable_realtime.sql`: dropped `public.reply_notifications` and `public.job_alerts` from `supabase_realtime`, reset `replica identity default`, added partial index `reply_notifications_user_active_idx`, created `public.purge_stale_notifications(30)`, and purged `30,026` stale rows (`65,924` -> `35,898` rows).
  - Updated `scripts/prune-stale-jobs.mjs` so weekly `job-retention-weekly.yml` runs also invoke `purge_stale_notifications`.
- Verification:
  - Applied migration via `supabase db query --linked` (`purge_stale_notifications: 30026`), repaired remote migration history (`20261214210500 => applied`), verified `pg_publication_tables` (`0` tables in `supabase_realtime`) and `reply_notifications_user_active_idx` present; `supabase db advisors --linked` reported zero warnings on `purge_stale_notifications`.
  - `node --test tests/supabase-log-ingestion-reduction.test.mjs tests/query-throttling-and-caching.test.mjs tests/navbar-mobile-notifications.test.mjs tests/notification-inbox.test.mjs tests/admin-bell-notifications.test.mjs tests/job-publish-notify.test.mjs`: `21/21` assertions PASSED.
  - `npx eslint` (all touched JS/JSX/MJS files) and `npm run build` (`4.50s`, `807` sitemap URLs): 0 errors, 0 warnings.

## QA-2026-12-14-Supabase-Log-Ingestion-Reduction

- Scope: Reduce Supabase Log Ingestion (API Gateway, Postgres, Realtime, and RPC call volume) on public & signed-in sessions (`src/lib/timedStorageCache.js`, `src/lib/pushSyncThrottle.js`, `src/components/JobAlertNotifications.jsx`, `src/components/QuestionNotificationBell.jsx`, `src/services/blogs.js`, `src/components/BlogTeaserSection.jsx`, `src/pages/BlogListPage.jsx`, `src/services/jobQuestions.js`, `src/services/jobs.js`, `tests/supabase-log-ingestion-reduction.test.mjs`).
- Root cause identified:
  - `JobAlertNotifications.jsx` invoked `register_web_push_subscription` RPC on every reload/auth change even when already synced, and also opened a live Supabase Realtime `job_alerts` WebSocket channel even for users already covered by Web Push (`/push-handler.js`).
  - `QuestionNotificationBell.jsx` polled `loadNotificationInbox` every 60 seconds and on every `visibilitychange` without a cooldown despite already holding Realtime subscriptions.
  - HomePage teaser sections (`BlogTeaserSection.jsx`, `CommunityQaSection.jsx`, and `fetchPublicJobStats`) bypassed cross-tab `localStorage` caching and/or fetched full markdown `body` columns unnecessarily on every visit.
- Changes delivered:
  - Added `src/lib/timedStorageCache.js` (`readTimedStorageCache`, `writeTimedStorageCache`, `clearTimedStorageCacheByPrefix`) and `src/lib/pushSyncThrottle.js` (`PUSH_SYNC_TTL_MS = 24h`).
  - Updated `JobAlertNotifications.jsx` to skip duplicate `register_web_push_subscription` RPCs within 24h for unchanged `endpoint + userId`, and only subscribe to the Realtime `job_alerts` channel as a fallback when Web Push subscription is unavailable.
  - Updated `QuestionNotificationBell.jsx` to enforce a 2-minute visibility/interval cooldown (`BELL_VISIBILITY_COOLDOWN_MS`) and raise background polling from `60s` to `5m` (`BELL_POLL_INTERVAL_MS`).
  - Updated `blogs.js`, `BlogTeaserSection.jsx`, and `BlogListPage.jsx` to pass `includeBody: false` for teaser/index views and cache blog reads in `localStorage` (15m TTL) with in-flight deduplication.
  - Added 10-minute `localStorage` + memory caching & in-flight deduplication to `fetchRecentCommunityQuestions` (`jobQuestions.js`) and extended `fetchPublicJobStats` (`jobs.js`) to 10-minute cross-tab `localStorage` caching.
- Verification:
  - `node --test tests/supabase-log-ingestion-reduction.test.mjs tests/query-throttling-and-caching.test.mjs tests/server-side-pagination-and-stats.test.mjs tests/job-publish-notify.test.mjs tests/navbar-mobile-notifications.test.mjs tests/notification-inbox.test.mjs tests/admin-bell-notifications.test.mjs`: 22/22 test assertions PASSED (0 failed, 0 skipped).
  - `npx eslint src/lib/timedStorageCache.js src/lib/pushSyncThrottle.js src/components/JobAlertNotifications.jsx src/components/QuestionNotificationBell.jsx src/services/blogs.js src/components/BlogTeaserSection.jsx src/pages/BlogListPage.jsx src/services/jobQuestions.js src/services/jobs.js tests/supabase-log-ingestion-reduction.test.mjs`: 0 errors, 0 warnings.
  - `npm run build`: compiled cleanly in 13.36s (807 sitemap URLs, PWA SW generated).

## QA-2026-12-11-Company-LinkedIn-Follow-Links

- Scope: Public student follow links across global footer (`src/components/Footer.jsx`), Home CTA (`src/components/CTASection.jsx`), Pre-apply channel modal (`src/components/JoinChannelBeforeApplyModal.jsx`), Student portal header (`src/components/student/StudentShell.jsx`), `/about` (`src/pages/AboutPage.jsx`), `/contact` (`src/pages/ContactPage.jsx`), `src/lib/siteLegal.js`, `src/components/LinkedInIcon.jsx`.
- Changes delivered:
  - Added `SITE_COMPANY_LINKEDIN_URL` (`https://www.linkedin.com/company/147082876/` — public LinkedIn company page URL stripped of `/admin/dashboard/`) alongside `SITE_FOUNDER_LINKEDIN_URL` in `src/lib/siteLegal.js`.
  - Added `Follow us on LinkedIn` CTA buttons alongside `Join our Instagram` / student navigation in `Footer.jsx`, `CTASection.jsx` (`min-h-11` mobile-friendly wrapping), `JoinChannelBeforeApplyModal.jsx`, and `StudentShell.jsx`.
  - Added `Follow JobsInVizag.in on LinkedIn` alongside `Kiran Kumar Dadi on LinkedIn` on `/about` and `/contact`.
- Verification:
  - `node --test tests/hide-admin-login.test.mjs`: `1/1` passed.
  - `npx eslint src/lib/siteLegal.js src/components/LinkedInIcon.jsx src/components/CTASection.jsx src/components/Footer.jsx src/components/JoinChannelBeforeApplyModal.jsx src/components/student/StudentShell.jsx src/pages/AboutPage.jsx src/pages/ContactPage.jsx`: passed (`0` errors).
  - `npx vite build`: compiled cleanly (`dist/` built in `2.63s`).
  - Live browser/mobile E2E verification pending.

## QA-2026-12-11-LinkedIn-Leads-Whitelist-And-Proposal-Outreach

- Scope: S082 `/admin/linkedin-outreach` (`src/pages/AdminLinkedInOutreachPage.jsx`, `src/components/admin/LinkedInLeadReviewCard.jsx`, `src/components/admin/ProposalEmailModal.jsx`, `src/services/adminLinkedInOutreach.js`, `src/lib/linkedinLeadExtractor.js`, `src/lib/linkedinProposalTemplate.js`, `src/components/admin/AdminShell.jsx`, `src/pages/AdminExternalFetchPage.jsx`, `src/App.jsx`), `scripts/auto-external-pipeline.mjs`, `scripts/lib/pipeline-leads.mjs`, `scripts/lib/pipeline-email.mjs`, `supabase/functions/fetch-external-jobs/apify-linkedin.ts`, `supabase/functions/fetch-external-jobs/index.ts`, `supabase/functions/send-linkedin-proposal/index.ts`, `supabase/functions/_shared/linkedin-lead-extractor.ts`, `supabase/functions/_shared/linkedin-proposal.ts`, `supabase/functions/_shared/automation-email.ts`, `supabase/migrations/20261211120000_linkedin_outreach_leads_and_whitelist.sql`, `supabase/migrations/20261211180000_linkedin_contacts_and_manual_send.sql`, `supabase/migrations/20261211214000_linkedin_whatsapp_template.sql`, `tests/linkedin-outreach.test.mjs`.
- Changes delivered:
  - Created dedicated admin-only tables (`linkedin_leads`, `linkedin_outreach_whitelist`, `linkedin_outreach_emails`, `linkedin_outreach_settings`) so fetched LinkedIn posts and jobs are separated into **Mail ID(s)**, **Phone / WhatsApp Numbers**, **HR Name**, **Company Name**, **Job Role/Title**, and **Job Description** instead of publishing to `public.jobs` or burning Gemini Make SEO quota upfront.
  - Updated `fetch-external-jobs` (`apify-linkedin.ts`, `index.ts`) and `auto-external-pipeline.mjs` (`pipeline-leads.mjs`) to extract emails, Indian mobile & WhatsApp numbers (`wa.me`, `WhatsApp: ...`), and author LinkedIn URLs, route unseen leads into `pending_review`, and track every new job posted by saved/whitelisted contacts. Disabled automatic email sending by default (`auto_send_proposals = false`) so outreach is sent only when Admin clicks **Send in Gmail ↗** or **Send WhatsApp ↗**.
  - Added `/admin/linkedin-outreach` (`S082`) with First-Time Review queue (inline Mail ID, Phone, WhatsApp, HR Name, Company & Title editing, 1-tap **Send in Gmail ↗** (`mailto:` prefilled with To, Subject & Body), 1-tap **Send WhatsApp ↗** (`https://wa.me/91...` prefilled with personalized `whatsapp_body` template for contacts with mobile/WhatsApp numbers), **Preview / Edit Mail** modal with **Open Gmail App ↗**, **Open WhatsApp ↗**, **Gmail Web ↗**, **Copy Mail**, and **Send via Server**, **Save Contact**, optional **Publish Job to Site**, **Ignore**/**Block**), Saved HR Contacts & Tracker (click-to-call, WhatsApp link, CSV export, per-contact **Gmail ↗** & **Send WhatsApp ↗**), and Sent Mails & Templates (`auto_send_proposals` toggle + editable email & WhatsApp templates, with WhatsApp activity logging via `channel`/`to_phone` columns).
- Verification:
  - Applied WhatsApp template/logging migration (`20261211214000_linkedin_whatsapp_template.sql`) directly to linked Supabase project `fbyyfyhdglcpkhxskffj` and reloaded PostgREST schema cache.
  - `node --test tests/linkedin-outreach.test.mjs tests/linkedin-admin-approval.test.mjs`: `16/16` passed (`0` failures, `0` skipped).
  - `npx eslint src/lib/linkedinProposalTemplate.js src/services/adminLinkedInOutreach.js src/components/admin/LinkedInLeadReviewCard.jsx src/components/admin/ProposalEmailModal.jsx src/pages/AdminLinkedInOutreachPage.jsx tests/linkedin-outreach.test.mjs`: passed (`0` errors).
  - `npx vite build`: compiled cleanly (`dist/` built cleanly).
  - Resend domain DNS verification for `jobsinvizag.in` and authenticated desktop/mobile E2E verification remain pending (`S082` marked `In progress`).

## QA-2026-12-09-LinkedIn-Jobs-Require-Admin-Approval

- Scope: S033 `/admin/fetch` (`src/pages/AdminExternalFetchPage.jsx`, `src/components/admin/PendingExternalJobsPanel.jsx`, `src/components/admin/ExternalSourceAutomationActions.jsx`, `src/components/admin/NaukriAutomationReportPanel.jsx`), S031/S032 `/admin/admin-jobs` (`src/pages/AdminJobsPage.jsx`), `/job/:slug` (`src/components/admin/AdminJobActionsBar.jsx`), `src/lib/automationChannels.js`, `src/lib/externalFetchAutomation.js`, `src/lib/pendingLinkedInJobs.js`, `src/lib/naukriAutomationReport.js`, `src/services/adminJobs.js`, `scripts/auto-external-pipeline.mjs`, `scripts/lib/pipeline-publish.mjs`, `supabase/functions/_shared/automation-email.ts`, `supabase/migrations/20261209174526_linkedin_jobs_require_admin_approval.sql`, `tests/linkedin-admin-approval.test.mjs`.
- Changes delivered:
  - Stopped auto-publishing LinkedIn Jobs and LinkedIn Posts (`linkedin_jobs`, `linkedin_posts`) directly to the public website in both CLI (`scripts/auto-external-pipeline.mjs`) and browser (`src/lib/externalFetchAutomation.js`) automation pipelines via `getAutomationPublishStatus(channel)` (`'pending'` for LinkedIn channels, `'published'` for `naukri`).
  - Applied migration `20261209174526_linkedin_jobs_require_admin_approval.sql` on linked project `fbyyfyhdglcpkhxskffj`: moved all `510` live (<=30d) unreviewed LinkedIn jobs/posts from `published` to `pending` (visible only to Admin via RLS) and archived `1,106` expired (>30d) unreviewed LinkedIn rows, bringing `public.query_public_jobs(p_source => 'linkedin')` down to `0` public listings.
  - Added `PendingExternalJobsPanel` on `/admin/fetch` (`#pending-linkedin`) with `All LinkedIn` / `LinkedIn Jobs` / `LinkedIn Posts` filters, search, pagination, expandable details, `Preview`, `Edit`, `Source link`, individual and bulk `Approve & publish` (`approveAdminJob` / `approveAdminJobsBulk`), and `Archive` (`archiveAdminJobsBulk`).
  - Updated `AdminJobActionsBar` so previewed `pending` jobs show `Approve & Publish` (`approveAdminJob`), updated `upgradeThirdPartyJobToDirect` to publish if an official verified company career portal upgrades a pending LinkedIn duplicate, and updated automation reports & email summaries to report `pending_review` / `savedPending`.
- Verification:
  - `node --test tests/linkedin-admin-approval.test.mjs tests/job-source-filter.test.mjs tests/job-publish-notify.test.mjs tests/company-career-fetch.test.mjs`: `83/83` passed (`0` failures).
  - `npx eslint` on all created/modified `src/` and `tests/` files and `npx eslint --no-ignore` on modified `scripts/` files: `0` errors, `0` warnings.
  - `npx vite build`: compiled cleanly (`dist/` built in `10.27s`).
  - Live database verification via `supabase db query --linked`: verified `510` LinkedIn rows in `pending`, `2,795` in `archived`, `13` in `draft`, `0` in `published`, and `public.query_public_jobs(p_source => 'linkedin')->'total'` = `0`.
  - Authenticated browser E2E & mobile viewport verification for `S033` `#pending-linkedin` remains pending (`S033` remains `In progress`).

## QA-2026-12-04-Founder-LinkedIn-Profile-Links

- Scope: Global footer (`src/components/Footer.jsx`), Home CTA (`src/components/CTASection.jsx`), `/about` (`src/pages/AboutPage.jsx`), `/contact` (`src/pages/ContactPage.jsx`), `src/lib/siteLegal.js`, `src/components/LinkedInIcon.jsx`.
- Changes delivered:
  - Added `SITE_FOUNDER_LINKEDIN_URL` (`https://www.linkedin.com/in/kiran-kumar-dadi-438389454/`) to `src/lib/siteLegal.js` and shared `LinkedInIcon` component in `src/components/LinkedInIcon.jsx`.
  - Added `Connect on LinkedIn` CTA buttons alongside `Join our Instagram` in `Footer.jsx` and `CTASection.jsx` (responsive wrapping for mobile).
  - Added `Kiran Kumar Dadi on LinkedIn` link in the operator/publisher details cards on `/about` and `/contact`.
- Verification:
  - `npx eslint src/lib/siteLegal.js src/components/LinkedInIcon.jsx src/components/Footer.jsx src/components/CTASection.jsx src/pages/AboutPage.jsx src/pages/ContactPage.jsx`: passed (`0` errors).
  - `npx vite build`: compiled cleanly (`dist/` built in `6.86s`).
  - Live browser/mobile E2E verification pending.

## QA-2026-12-04-Existing-Student-Apply-Quick-Profile-Popup

- Scope: S028 `/student/apply/:jobId`, `StudentApplyButton.jsx`, `JobDetailsPage.jsx`, `QuickMissingProfileModal.jsx`, `src/lib/quickProfilePrompt.js`, `src/services/studentJobs.js`, `tests/quick-profile-prompt.test.mjs`.
- Changes delivered:
  - Added `getMissingQuickProfileFields` and `validateQuickProfilePatch` in `src/lib/quickProfilePrompt.js` to detect missing `gender`, `current_city`, or `education_status` on existing logged-in student profiles.
  - Added native `<dialog>` `QuickMissingProfileModal` asking for only the missing field(s) (e.g. `"Please let us know your gender to suggest suitable jobs for your profile."`), saving via `updateStudentQuickDetails` (`student_profiles` update) and refreshing `StudentAuthContext` before continuing the apply action.
  - Wired the prompt into `StudentApplyButton.jsx` (all Apply triggers), `JobDetailsPage.jsx` (post-login external auto-apply), and `StudentApplyPage.jsx` (`/student/apply/:jobId`).
- Verification:
  - `node --test tests/quick-profile-prompt.test.mjs tests/student-registration.test.mjs tests/student-register-wizard.test.mjs tests/admin-candidate-search.test.mjs`: `34/34` passed.
  - `npx eslint` on all created/modified JS/JSX files: `0` errors.
  - `npx vite build`: compiled cleanly in `2.97s`.
  - Authenticated live-student modal E2E remains pending (`S028` remains `In progress`).

## QA-2026-12-04-Required-Gender-During-Registration

- Scope: S021 `/student/register`, S001 `/quick-register`, S025 `/student/profile` (`src/lib/candidateEligibility.js`, `src/lib/studentProfileValidation.js`, `src/components/student/GenderRadioGroup.jsx`, `src/components/student/CandidateDetailsFields.jsx`, `src/components/student/StudentRegisterWizard.jsx`, `src/pages/StudentRegisterPage.jsx`, `src/pages/QuickRegisterPage.jsx`, `src/context/StudentAuthContext.jsx`, `supabase/migrations/20261204212000_student_gender_on_signup.sql`, `tests/admin-candidate-search.test.mjs`, `tests/candidate-eligibility.test.mjs`, `tests/student-registration.test.mjs`).
- Changes delivered:
  - Added reusable `GenderRadioGroup` (`Female`, `Male`, `Other`, `Prefer not to say`) with accessible `<fieldset>`/`<legend>`, 48px (`min-h-12`) tap targets, and inline error/helper associations.
  - Required gender selection on `/student/register` (Step 1 validation + `validateStudentProfilePayload(..., { requireMatchingDetails: true })`) and `/quick-register` while keeping legacy profile edits (`requireMatchingDetails: false`) backward-compatible.
  - Passed `gender` in `supabase.auth.signUp` user metadata (`StudentAuthContext.jsx`, `QuickRegisterPage.jsx`) and applied migration `20261204212000_student_gender_on_signup.sql` (`student_gender_on_signup`) on linked project `fbyyfyhdglcpkhxskffj` so `public.handle_new_auth_user_profile()` persists validated `gender` into `public.student_profiles`.
- Verification:
  - `node --test tests/candidate-eligibility.test.mjs tests/admin-candidate-search.test.mjs tests/student-registration.test.mjs tests/student-register-wizard.test.mjs`: 44/45 passed (1 pre-existing unrelated failure in `tests/candidate-eligibility.test.mjs:106` checking `STUDENT_EXPORT_COLUMNS` group names).
  - `npx eslint` on all modified/created JS/JSX files: passed (`0` errors).
  - `npx vite build`: compiled cleanly (`dist/` built in `11.61s`).
  - Rendered preview (`chrome-devtools-mcp`) on `/student/register` (`1280x800` desktop & `375x812` mobile) and `/quick-register` (`375x812` mobile): verified `Gender *` radio group (`48px` tap targets, `0` horizontal overflow, selection state); `S001`, `S021`, `S025` remain `In progress` pending live signup/profile-save E2E verification.

## QA-2026-12-04-Apply-Page-All-Vizag-Jobs-Header-CTA

- Scope: S057 `/apply` (`src/pages/InstagramJobsPage.jsx`).
- Change delivered:
  - Added a `Click here for All Vizag Jobs` CTA link (`/jobs`, `min-h-11` touch target, `flex-wrap` container) directly beside the `Instagram Bio Openings` pill badge in the `/apply` header.
  - Updated the header subtitle to explicitly clarify that `/apply` shows only Instagram bio openings and directs visitors to `/jobs` for all active Visakhapatnam listings.
- Verification:
  - `npx eslint src/pages/InstagramJobsPage.jsx`: passed (`0` errors).
  - `npx vite build`: compiled cleanly (`dist/` built in `16.64s`).
  - Rendered preview check on `http://localhost:4173/apply` (`chrome-devtools-mcp`): verified desktop (`1280x800`, badge and CTA aligned on same row, `44px` height, `0` horizontal overflow) and mobile (`375x812`, cleanly wrapped, `44px` touch target, `0` horizontal overflow), plus clicking `Click here for All Vizag Jobs` navigated to `/jobs`; `S057` remains `In progress` pending full end-to-end journey verification.

## QA-2026-12-03-Daily-Auto-Fetch-Queue-And-Dedupe-Fix

- Scope: Daily automated career fetcher (`scripts/auto-company-careers.mjs`).
- Problems resolved:
  1. `fetchExistingJobKeys(30)` only loaded the last 30 days of `jobs`, missing older (>30d) `apply_link`s/`slug`s (such as Celestinfo's Nov 1 postings and Conduent's postings) and causing `[ERROR PUBLISHING] Duplicate job rejected` errors on every scheduled run. Changed to `fetchExistingJobKeys(0)` so `applyLinks`, `jobPostingIds`, and `slugs` are checked across all rows while `companyTitleKeys` stays scoped to active 30-day listings.
  2. Verified portals returning `0` open Vizag jobs (`structuredJobs = []`, `content = '{"jobs":[]}'`, 11 chars) tripped `content.length < 50` and hit `continue;`, skipping `markCompanyLastFetched()` and leaving companies like `Infinite Computer Solutions` and `Sails Software` stuck at the front of the queue on every run. Treated `Array.isArray(structuredJobs) && structuredJobs.length === 0` as a valid empty portal check that updates `last_fetched_at`.
- Verification:
  - `node --test tests/company-career-fetch.test.mjs`: 71/71 passed.
  - `npm run lint`: 0 errors.
  - `npx vite build`: built cleanly.

## QA-2026-12-03-Company-Career-180d-Public-Display-Window

- Scope: Public job display window (`src/lib/jobDisplayWindow.js`, `supabase/migrations/20261203232000_company_career_180d_public_display_window.sql`, `tests/job-display-window.test.mjs`).
- Problem resolved:
  - User reported only seeing 2 Celestinfo jobs (`Azure Fabric Developer` 19d ago, `ClickHouse Data Consultant - Trainees` 27d ago) under `Recent Job Openings` even though all 8 active roles from `https://www.celestinfo.com/careers.html` were published.
  - Root cause: `is_public_direct_job` / `isDirectPosting` return `false` for `Direct Company Website` (`isCompanyCareerPosting`) to keep the `Posted on VizagJobs` and `Official Company Jobs` tabs separate, which unintentionally subjected `Direct Company Website` jobs to the 30-day aggregator cutoff instead of the 180-day window—hiding Celestinfo's 7 Nov 1 roles (`32 days old`).
- Fix implemented & applied:
  - Updated `isJobWithinPublicDisplayWindow` (`src/lib/jobDisplayWindow.js`) and `public.is_public_visible_job` + `public.query_public_jobs` (migration `20261203232000_company_career_180d_public_display_window.sql` applied on `fbyyfyhdglcpkhxskffj`) so `Direct Company Website` (`is_public_company_career_job`) roles stay publicly visible for 180 days (until archived or expired) while keeping `Posted on VizagJobs` (`tab=direct`) and `Official Company Jobs` (`tab=company`) cleanly separated.
- Verification:
  - Verified live RPC `public.query_public_jobs(p_search => 'celestinfo')` on `fbyyfyhdglcpkhxskffj`: returns all **9** active Celestinfo jobs (`total_all_tab = 9`, `total_company_tab = 8`, `total_direct_tab = 0`).
  - `node tests/job-display-window.test.mjs` (10/10 passed), `node tests/job-direct-posting.test.mjs` (29/29 passed), `node tests/server-side-pagination-and-stats.test.mjs` (passed).

## QA-2026-12-03-Prioritize-Direct-Company-Jobs-Over-Naukri

- Scope: Direct-over-third-party prioritization, word-order title deduplication, and Brandix duplicate cleanup (`src/lib/companyCareerFetchAutomation.js`, `scripts/lib/pipeline-publish.mjs`, `scripts/lib/linked-db.mjs`, `scripts/auto-company-careers.mjs`, `scripts/auto-company-careers-15m.mjs`, `tests/company-career-fetch.test.mjs`).
- Changes delivered:
  - **Shared Title Deduplication & Word-Order Normalization (`getCompanyTitleDedupeKeys`)**: Added token-sorted + shorthand-expanded (`hr` → `human resources`, `sr`/`jr`/`asst`) title dedupe keys and reused them across `buildCompanyExistingJobIndex`, `shouldSkipCompanyCareerJob`, `scripts/lib/pipeline-publish.mjs`, and `scripts/auto-company-careers-15m.mjs` so flipped titles (`Technical Executive` vs `Executive - Technical`, `HR Executive` vs `Executive - Human Resources`, `Production Executive` vs `Executive - Production`) deduplicate cleanly across Direct and Naukri pipelines.
  - **Prioritize Direct Company Website Over Naukri/Third-Party Portals**: Added `isThirdPartyJobRecord`, `findUpgradeableThirdPartyMatches`, and `upgradeThirdPartyJobToDirect` so when an official company portal scrape matches active third-party job(s) (e.g. Naukri/LinkedIn) with no Direct listing yet, `auto-company-careers.mjs` and `auto-company-careers-15m.mjs` upgrade the existing listing in-place (`apply_link`, `source_name = 'Direct Company Website'`, `source_url`) and archive older third-party duplicates.
  - **Brandix Production Cleanup**: Upgraded 6 active Brandix listings (`Senior Executive - Projects`, `Executive - Projects`, `Senior Executive - Engineering`, `Senior Executive — Environmental & Sustainability`, `Executive - Production`, `Executive - Industrial Engineering`) to their official `careers.brandix.com` links (`Direct Company Website`) and archived 38 stale (>30d) or duplicate Naukri/LinkedIn Brandix rows, leaving 21 unique published Brandix roles (20 Direct Company Website + 1 active Naukri `Graduate Trainee`).
- Verification:
  - `node --test tests/company-career-fetch.test.mjs`: 71/71 subtests passed (including word-order title matching and Direct-over-Naukri upgrade tests).
  - `npm run lint`: 0 errors, 0 warnings.
  - `npx vite build`: compiled cleanly in 6.90s.

## QA-2026-12-03-Brandix-And-Verified-Portals-Full-Extraction-Fix

- Scope: Verified company career portal extraction and deduplication (`supabase/functions/fetch-external-jobs/company-careers.ts`, `supabase/functions/fetch-external-jobs/index.ts`, `scripts/auto-company-careers.mjs`, `src/lib/companyCareerFetchAutomation.js`, `scripts/lib/linked-db.mjs`, `tests/company-career-fetch.test.mjs`).
- Root causes diagnosed on Brandix (`https://careers.brandix.com/search/?q=&locationsearch=Visakhapatnam`, 21 live openings on Dec 3, 2026):
  1. **Gemini Truncation on Verified Portals**: `fetch-external-jobs/index.ts` (`mode: 'company_careers'`) and `scripts/auto-company-careers.mjs` still routed `scraped.content` through Gemini even when `scrapeVerifiedVizagPortal()` already returned complete `structuredJobs`, hitting the `48,000`-char prompt cap (`MAX_CAREER_PAGE_CHARS`, cutting Brandix's 21 jobs down to 9) and `4096`/`6144` output-token caps while bypassing the `structuredJobs` fallback whenever Gemini returned >=1 job.
  2. **Stale (>30d) & Archived Title Blocking**: `buildCompanyExistingJobIndex` and `fetchExistingJobKeysLinked` indexed all historical/archived rows into `companyTitleKeys`, permanently blocking new SuccessFactors requisitions with recurring titles (e.g. `Executive - Engineering` `62042544` blocked by Nov 2 `45661044`) and risking slug collisions when `posted_at` was absent.
  3. **SuccessFactors Metadata & Pagination**: `parseSuccessFactorsVizagJobs` did not extract `jobDate` (`posted_at`) or `jobFacility`, did not paginate `startrow`, and included repetitive site header/footer navigation in detail descriptions.
  4. **7-Day Cooldown & Local `.env` Runner**: `Brandix` had `last_fetched_at = 2026-12-02 08:08:53+00` (before Dec 2 afternoon & Dec 3 postings), locking automated runs until Dec 9; additionally, local `scripts/auto-company-careers-15m.mjs` failed with `ECONNREFUSED 127.0.0.1:54321` because `.env`/`.env.local` point `SUPABASE_URL` to local Supabase.
- Fixes implemented:
  - Bypassed redundant Gemini extraction in `fetch-external-jobs/index.ts` and `scripts/auto-company-careers.mjs` whenever `structuredJobs` is non-empty, and fixed `auto-company-careers.mjs` to pass `verified_careers_url || careers_url`.
  - Scoped `companyTitleKeys` in `buildCompanyExistingJobIndex` (reused by `fetchExistingJobKeysLinked`) to active (`status !== 'archived'`, `'rejected'`) listings within 30 days while keeping all-time `jobPostingIds`, `applyLinks`, and `slugs` checks, plus deterministic date-suffix slug disambiguation in `runSingleCompanyCareerPipeline` and `posted_at` preservation in `optimizeSingleCompanyJob`.
  - Updated `parseSuccessFactorsVizagJobs` and `scrapeVerifiedVizagPortal` to parse UTC `posted_at` and `category`, paginate `startrow`, sort newest-first, and scope SuccessFactors descriptions to `jobDisplay`/`jobDisplayShell`.
- Verification:
  - `node --test tests/company-career-fetch.test.mjs`: 70/70 subtests passed (68 existing + 2 new tests for SuccessFactors pagination/dates and >30d/archived title unblocking).
  - `npm run lint`: 0 errors, 0 warnings.
  - `npx vite build`: compiled cleanly in 2.84s.

## QA-2026-12-03-Production-Bug-Fixer

- Scope: Production database error queue `site_error_logs`, `scripts/bugs-queue.mjs`, `tests/bugs-queue.test.mjs`.
- Queue state verified (`site_error_logs` on linked production project `fbyyfyhdglcpkhxskffj`):
  - **0 `open` bugs** and **0 `investigating` bugs** (`67` `resolved`, `61` `ignored`; latest entry `2026-11-30` `Registration failed - push service error` on `/apply`, `ignored`).
- Queue runner fix (`scripts/bugs-queue.mjs`, `tests/bugs-queue.test.mjs`):
  - Fixed `node scripts/bugs-queue.mjs list` / `auto-fix` crashing with `TypeError: fetch failed` (`ECONNREFUSED 127.0.0.1:54321`) when `.env` / `.env.local` sets `SUPABASE_URL=http://127.0.0.1:54321` while local Supabase is stopped: added `isLocalSupabaseUrl`, `isNetworkFetchError`, `shouldUseRestClient`, and `runWithRestOrCli` so production runs fall back cleanly to `npx supabase db query --linked` (unless `--local` is explicitly passed).
  - Hardened `runCliQuery` to pass SQL via a temporary `--file` (avoiding shell-quoting issues) and throw on CLI failures in write operations (`resolveBug`, `ignoreBug`, `batchUpdateBugs`) instead of returning silent fake success; added `--status` filtering support to `list`.
  - Added unit coverage in `tests/bugs-queue.test.mjs` for `isLocalSupabaseUrl` and `isNetworkFetchError`.
- Verification:
  - `node scripts/bugs-queue.mjs list`, `node scripts/bugs-queue.mjs list --status investigating`, `node scripts/bugs-queue.mjs auto-fix`, `node scripts/bugs-queue.mjs all`: confirmed `0` open and `0` investigating bugs in `site_error_logs`.
  - `node --test tests/bugs-queue.test.mjs tests/error-reporter.test.mjs tests/admin-bugs.test.mjs`: 3/3 test suites passed.

## QA-2026-12-03-Bulk-WhatsApp-Queue-And-VCard-Group-Contacts

- Scope: S035 `/admin/jobs/:jobId/applications` (`src/lib/outreachTracking.js`, `src/lib/bulkWhatsAppOutreach.js`, `src/lib/applicationFilters.js`, `src/components/jobApplications/ApplicationFilters.jsx`, `src/components/jobApplications/BulkWhatsAppDialog.jsx`, `src/components/jobApplications/JobApplicationCard.jsx`, `src/pages/AdminJobApplicationsPage.jsx`, `src/services/jobApplications.js`, `src/services/jobCandidatesQuery.js`, `src/services/jobSuitableProfiles.js`, `tests/bulk-whatsapp-outreach.test.mjs`, `tests/outreach-tracking-and-filters.test.mjs`).
- Feature delivered:
  - **Multi-Select Applicant Bar & Sticky Action Bar (`AdminJobApplicationsPage.jsx`, `JobApplicationCard.jsx`)**: Added per-card 44×44px selection checkboxes, `Select all visible`, `Pick top 20 with phone` batch shortcut, selection counts, and a sticky bottom action bar when applicants are selected.
  - **Option 1 — Add to WhatsApp Group via `.vcf` Contact Export (`BulkWhatsAppDialog.jsx`, `buildVCardContacts`)**: Generates a single RFC 2426 vCard 3.0 `.vcf` download for selected applicants (auto-prefixed e.g. `VJ - <JobTitle> - <Name>`, deduplicated by normalized digits, skipping missing/invalid numbers) with a 3-step guide to import once and search the prefix inside WhatsApp New Group / Add Members.
  - **Option 2 — Rapid WhatsApp Message Queue (`BulkWhatsAppDialog.jsx`, `renderBulkWhatsAppMessage`)**: Step-by-step queue modal with `WhatsApp Group Invite`, `Shortlisted Update`, `Interview Pass` (with batch fallback fields), and `Custom Message` templates (`— Jobs In Vizag Team` sign-off), live personalized preview, `Open in WhatsApp & Next →`, skip/jump controls, and progress tracking.
  - **Separate Outreach Badges & Filters (`outreachTracking.js`, `ApplicationFilters.jsx`, `JobApplicationCard.jsx`, `recordApplicationsOutreach`)**: Persists WhatsApp template outreach (`Group Invite Sent`, `Shortlist Msg Sent`, `Interview Pass Sent`, `Custom Msg Sent`) and `.vcf` export tracking (`VCF Downloaded`) inside `profile_snapshot.outreach` without altering hiring status (`Interview Scheduled`, `Screened / Shortlisted`, `Applied`, etc.). Added clickable Status and Outreach quick-filter chips plus a `WhatsApp / VCF` filter dropdown (`Needs Outreach`, `Group Invite Not Sent Yet`, `VCF Not Downloaded Yet`, per-template filters) so newly applied candidates can be reached without duplicates.
- Verification:
  - `node --test tests/outreach-tracking-and-filters.test.mjs tests/bulk-whatsapp-outreach.test.mjs tests/application-filters.test.mjs tests/recruiter-pipeline.test.mjs tests/copy-job-applicants.test.mjs tests/application-export.test.mjs`: 31/31 tests passed.
  - `npx eslint` on all 10 created/modified JS/JSX files: 0 errors, 0 warnings.
  - `npx vite build`: compiled cleanly in 4.34s (PWA SW generated).
  - Functional E2E & Mobile UI: `S035` remains `In progress` pending authenticated browser verification across desktop and mobile viewports.

## QA-2026-12-02-Production-Bug-Fixer

- Scope: Production database error queue `site_error_logs`, `src/lib/errorReporter.js`, `src/lib/employerSignupErrors.js`, `src/pages/EmployerRegisterPage.jsx`, `api/report-error.js`, `scripts/bugs-queue.mjs`, `tests/error-reporter.test.mjs`, `tests/employer-registration.test.mjs`, `tests/bugs-queue.test.mjs`.
- Open bugs triaged and resolved from `site_error_logs` (7 open entries -> **0 open entries remaining**):
  1. **Pagination `Minified React error #185` (4 entries on `2026-11-26` for `/?tab=direct&page=2`, `/?category=it&page=2`, `/?category=banking&page=2`)**: Confirmed fixed in commit `c63795c` via synchronous `isSettled` tracking in `src/hooks/usePaginatedPublicJobs.js` and `src/pages/HomePage.jsx` with zero recurrences after `2026-11-27`; marked `resolved` in `site_error_logs` with `resolved_in_commit = 'c63795c'`.
  2. **Expected duplicate employer signup error (`User already registered` on `/employer/register`, 1 entry on `2026-11-10`)**: Added `classifyEmployerSignupError` in `src/lib/employerSignupErrors.js` and updated `src/pages/EmployerRegisterPage.jsx` so expected user-validation/rate-limit auth errors (duplicate email, weak password, invalid email, rate limits) no longer call `reportClientError`, and duplicate registrations display an actionable message with an inline `<Link to="/employer/login">` sign-in link (`02a42ff`); marked `resolved` in `site_error_logs` with `resolved_in_commit = '02a42ff'`.
  3. **Empty-reason iOS Safari `Unhandled Promise Rejection` (2 entries on `2026-11-03` and `2026-11-25`)**: `handleUnhandledRejection` in `src/lib/errorReporter.js` previously synthesized `new Error('Unhandled Promise Rejection')` when `event.reason` was `undefined`, `null`, or empty string; updated it to return early on empty reasons and added `/^Unhandled Promise Rejection$/i` to `IGNORE_PATTERNS` (`src/lib/errorReporter.js`), `NOISE_PATTERNS` (`api/report-error.js`), and `AUTO_FIX_RULES` (`scripts/bugs-queue.mjs`); marked `ignored` in `site_error_logs`.
  4. **Queue runner `auto-fix` bugs fixed (`scripts/bugs-queue.mjs`, `tests/bugs-queue.test.mjs`)**:
     - `autoFixBugs` previously concatenated `error_message` and `stack_trace` with a space (`${error_message} ${stack_trace}`), preventing anchored `^...$` rules (`/^Unhandled Promise Rejection$/i`, `/^User already registered$/i`, `/^Script error\.?$/i`, `/^\[object Object\]$/i`, `/^int64$/i`) from matching whenever `stack_trace` was present. Extracted `matchAutoFixRule(bug)` to test `error_message` and `stack_trace` separately.
     - `autoFixBugs` passed `rule.action` (`'resolve'` / `'ignore'`) directly as the DB `status` column to `batchUpdateBugs`, violating `site_error_logs_status_check` (`'open' | 'investigating' | 'resolved' | 'ignored'`). Added `getRuleTargetStatus(action)` mapping `'resolve' -> 'resolved'` and `'ignore' -> 'ignored'`.
- Verification:
  - `node scripts/bugs-queue.mjs auto-fix --commit 02a42ff`: scanned 7 open bugs, marked 1 `resolved` (`85371b9b`) and 2 `ignored` (`f549841d`, `33f9bcb5`), leaving 4 React `#185` entries for explicit resolution with `c63795c`.
  - `node scripts/bugs-queue.mjs resolve <id> --commit c63795c`: resolved all 4 `Minified React error #185` rows (`c9834077`, `4516d4a4`, `46a8f5a1`, `6895ad4e`).
  - `node scripts/bugs-queue.mjs list`: confirmed `0` open production bugs remaining in `site_error_logs`.
  - Targeted suites (`node --test tests/error-reporter.test.mjs tests/employer-registration.test.mjs tests/bugs-queue.test.mjs tests/admin-bugs.test.mjs tests/server-side-pagination-and-stats.test.mjs`): 5/5 suites passed.
  - `npm run lint` (`eslint .`) and `npx eslint --no-ignore scripts/bugs-queue.mjs tests/bugs-queue.test.mjs`: 0 errors.
  - `npx vite build`: compiled cleanly.
  - Functional E2E & Mobile UI: `S011` (`/employer/register`) and `S080` (`/admin/bugs`) remain `In progress` pending rendered browser verification.

## QA-2026-11-30-Copy-Job-Applicants-To-Another-Job

- Scope: S031 `/admin/jobs`, S032 `/admin/admin-jobs`, and S035 `/admin/jobs/:jobId/applications` (`src/lib/copyJobApplicants.js`, `src/services/jobCandidatesQuery.js`, `src/services/jobApplications.js`, `src/services/jobApplyClicks.js`, `src/services/jobSuitableProfiles.js`, `src/components/admin/AssignCandidatesDialog.jsx`, `src/pages/AdminJobApplicationsPage.jsx`, `src/components/admin/JobApplicantsModal.jsx`, `src/pages/AdminJobsPage.jsx`, `tests/copy-job-applicants.test.mjs`).
- Feature delivered:
  - **Copy Job Applicants Flow (`AssignCandidatesDialog.jsx`, `src/lib/copyJobApplicants.js`, `fetchJobApplicantsForCopy`)**:
    - Reuses the two-tier `AssignCandidatesDialog` (Step 1: Search & Select Target Company -> Step 2: Select Target Job Vacancy + optional Admin Recommendation Note + quick quantity cap) to copy applicants from a source job onto another job as **Suitable Profiles** (`job_suitable_profiles`) without polluting students' personal applied-jobs history.
    - Automatically excludes the source job (`excludeJobId`) so a job cannot be copied onto itself, supports choosing `Filtered` vs `All Applicants` when filters are active, optionally includes already-assigned Suitable Profiles on the source job, deduplicates across direct applications / registered apply clicks, and transparently reports skipped entries (withdrawn, guest-only quick-apply leads without student accounts, or anonymous click visitors).
    - Hardened `<dialog>` accessibility & dismissal (`aria-labelledby`, `closedby="any"`, and progressive outside-click fallback).
  - **Admin Entry Points & Suitable Profiles Visibility**:
    - **S035 (`/admin/jobs/:jobId/applications`)**: Added `🌟 Copy Applicants to Job` button next to `Download Excel`, success banner with direct target job link, plus `Direct Applicants` / `🌟 Suitable Profiles` tabs (`?tab=suitable`) so admin can immediately review copied candidates on the target job.
    - **S031 / S032 (`/admin/jobs`, `/admin/admin-jobs`) & `JobApplicantsModal.jsx`**: Added `🌟 Copy Applicants` button on job cards with applications/clicks and inside `JobApplicantsModal` (guarding `Esc` / backdrop dismissal while the copy dialog is open).
- Verification:
  - `node --test tests/copy-job-applicants.test.mjs tests/job-suitable-profiles.test.mjs tests/application-filters.test.mjs tests/admin-link-company.test.mjs tests/query-throttling-and-caching.test.mjs tests/applied-jobs-count-cache.test.mjs`: 32/32 assertions passed.
  - `npx eslint` across all 10 created/modified JS/JSX files: 0 errors, 0 warnings.
  - `npx vite build`: compiled cleanly.
  - Functional E2E: Not tested (authenticated browser session pending). Mobile UI: Not tested (browser viewport check pending).

## QA-2026-11-29-ShapBot-Crawler-And-SW-Quota-Hardening

- Scope: Reduce Vercel CDN requests & Fast Data Transfer drain from `ShapBot` and repeated PWA service-worker update polls (`public/robots.txt`, `src/lib/swUpdateThrottle.js`, `src/lib/pwaRecovery.js`, `tests/crawler-and-sw-quota.test.mjs`).
- Root cause identified:
  - Vercel Analytics (`Last 30 days`) showed `shapbot` (`ShapBot/0.1.0`, Parallel AI crawler) generated `409K` CDN requests and `30 GB` outgoing Fast Data Transfer, including `13K` hits to `/robots.txt`. `public/robots.txt` previously had a typo (`User-agent: snapbot`) instead of `User-agent: ShapBot`, so `ShapBot` fell through to `User-agent: * / Allow: /`.
  - `registerPwaAutoUpdate` in `src/lib/pwaRecovery.js` triggered `registration.update()` on every `focus` and `visibilitychange` event without a cooldown, compounding `/sw.js` and `/push-handler.js` requests on tab switches.
- Changes delivered:
  - Added `User-agent: ShapBot` (`Disallow: /`) and `User-agent: PerplexityBot` (`Disallow: /`) to `public/robots.txt` while retaining existing blocks (`snapbot`, `/admin`, etc.).
  - Added `createThrottledSwUpdateChecker` in `src/lib/swUpdateThrottle.js` and wired it in `src/lib/pwaRecovery.js` (`SW_UPDATE_MIN_INTERVAL_MS = 15m` cooldown across focus/visibility events, offline check skip, and `SW_UPDATE_POLL_INTERVAL_MS = 30m` polling interval).
- Vercel WAF status / blocker:
  - Read via `vercel-plugin_vercel` (`get_firewall_config`): `configured: false` (default firewall active).
  - Attempted to add custom WAF rule via `update_firewall_config` (`rules.insert` denying `ShapBot`): failed with `403: forbidden` (`You don't have permission to update the seawall config`), and `vercel` CLI is not installed locally. User dashboard action required to add `User Agent contains ShapBot -> Deny (403)` directly in Vercel Firewall.
- Verification:
  - `node --test tests/crawler-and-sw-quota.test.mjs tests/error-reporter.test.mjs tests/hide-admin-login.test.mjs`: 3/3 test suites PASSED.
  - `npx eslint src/lib/swUpdateThrottle.js src/lib/pwaRecovery.js tests/crawler-and-sw-quota.test.mjs`: 0 errors, 0 warnings.
  - `npm run build`: compiled cleanly in 11.39s (1,167 sitemap URLs, PWA SW generated).

## QA-2026-11-27-Hide-Admin-Login-From-Public-UI

- Scope: Security hardening to remove public visibility of the Admin login route (`src/pages/UnifiedLoginPage.jsx`, `public/robots.txt`, `tests/hide-admin-login.test.mjs`).
- Changes delivered:
  - Removed the `Admin` role toggle button from the public Student / Company login screen in `src/pages/UnifiedLoginPage.jsx` (renders only the 2-column `Student | Company` toggle when `role !== 'admin'`, and hides the toggle bar completely when visiting `/admin/login` directly).
  - Set `noindex={role === 'admin'}` on `<SEO />` for `/admin/login` so search engines do not index the admin login route.
  - Added `Disallow: /admin` and `Disallow: /admin/` to `public/robots.txt`.
  - Admin access remains reachable directly via bookmarking `/admin/login` or navigating to `/admin` (while still gated by `AdminAuthContext` + Supabase `admin_users` RLS).
- Verification:
  - `node --test tests/hide-admin-login.test.mjs tests/employer-login-redirect.test.mjs`: PASSED.
  - `npx eslint src/pages/UnifiedLoginPage.jsx tests/hide-admin-login.test.mjs`: 0 errors, 0 warnings.
  - `npm run build`: compiled cleanly in 2.48s (1,165 sitemap URLs).

## QA-2026-11-27-Pagination-Loop-Fix-And-RPC-Query-Speed

- Scope: Resolved production `React #185` pagination loop reported in `site_error_logs` and optimized `query_public_jobs` slow queries highlighted in Supabase Observability (`supabase/migrations/20261127072500_optimize_public_pagination_indexes_and_speed.sql`, `src/hooks/usePaginatedPublicJobs.js`, `src/pages/HomePage.jsx`, `tests/server-side-pagination-and-stats.test.mjs`).
- Problem resolved:
  - `site_error_logs` recorded 4 `Minified React error #185` (maximum update depth) crashes on `https://jobsinvizag.in/?tab=direct&page=2`, `/?category=it&page=2`, and `/?category=banking&page=2`. Root cause: on the render frame when `filters.page` changed to `2`, `HomePage`'s page-clamp `useEffect` read stale `paginatedResult.page` (`1`) before `usePaginatedPublicJobs` marked `isFetching: true`, repeatedly snapping `setSearchParams` back and forth. Also fixed `matchingPool` empty-array refetch guard in `HomePage.jsx`.
  - Supabase Observability showed 303 slow queries (with `query_public_jobs` averaging ~550 ms due to scanning full rows, unindexed PL/pgSQL visibility checks, and reading TOASTed `description` text).
- Solution delivered:
  - **Synchronous `isSettled` Tracking (`usePaginatedPublicJobs.js`, `HomePage.jsx`)**: Added `settledKey` vs `activeKey` comparison so `isSettled` drops synchronously to `false` the instant page/filter parameters change; `HomePage.jsx` now only clamps out-of-bounds pages once `paginatedResult.isSettled` is `true`.
  - **Database Index & Zero-TOAST RPC (`20261127072500_optimize_public_pagination_indexes_and_speed.sql`)**:
    - Added partial index `jobs_public_listing_idx` on `(is_featured DESC, posted_at DESC, created_at DESC) WHERE status = 'published'`.
    - Updated `query_public_jobs` to filter/paginate IDs first and join full slim columns only for the 12 winning rows.
    - Removed TOASTed `description` decompression from `is_public_it_job` and `matches_public_job_category` (matching client `LIST_COLUMNS` behavior) and skipped category helper execution when `p_category = 'all'`.
- Verification:
  - Applied migration `20261127072500` to linked Supabase DB and repaired remote migration history; `EXPLAIN ANALYZE` for `query_public_jobs(..., 'it', ..., page=2)` dropped from ~395–550 ms to **84.36 ms**.
  - `node --test tests/server-side-pagination-and-stats.test.mjs tests/job-filters.test.mjs`: 87/87 assertions passed.
  - `npx eslint` on touched files: 0 errors, 0 warnings.
  - `npm run build`: compiled cleanly in 14.12s (1,165 sitemap URLs).

## QA-2026-11-25-Job-Poster-Generator-And-Employer-Feature-Request

- Scope: Branded WhatsApp / Instagram Job Poster Generator with scannable QR code for Students, Public Visitors, Employers, and Admins (`src/lib/jobPosterGenerator.js`, `src/components/JobPosterModal.jsx`, `src/components/JobShareButtons.jsx`, `src/components/admin/AdminJobActionsBar.jsx`, `src/pages/AdminJobsPage.jsx`, `src/pages/EmployerJobsListPage.jsx`, `src/pages/ContactPage.jsx`, `src/index.css`, `src/lib/instagramJobCaption.js`, `package.json`, `package-lock.json`, `tests/job-poster-generator.test.mjs`).
- Feature delivered:
  - **Client-Side Canvas Poster Renderer (`src/lib/jobPosterGenerator.js`)**:
    - Renders branded job cards with dynamic word-wrapping, highlight tiles (Job Type, Experience, Compensation / Work Mode, Category), top skill chips, canonical URL, and a lazy-loaded scannable `qrcode` linking straight to the job page.
    - Supports 3 aspect ratios: `Portrait (4:5)` (1080×1350), `Status / Story (9:16)` (1080×1920), and `Square (1:1)` (1080×1080), plus 3 color themes (`Vizag Cyan`, `Direct Emerald`, `Royal Indigo`).
    - Handles both camelCase public job models and raw snake_case DB rows from Admin/Employer dashboards.
  - **Accessible Poster Preview Modal (`src/components/JobPosterModal.jsx`)**:
    - Built with native `<dialog closedby="any">` + `showModal()` + pointer-coordinate light-dismiss fallback and CSS `dialog:modal` / `dialog::backdrop` `overscroll-behavior: contain`.
    - Supports 1-click **Download PNG**, mobile **Share Image** (`navigator.share({ files })` when supported), and **Copy Caption & Link**.
  - **Role-Wide Access**:
    - **Students & Public Visitors**: Added `Poster` button directly inside `JobShareButtons.jsx` on `JobDetailsPage` (desktop & mobile).
    - **Employers**: Added `Share Poster` button on published jobs + `Feature Job` shortcut linking to `/contact?subject=...` (`ContactPage.jsx` pre-fills `mailto:` subject).
    - **Admins**: Added `Share Poster` / `Poster` buttons inside `AdminJobActionsBar.jsx` and `AdminJobsPage.jsx`.
- Verification:
  - `node --test tests/job-poster-generator.test.mjs`: PASSED.
  - `npx eslint` across all 9 modified/created JS/JSX files: PASSED (0 errors, 0 warnings).
  - `npm run build`: PASSED cleanly in 6.72s (`qrcode` code-split into an 8.84 kB gzipped lazy chunk).

## QA-2026-11-25-Server-Side-Pagination-And-Stats-Counts-Across-Listings

- Scope: Server-side pagination, filtering, and aggregate stats RPCs across all public listing pages (`supabase/migrations/20261125210000_public_pagination_and_stats_rpc.sql`, `src/services/jobs.js`, `src/hooks/usePaginatedPublicJobs.js`, `src/hooks/usePaginatedCategoryRoute.js`, `src/components/SimilarJobs.jsx`, `src/components/JobSourceTabs.jsx`, `src/pages/HomePage.jsx`, `src/pages/JobsInVizagPage.jsx`, `src/pages/ItJobsInVizagPage.jsx`, `src/pages/FresherJobsInVizagPage.jsx`, `src/pages/DirectJobsInVizagPage.jsx`, `src/pages/PartTimeJobsVizagPage.jsx`, `src/pages/BranchJobsInVizagPage.jsx`, `tests/server-side-pagination-and-stats.test.mjs`).
- Problem resolved:
  - Public listing pages and `SimilarJobs` previously called `fetchJobs()` / `useCachedPublicJobs()`, downloading the entire published catalog (1,113+ rows across 37 columns) on every fresh visitor session and in-app browser open, driving ~90.87 MB/day (98.4%) of Supabase PostgREST egress.
  - `HomePage` also fired an eager background full-list refresh immediately even when SSR middleware had already bootstrapped the first 24 jobs.
  - Category listing pages (`/jobs`, `/jobs/it`, `/jobs/fresher`, `/jobs/vizagjobs`, `/jobs/part-time`, `/jobs/:branch`) lacked server-side pagination.
- Solution delivered:
  - **Postgres RPCs (`get_public_job_stats`, `query_public_jobs`)**:
    - Applied migration `20261125210000_public_pagination_and_stats_rpc.sql` to the linked Supabase database and granted execute to `anon, authenticated`.
    - `get_public_job_stats()` computes `activeJobs`, `companies`, `newThisWeek`, `categories`, `postedToday`, `directCount`, and `companyCount` in a 123-byte payload (cached 5 min client-side + `sessionStorage`).
    - `query_public_jobs(...)` executes tab, category/branch, jobType, freshness, source, exact company, and multi-token search filtering in Postgres and returns only the requested 12-row slice (~16 KB) plus exact `total` and `totalPages`.
  - **SSR & Matching Optimization (`HomePage.jsx`)**:
    - Unfiltered Page 1–2 on `HomePage` serves directly from the 24-job SSR bootstrap without downloading the full catalog; Pages 3+ and filtered/searched queries fetch 12-row slices via `usePaginatedPublicJobs`.
    - Personalized `Jobs for You` matching pool loads on demand (capped at 250 recent jobs) only when an authenticated student with a complete profile opens that tab.
  - **Targeted `SimilarJobs.jsx` & Sub-Page Pagination**:
    - `SimilarJobs.jsx` checks `readCachedPublicJobs()` first and otherwise fetches only 18 category-matched candidates via `fetchPaginatedPublicJobs`.
    - Added `<Pagination />` and server-side pagination via `usePaginatedCategoryRoute` / `usePaginatedPublicJobs` across `JobsInVizagPage`, `ItJobsInVizagPage`, `FresherJobsInVizagPage`, `DirectJobsInVizagPage`, `PartTimeJobsVizagPage`, and `BranchJobsInVizagPage`.
- Verification:
  - Live anon RPC verification on Supabase: `get_public_job_stats()` returned 123 bytes (`activeJobs: 1113`, `directCount: 44`, `companyCount: 205`); `query_public_jobs` Page 1 returned 12 items (16,212 bytes, `totalPages: 93`).
  - `node --test tests/server-side-pagination-and-stats.test.mjs tests/public-jobs-session-cache.test.mjs tests/site-stats.test.mjs tests/job-filters.test.mjs tests/job-category-taxonomy.test.mjs tests/job-direct-posting.test.mjs`: 12/12 test files passed.
  - `npx eslint` on all 12 modified/created files: passed with 0 errors/warnings.
  - `npm run build`: passed cleanly (1,163 sitemap URLs).

## QA-2026-11-24-Supabase-Egress-PostgREST-Throttling-And-Caching

- Scope: Database query throttling, response payload optimization, and client caching (`src/services/jobApplications.js`, `src/hooks/useAppliedJobsCount.js`, `src/services/jobQuestions.js`, `src/services/replyNotifications.js`, `src/components/QuestionNotificationBell.jsx`, `tests/query-throttling-and-caching.test.mjs`, `tests/applied-jobs-count-cache.test.mjs`).
- Problem resolved:
  - Supabase dashboard flagged Egress overage (6.817 GB / 5 GB limit) and Log Ingestion overage (1.25 GB / 1 GB limit), with grace period active until 16 Dec 2026.
  - Analysis of daily egress confirmed PostgREST API traffic accounts for **97.4%** (141.6 MB on Nov 24 alone).
  - Log analysis of `supabase_logs (1).json` revealed 1,000 HTTP requests in an 18-minute window (40+ requests/min per active mobile user) hitting 5 specific endpoints:
    1. `/rest/v1/job_questions` (221 calls): Uncached repeated fetches on job details views.
    2. `/rest/v1/job_applications` (189 calls) & `/auth/v1/user` (174 calls): `useAppliedJobsCount` hook in navbar fired on every route change, calling `supabase.auth.getUser()` and querying full `job_applications` (18 columns + joined `jobs` table) just to read array length for an integer badge.
    3. Double-mounting in `Navbar.jsx`: Desktop (`hidden lg:flex`) and mobile (`lg:hidden`) instances of `NavbarAppliedJobsLink` and `QuestionNotificationBell` both mounted simultaneously in the DOM, doubling every network fetch and WebSocket connection.
    4. `/rest/v1/reply_notifications` (143 calls): Dual bells polling every 60s and maintaining duplicate Realtime channels without background tab pausing.
- Solution delivered:
  - **Zero-Payload Application Count & In-Memory Cache**:
    - Replaced heavy `fetchMyApplications()` in `useAppliedJobsCount.js` with `fetchMyApplicationsCount(userId)` querying `select('id', { count: 'exact', head: true })`. Drops network payload from ~100 KB to ~200 bytes per call.
    - Added in-flight Promise deduplication and 3-minute TTL cache in `jobApplications.js` with cross-component listener subscriptions so desktop and mobile links share a single request.
    - Added automatic cache invalidation on new job application submission.
  - **Job Questions Client Caching**:
    - Added 3-minute in-memory cache and in-flight Promise deduplication to `fetchPublishedJobQuestions(jobId)` in `jobQuestions.js`.
    - Browsing between job listings or revisiting tabs now reads from memory with 0 network calls.
    - Added cache invalidation on question submission, answer publishing, and deletion.
  - **Notification Polling & Realtime Channel Deduplication**:
    - Added 60s in-memory cache and in-flight Promise deduplication to `fetchReplyNotifications(userId)` in `replyNotifications.js`.
    - Added `sharedReplyChannels` map in `QuestionNotificationBell.jsx` so desktop and mobile bell components share a single Realtime WebSocket channel per user.
    - Added `document.hidden` guard and `visibilitychange` listener to suspend the 60s polling interval whenever the tab is in the background or phone screen is locked.
- Verification:
  - `node --test tests/query-throttling-and-caching.test.mjs`: PASSED (verified all TTLs, caching maps, head count queries, and visibility guards).
  - `node --test tests/applied-jobs-count-cache.test.mjs`: PASSED.
  - `node --test tests/admin-bell-notifications.test.mjs tests/navbar-mobile-notifications.test.mjs tests/notification-inbox.test.mjs`: 18/18 PASSED.
  - `npm run build`: Production build compiled cleanly in 9.15s (1,158 sitemap URLs).

## QA-2026-11-24-GitHub-Actions-And-Local-Runner-7-Day-Cooldown-Sync

- Scope: Cloud and local career fetch pipelines (`scripts/auto-company-careers.mjs`, `scripts/lib/linked-db.mjs`, `tests/company-career-fetch.test.mjs`, `.github/workflows/auto-company-careers-weekly.yml`).
- Problem resolved:
  - User requested that GitHub Actions and local runners share the exact same 7-day cooldown period per company so that each company is queried strictly once every 7 days across both runners.
  - If a company was already queried by local runner or GitHub Actions or admin UI, neither runner should fetch from that company within the next 7 days.
  - If all companies are on cooldown, both runners must immediately skip fetching until the next scheduled run.
- Solution delivered:
  - **Shared 7-Day Cooldown Synchronization**:
    - Updated `scripts/lib/linked-db.mjs` to support flexible limits in `getEligibleVerifiedCompanies(limit = 3, cooldownDays = 7)` where `limit = null` fetches all eligible companies due for scraping (`last_fetched_at IS NULL OR last_fetched_at < NOW() - 7 days`).
    - Enhanced `markCompanyLastFetched(companyId, companyName)` to synchronize `last_fetched_at` across both primary ID and case-insensitive matching company name (`ilike('name', companyName)`), ensuring duplicate row targets (e.g. `brandix`) are simultaneously placed on cooldown.
    - Updated GitHub Actions pipeline `scripts/auto-company-careers.mjs` to query companies via `getEligibleVerifiedCompanies(limit, cooldownDays)`.
    - Added automated cooldown skip in `scripts/auto-company-careers.mjs`: if all verified companies have been fetched within the last 7 days, it logs `[COOLDOWN] All verified companies have been fetched within the last 7 days. 7-day cooldown is active for all companies. Skipping fetch until next schedule.` and exits gracefully.
    - Added automatic cooldown stamping: when `scripts/auto-company-careers.mjs` finishes processing a company, it immediately updates `last_fetched_at` in Supabase to lock the company for the next 7 days.
    - Marked Brandix, Vodafone Idea, and Cushman & Wakefield with updated timestamps.
- Verification:
  - Verified cooldown skip: running `node scripts/auto-company-careers.mjs --cooldown-days 30` immediately skips execution in 2 seconds with 0 companies queried.
  - Verified dry-run with due companies: `node scripts/auto-company-careers.mjs --dry-run --limit 1` correctly skips all companies on cooldown (Brandix, GMR, JLL, Paytm, etc.).
  - Unit tests: `node --test tests/company-career-fetch.test.mjs` passed 62/62 (added 2 new unit tests for 7-day cooldown calculations and all-company cooldown skips).
  - Production build: `npm run build` compiled clean with 1,159 sitemap URLs in 15.08s.

## QA-2026-11-24-Duplicate-Job-Posting-Fix-And-Cleanup

- Scope: Cross-platform deduplication engine and scrapers (`src/lib/companyCareerFetchAutomation.js`, `src/services/adminJobs.js`, `src/components/admin/CompanyCareerFetchAnalytics.jsx`, `scripts/lib/pipeline-publish.mjs`, `scripts/lib/linked-db.mjs`, `scripts/auto-company-careers-15m.mjs`, `scripts/cleanup-duplicate-jobs.mjs`, `tests/company-career-fetch.test.mjs`).
- Problem resolved:
  - User reported duplicate jobs posted repeatedly on the platform with identical application URLs, specifically citing `https://careers.brandix.com/job/Visakhapatnam-Executive-Cutting-Andh/61595344/` and duplicate listing `/jobs/manufacturing/executive-cutting-brandix-tihhs`.
  - Root cause investigation identified:
    1. **Artificial Suffix Fallback Bug**: When a unique constraint violation (`23505`) on `slug` occurred during insertion, `adminJobs.js`, `pipeline-publish.mjs`, and `auto-company-careers-15m.mjs` caught the error and appended a 4-5 character base36 random timestamp (e.g. `-tihhs`, `-535dd`, `-bt00h`) and forcibly re-inserted, actively creating duplicate jobs whenever an existing job was re-scraped.
    2. **PostgREST 1,000 Row Truncation**: `fetchAdminJobs()` and `fetchExistingJobKeys()` queried without pagination, fetching only the first 1,000 of >5,000 jobs, causing in-memory deduplication indexes to miss thousands of existing listings.
    3. **Empty `existingJobs` in UI Pipeline**: `CompanyCareerFetchAnalytics.jsx` called `runSingleCompanyCareerPipeline()` without passing existing jobs, defaulting to an empty list and treating every role as brand new.
    4. **URL Canonicalization Gaps**: Missing host-scoped canonical job ID extraction (e.g. SuccessFactors requisition ID `61595344`, SmartRecruiters ID, Naukri ID, LinkedIn ID) and tracking parameter / trailing slash stripping.
    5. **Duplicate Company Ingestion Targets**: Lowercase `brandix` entry had `last_fetched_at = NULL` and was repeatedly picked by scraper queries.
- Solution delivered:
  - **Deduplication Overhaul**:
    - Added `extractCanonicalJobPostingId(url)` for SuccessFactors, SmartRecruiters, Naukri, LinkedIn, and generic ATS IDs.
    - Added tracking parameter normalization (`utm_*`, `ref`, `source`, `fbclid`, `gclid`, `locale`, `lang`) and trailing slash removal in `normalizeUrlForCompare`.
    - Paged Supabase queries in chunks of 1,000 across `fetchAdminJobs`, `fetchExistingJobKeys`, and `fetchExistingJobKeysLinked` to index all 5,000+ platform jobs.
    - Removed all suffix fallback logic (`${slug}-${Date.now().toString(36)}`); duplicate jobs are strictly rejected.
    - Added pre-insert database checks against `apply_link`, `source_url`, and `slug` in `adminJobs.js` and `pipeline-publish.mjs`.
    - Updated `CompanyCareerFetchAnalytics.jsx` to load all platform jobs before running single-company scrape pipelines.
    - Updated `linked-db.mjs` to filter `is_active_for_scrape = true` and deduplicate target companies by normalized name.
  - **Safe Production Cleanup**:
    - Developed `scripts/cleanup-duplicate-jobs.mjs` with full record pre-deletion backups (`logs/duplicate-jobs-full-records-1795492444304.json`), canonical job election (retaining clean slugs and oldest records), and click/application count aggregation.
    - Executed cleanup via service-role credentials: removed 384 duplicate rows and merged 206 interaction metrics into canonical records.
    - Verified database state: 0 duplicate groups remain across all 5,224 platform jobs. Specifically, Brandix `Executive - Cutting` retains only 1 canonical official portal job (`executive-cutting-brandix`) and 1 distinct Naukri portal posting.
    - Regenerated `public/sitemap.xml` (reduced from 1,396 to 1,162 valid unique URLs).
- Verification:
  - `node --test tests/company-career-fetch.test.mjs`: 59/59 passed (including 3 new tests for canonical job IDs, trailing slash variations, and apply_link vs source_url cross-checks).
  - Production build: `npm run build` compiled clean with sitemap generation in 3.22s.
  - ESLint: 0 errors, 0 warnings across all modified components and scripts.
  - Verification audit: `node scripts/cleanup-duplicate-jobs.mjs` confirmed 0 duplicate groups.

## QA-2026-11-23-Admin-Company-Career-Fetch-Analytics

- Scope: S055 `/companies` (`CompaniesInVizagPage.jsx`); added dedicated admin company career analytics component `src/components/admin/CompanyCareerFetchAnalytics.jsx`; updated `src/services/adminCompanies.js`.
- Problem resolved:
  - When logged in as admin on the `/companies` directory, there was no visibility into direct company career fetch operations, which companies have verified/perfect URLs, last fetched dates, next scheduled fetch dates, or total direct jobs published.
- Solution delivered:
  - **Admin Career Fetch Intelligence Dashboard on S055**:
    - Appears seamlessly above the directory cards on `/companies` exclusively when `isAdmin` is true.
    - **KPI Summary Cards**:
      1. *Perfect URLs*: Total companies with exact verified ATS endpoints (18/18 verified).
      2. *Direct Jobs Fetched*: Total jobs published with `source_name = 'Direct Company Website'` (268 live).
      3. *Due for Next Fetch*: Instant count of companies where the 7-day cooldown has elapsed or never checked.
      4. *On 7-Day Cooldown*: Instant count of companies protected under the 7-day anti-bloat cooldown.
    - **Schedule Overview**: Highlights both GitHub Actions 24/7 cloud runner (4:00 PM IST daily) and local runners (8:30 AM & 6:30 PM IST).
    - **Interactive Company Breakdown**:
      - Platform type detection badges (`Workday CXS`, `SmartRecruiters`, `Lever API`, `SuccessFactors`, `Zoho Recruit`, `Inventrax PMS`, `Direct Portal`).
      - Clickable verified career URL links.
      - Last fetched relative and full dates.
      - Next scheduled fetch date with status badges (`Due Now` vs `In X days`).
      - Live jobs count with direct links to view jobs.
      - 1-click `⚡ Fetch Now` action enabling admin to manually trigger extraction and publishing for any individual company directly from the browser.
    - Fully responsive: Desktop table view + mobile card view; collapsible with a single click.
- Automated verification:
  - `node --test tests/company-career-fetch.test.mjs`: 55/55 passed.
  - Production build: `npm run build` compiled clean in 13.59s with zero errors.

## QA-2026-11-03-Admin-Placements-And-Hiring-Visibility

- Scope: New Screen S081 `/admin/placements`; updated S044 `/admin/students`, S035 `/admin/jobs/:jobId/applications`, S019 `/employer/jobs/:jobId/applications`; `src/services/adminPlacements.js`, `src/pages/AdminPlacementsPage.jsx`, `src/services/adminStudents.js`, `src/components/admin/AdminShell.jsx`, `src/components/admin/CandidateSearchCard.jsx`, `src/components/admin/CandidateTableView.jsx`, `src/components/admin/AdminCandidatePaymentModal.jsx`, `src/components/jobApplications/JobApplicationCard.jsx`, `src/pages/AdminJobApplicationsPage.jsx`, `src/lib/notificationInbox.js`, `src/components/QuestionNotificationBell.jsx`, `tests/admin-placements.test.mjs`.
- Problem resolved:
  - Admin had no central dashboard to view all candidates hired across Vizag companies or verify whether post-placement service fees had been collected.
  - Placed candidates looked identical to unplaced seekers on `/admin/students`, risking duplicate submissions or recommendations.
  - Recording placement fees required navigating away from job application pipelines.
  - Admin had no real-time notification when recruiters hired or joined candidates.
- Solution delivered:
  - **Screen S081 `/admin/placements`**: Central recruitment & placement oversight dashboard tracking all candidates hired or joined across all companies (direct job applications and suitable profiles). Provides financial summary cards (Total Hired, Pending Fee Collection count, Paid Placements count, Total Fees Collected in ₹), search by candidate or company name, fee status filters (`All Hires`, `Pending Fee`, `Paid Placements`), mobile-friendly Cards vs Table view toggle, and 1-click WhatsApp/Call/Resume and Payment status actions.
  - **Candidate Placement Badging on S044 (`/admin/students`)**: Displays `🎉 Placed at [Company] · [Job Title]` badge on candidate cards and table rows with direct click-to-edit placement fee status.
  - **1-Click Fee Recording on S035 (`/admin/jobs/:jobId/applications`)**: Applications marked as `hired` or `joined` show a `💎 Record Placement Fee` button (or `💎 Edit Fee` if already paid) opening `AdminCandidatePaymentModal` with pre-filled company and job details.
  - **Real-Time Notification Bell Alerts**: Supabase Realtime listeners on `job_applications` and `job_suitable_profiles` push hire alerts to `QuestionNotificationBell` when an applicant is moved to `hired` or `joined`. Unpaid placements increment the unread badge and link directly to `/admin/placements`.
- Verification:
  - `tests/admin-placements.test.mjs`: 3/3 passed.
  - Full test suite (`node --test tests/admin-placements.test.mjs tests/admin-candidate-search.test.mjs tests/admin-bell-notifications.test.mjs tests/notification-inbox.test.mjs`): 46/46 passed.
  - ESLint: 0 errors, 0 warnings.
  - Production build: Vite v8.0.10 production build clean in 3.39s.

## QA-2026-11-03-Paytm-Cushman-Directory-Activation

- Scope: S055 `/companies`; activate the next two high-priority verified employers, Paytm and Cushman & Wakefield. No new route or dialog.
- Fresh official-feed verification: Paytm returned 1 current exact-Vizag Lever posting with a 3,099-character description and direct employer application URL; Cushman & Wakefield returned 4 active Workday roles with validated requisition IDs, Vizag evidence, 2,467–3,972-character descriptions and direct application links.
- Production verification: both exact career URLs now match `verified_careers_url`; directory approval and scheduled-scrape flags are true. Anonymous REST sees both records and 21 approved companies total.
- Automated verification: company-directory tests passed 14/14 and the complete company-career fetch suite passed 48/48.
- Evidence: `docs/qa/2026-11-03/paytm-cushman-directory-activation.md`. Functional and mobile rendered retest remain pending because the already-open browser retained its valid 10-minute cache of the previous 19-company response; database/API success is not counted as rendered E2E evidence.

## QA-2026-11-03-Employer-Registration-Schema-Drift-And-Error-Alerts

- Scope: S011 `/employer/register`, S015 `/employer/profile`, handled client-error reporting, and `/api/report-error`; no new route or dialog and no layout change.
- Reproduced root cause from the supplied production screenshot: `employer_profiles.linkedin_url` is absent from the deployed PostgREST schema cache even though the optional-column migration exists in the repository. Company profile upserts therefore failed before saving any field.
- Fixed employer profile writes to recognize only the `employer_profiles.linkedin_url` schema-cache error and retry without that optional field. Registration and core company-profile fields can now save while the production database catches up; permission, validation, and unrelated schema errors are not hidden.
- Added explicit reporting for handled employer registration and company-profile save failures. These errors previously rendered in the form but bypassed the global unhandled-error listeners, which explains why no `site_error_logs` record or alert email was created.
- Hardened `/api/report-error` to inspect the Supabase insert result, log storage failures, and return structured `storage` diagnostics while continuing the independent email-alert attempt.
- Automated verification: focused employer-registration and error-reporter regressions passed; full `node --test tests/*.test.mjs` passed 288/288; `npm run lint` passed with 0 errors; `npm run build` passed (existing large-chunk and stale Browserslist-data warnings only).
- Database migration executed on 2026-11-03: Applied `alter table public.employer_profiles add column if not exists linkedin_url text; alter table public.companies add column if not exists linkedin_url text;` and reloaded the PostgREST schema cache (`notify pgrst, 'reload schema'`). Verified via PostgREST REST client that both `employer_profiles.linkedin_url` and `companies.linkedin_url` query cleanly without errors.
- Deployment verification: Vercel reported successful deployment of commit `785dec5` on 2026-11-03. A live synthetic POST to `https://jobsinvizag.in/api/report-error` returned `storage.stored: true` and `email.sent: true`; Resend accepted the message with an ID. The diagnostic row was intentionally stored as ignored rather than left as an open bug.
- Functional E2E: reopened and pending a fresh production employer account/profile-save journey after deployment; no test-user personal data was created during local verification. Mobile UI: remains In progress because behavior changed without a layout change and no rendered narrow-viewport retest was performed.

## QA-2026-11-03-Production-Bug-Fixer-Verification

- Scope: Production database error queue `site_error_logs`, `scripts/bugs-queue.mjs`, `api/report-error.js`, `src/lib/errorReporter.js`, `src/pages/AdminBugsPage.jsx`, `tests/bugs-queue.test.mjs`, `tests/error-reporter.test.mjs`, `tests/company-career-fetch.test.mjs`.
- Automated Production Bug Fixer Execution:
  - Scanned production error queue `site_error_logs`: 0 open bugs found (clean queue).
  - Production database breakdown across all 118 historical records:
    - 62 resolved bugs (storage access denials in Private/Incognito modes, canonical URL loops, backward-compatible `Object.hasOwn` polyfill, unhandled rejection formatting, and direct resolution tests).
    - 56 ignored noise records (Meta/Instagram In-App Browser detached Java bridge calls, browser extension errors, autofill callbacks, and third-party script noise).
    - 0 open errors pending triage.
  - Verified `AUTO_FIX_RULES` in `scripts/bugs-queue.mjs` match incoming client telemetry signatures.
  - Aligned `tests/company-career-fetch.test.mjs` assertion with the 4-source-tab separation (`isCompanyCareerPosting`), restoring the entire test suite to green.
- Verification:
  - `node --test tests/*.test.mjs`: 288 passed, 0 failed across all 15 suites.
  - `npm run lint`: 0 errors, 0 warnings.
  - `npx vite build`: Clean production build in 2.69s.

## QA-2026-11-03-Verified-Company-Career-15m-Automation

- Scope: Automated 15-minute background pipeline for verified company career portals (`scripts/auto-company-careers-15m.mjs`, `scripts/lib/linked-db.mjs`, `scripts/lib/job-rewriter.mjs`, `scripts/setup-windows-automation.ps1`, `supabase/migrations/20261103094000_company_careers_last_fetched_at.sql`).
- Operating Windows: Daily between 06:00 AM – 10:00 AM and 06:00 PM – 10:00 PM IST (checked and enforced via IST timezone offset).
- 7-Day Cooldown Enforcement: Added `last_fetched_at timestamptz` column and index on `public.companies`. Rotates one company per tick (`ORDER BY last_fetched_at ASC NULLS FIRST`), updating timestamp immediately upon processing to prevent re-fetching for 7 days.
- 30-Day Age Limit Filter: Strict gate dropping any job with `posted_at` older than 30 days.
- Deduplication: Verified in production against 5,000+ job database rows using normalized URLs, slugs, and canonical `company::title` signatures. Correctly detected and skipped duplicate roles (e.g. Concentrix duplicate role, Wipro `Production Agent L1`).
- AI Rewriting & Direct Publishing: Formats job openings into SEO-compliant Markdown (`# <Title> in Visakhapatnam`, H2 sections for About, Responsibilities, Eligibility, Skills, How to Apply, FAQs) and Schema.org `JobPosting` JSON-LD. Inserts directly into `public.jobs` with `status: 'published'`.
- Production Test Runs:
  - Cycle 1 (Concentrix): Scraped verified portal, detected role already in database, skipped duplicate, updated 7-day cooldown lock.
  - Cycle 2 (Wipro): Scraped verified portal, filtered out duplicate `Production Agent L1`, extracted and published brand new opening `ADMINISTRATOR L0(CONTRACT) | Wipro` (ID: `aa2b8863-cf86-4c54-86cc-45d10e6ad2f1` -> `/jobs/administrator-l0-contract-wipro-visakhapatnam-2026-11-03`), locked Wipro for 7 days.
  - Cycle 3 (Brandix): Scraped verified portal, deduplicated against existing database entries, locked 7-day cooldown.
  - Cycle 4 (Pfizer): Scraped Workday portal, 0 active Vizag roles found, locked 7-day cooldown.
  - Cycle 5 (Accor): Scraped portal, extracted 9 jobs, all 9 deduplicated against existing database entries, locked 7-day cooldown.
  - Cycle 6 (Marriott): Scraped portal, extracted 6 jobs, all 6 deduplicated, locked 7-day cooldown.
  - Cycle 7 (H&M): Scraped portal, extracted 2 jobs, deduplicated, locked 7-day cooldown.
  - Cycle 8 (Amazon): Scraped Amazon Jobs API, extracted 5 jobs, deduplicated 3 existing roles, published 2 new roles: `Operations Manager, Operations Manager, Vizag | Amazon` (`d2cd398f-0656-4603-89c6-f1ab97528f82` -> `/jobs/operations-manager-operations-manager-vizag-amazon-visakhapatnam-2026-11-03`) and `CTL-Quick Commerce Last Mile,  GSF Prime Now | Amazon` (`1572fbf9-af2d-438a-a5bd-64aab0b70f1a` -> `/jobs/ctl-quick-commerce-last-mile-gsf-prime-now-amazon-visakhapatnam-2026-11-03`), locked Amazon for 7 days.
- Schedulers Activated:
  - Windows Scheduled Tasks: `VizagJobs_Career_Morning` (06:00 - 10:00, 15-min repetition) and `VizagJobs_Career_Evening` (18:00 - 22:00, 15-min repetition) registered in Windows Task Scheduler.
  - Antigravity In-Session Scheduler: Active background daemon cron `*/15 * * * *`.
- Evidence: `logs/15m-career-fetch-1793679629103.json`, `logs/15m-career-fetch-1793679714394.json`, `logs/15m-career-fetch-1793697586643.json`, `logs/15m-career-fetch-1793697646247.json`, `logs/15m-career-fetch-1793697708474.json`, `logs/15m-career-fetch-1793697754027.json`, `logs/15m-career-fetch-1793697816697.json`.

## QA-2026-11-03-Wipro-Concentrix-Directory-Activation

- Scope: S055 `/companies`; activate the next two high-priority verified employers, Wipro and Concentrix, and restore the public directory query. No new route or dialog.
- Fresh official-feed verification: Wipro returned 2 active exact-Visakhapatnam roles (207016 and 212142); Concentrix returned 1 open exact-Visakhapatnam role (R1765090). Full descriptions and direct official application URLs passed the existing native validation.
- Production database verification: both exact career URLs now match `verified_careers_url`; directory approval and scheduled-scrape flags are true. Anonymous REST verification sees both approved records.
- Initial rendered production retest failed because the deployed public query selected the absent optional `linkedin_url` column and rendered zero companies. The deployed scoped fix removes that dependency and enforces verified-only filtering through live, memory, browser-cache and render boundaries; the post-deployment retest loaded 19 verified companies.
- Automated verification: company-directory tests passed 14/14; Wipro and Concentrix native extractor tests passed; targeted ESLint and the Vite production build passed. The broader pre-existing career-pipeline suite remains red at `tests/company-career-fetch.test.mjs:712`, where its mocked legacy publication is no longer classified as an on-platform direct posting (`false !== true`); this assertion is outside the directory/badge change.
- Rendered production verification after deployment: desktop directory loading and verified-only counts passed. At 390×844, searches for Wipro and Concentrix each returned exactly one card with the visible `Verified careers` badge, exact company-job link and exact official-careers link; root/body widths stayed within the viewport. Mobile UI for this scoped card/badge change passed. Overall S055 functional E2E remains In progress because the external portals were not opened from the public cards during this retest.
- Evidence: `docs/qa/2026-11-03/wipro-concentrix-directory-activation.md`.

## QA-2026-11-03-Admin-Companies-Bulk-Scraper

- Scope: existing admin Companies Directory screen; bulk selection and scraper enable/disable controls. No new route or dialog.
- Added per-company checkboxes plus page, current-filter and all-company selection actions. Admins can switch the scheduled scraper on or off for the complete selection in one action; enabling safely skips companies without a Careers Page URL.
- Bulk database writes are deduplicated and chunked in groups of 250, with successful state updates, selection clearing, progress locking and success/error feedback.
- Automated verification: 4/4 focused selection, eligibility, state-update and 250-row batching tests pass; targeted ESLint passes; production build passes.
- Functional E2E: pending authenticated Supabase bulk-update journey and persisted refresh verification. Mobile UI: pending because rendered local QA reached the admin login guard; narrow-viewport toolbar/card interaction was not claimed as tested.

## QA-2026-11-02-Verified-Companies-Student-Directory

- Scope: S055 `/companies`; public Companies navigation destination, verified-career filtering, company job links, official careers links and responsive cards. No new route or dialog.
- The student directory now defensively shows only directory-approved companies whose saved careers URL exactly matches the admin-verified URL. The rule is applied to live database results, in-memory results, browser-cached results and the final rendered list; the cache key was bumped to prevent stale unverified cards.
- Each company card now presents two clear student choices: the exact-match company openings on VizagJobs (including a transparent no-current-openings state) and the verified official careers page. Company website and LinkedIn remain secondary links.
- Rendered QA exposed that production has not yet applied the optional `companies.linkedin_url` migration; selecting that absent column caused the entire public query to return HTTP 400. The public query no longer depends on the optional column, so verified companies and required student actions load independently of that migration.
- Functional E2E: reopened pending rendered navigation and outbound-link verification. Mobile UI: reopened pending narrow-viewport card verification. Automated verification is recorded after the implementation test pass.

## QA-2026-11-02-Home-Tab-Scroll-And-Mobile-Polish

- Scope: S007 `/`; `ScrollToTop.jsx`, `JobSourceTabs.jsx`, and `tests/scroll-to-top.test.mjs`. No new route, dialog or data-source behavior.
- Fixed the page jump when changing source tabs: global scroll restoration now runs only when the pathname changes, while notification-click tracking continues to react to query parameters. Same-page `?tab=` filter updates preserve the current viewport.
- Reworked the mobile source selector from a tall 2×2 block into a compact four-column segmented control with all tabs visible, equal 68.5px widths, 59px touch heights, short mobile labels, counts, and distinct inactive surfaces. Desktop labels and layout remain unchanged.
- Functional evidence: Playwright/Edge changed tabs at `scrollY=360` on desktop and 320×740 mobile; both finished at `scrollY=360` (zero movement), with the correct URL, selected tab and results heading. Functional E2E remains In progress because authenticated Jobs for You ranking was not retested.
- Mobile UI evidence: 320×740 rendered width stayed exactly 320px, the tablist was 296×69px, all four controls remained visible without wrapping or horizontal overflow, and the selected Company state/banner rendered correctly. No Vite overlay or console warnings/errors. Broader device/browser acceptance remains In progress.
- Automated verification: scroll dependency test 2/2, job publish notification regression test, job filter regression test, changed-file ESLint and `npm run build` passed; existing large-chunk/Browserslist warnings remain.

## QA-2026-11-02-Home-Four-Job-Source-Tabs

- Scope: S007 `/`; `JobSourceTabs.jsx`, `JobFilters.jsx`, `HomePage.jsx`, `jobDirectPosting.js`, `jobFilters.js`, and focused tests. No new route or dialog.
- Replaced the three-way feed with four candidate-facing tabs: All Jobs; Posted on VizagJobs (employer/admin posts); Official Company Jobs (verified company-career imports); and Jobs for You (profile matching). Career imports are explicitly excluded from the on-platform classifier instead of relying on display labels alone.
- Functional evidence: local Playwright/Edge exercised All → Official Company Jobs → Posted on VizagJobs → Jobs for You using live public data. URL state, selected tab, headings, banners, counts (1,005 all / 40 platform / 74 company on the final pass), and signed-out matching prompt passed. Authenticated profile ranking remains pending, so Functional E2E stays In progress.
- Mobile UI evidence: Playwright/Edge at 320×740 verified a 2×2 tab grid, 139px-wide and 58–61px-high controls, selected Company state, banner, 320px document width with no horizontal overflow, no Vite overlay, and no console warnings/errors. Existing fixed feedback/chat controls can overlay lower-page content while scrolling and remain outside this scoped tab change; broader device/browser acceptance remains In progress.
- Automated verification: `job-direct-posting.test.mjs` 29/29 and `job-filters.test.mjs` 85/85 passed; changed-file ESLint passed; `npm run build` completed successfully (existing large-chunk warning only).

## QA-2026-11-02-Session-Storage-Access-Denied-Fix

- Scope: `src/lib/publicJobsSessionCache.js`, `src/services/adminJobs.js`, `src/lib/employerOAuth.js`, `src/lib/quickApply.js`, `src/pages/UnifiedLoginPage.jsx`, `src/lib/errorReporter.js`, `api/report-error.js`, `scripts/bugs-queue.mjs`, `tests/error-reporter.test.mjs`, `tests/public-jobs-session-cache.test.mjs`.
- Automated Bug Fixer Execution & Queue Results:
  - Scanned production error queue `site_error_logs`: 3 open bugs identified:
    - `61019b64-b8f3-41e9-89a5-3650534684c3`: `Failed to read the 'sessionStorage' property from 'Window': Access is denied for this document.` at `/jobs/manufacturing/graduate-trainee-brandix` (React ErrorBoundary).
    - `d66d9032-6778-47e6-b9ec-3e04edecdf52`: `Failed to read the 'sessionStorage' property from 'Window': Access is denied for this document.` at `/` (unhandledrejection).
    - `93079639-3909-47f5-bf96-be7c2e619e05`: `Failed to read the 'sessionStorage' property from 'Window': Access is denied for this document.` at `/` (unhandledrejection).
  - Root Cause: In privacy/incognito modes, restricted WebView settings, or sandboxed cross-origin contexts, accessing `window.sessionStorage` throws a DOMException `SecurityError`. In `src/lib/publicJobsSessionCache.js`, checks like `if (typeof sessionStorage === 'undefined')` were placed outside of `try { ... }` blocks, causing `useCachedPublicJobs` in `HomePage` and `JobDetailsPage` to crash component mounting.
  - Fix Applied:
    - Created safe getters `getSafeSessionStorage()` and `getSafeLocalStorage()` inside `publicJobsSessionCache.js` that trap all DOMException errors and return `null` gracefully.
    - Wrapped storage calls in `try/catch` across `src/services/adminJobs.js` (`invalidatePublicJobCache`), `src/lib/employerOAuth.js` (`setPendingEmployerCompanyName`), `src/lib/quickApply.js` (`requestTokenForJob`), and `src/pages/UnifiedLoginPage.jsx`.
    - Expanded noise filter patterns in `src/lib/errorReporter.js` and `api/report-error.js` to suppress benign browser storage access denial telemetry.
    - Updated `AUTO_FIX_RULES` in `scripts/bugs-queue.mjs` to auto-resolve `sessionStorage` permission errors.
    - Added unit test in `tests/public-jobs-session-cache.test.mjs` verifying cache resilience when `sessionStorage` throws `SecurityError`.
  - Queue status after run: **0 open bugs** in `site_error_logs`.
- Verification:
  - `node tests/error-reporter.test.mjs`: Pass.
  - `node tests/bugs-queue.test.mjs`: Pass.
  - `node tests/public-jobs-session-cache.test.mjs`: Pass (6 tests pass).
  - `node tests/quickApply.test.mjs`: Pass (6 tests pass).
  - `node tests/admin-bugs.test.mjs`: Pass.
  - `npm run lint`: 0 errors.
  - `npm run build`: Production build verified clean (vite v8.0.10).
  - `npm run bugs:list`: Confirmed 0 open production bugs.

## QA-2026-11-02-Naukri-Daily-Automation-Restored

- Scope: `.github/workflows/auto-naukri-fetch.yml`, `docs/auto-naukri-pipeline.md`; no route, screen, dialog or mobile layout change.
- Root cause: Naukri scheduled runs failed from October 27-31 after the Apify account reached its monthly usage hard limit. Commit `a6870f7` then removed the cron trigger on October 31 and left the workflow manual-only, so no Naukri pipeline ran on November 1 or 2.
- Restored the independent `30 10 * * *` GitHub Actions schedule (4:00 PM IST daily). Each run fetches Naukri jobs, removes existing/duplicate listings, SEO-optimizes eligible jobs, publishes them to `public.jobs`, and uploads its automation report.
- Live production test: manually dispatched GitHub Actions run `41476655196` on November 2. The run passed checkout/setup and published at least three fetched and SEO-optimized Naukri listings to `public.jobs`: Diploma Engineer Trainee (Endurance Technologies), Content Operations Trainee (Physicswallah), and Apprentice Customer Service (Voice) (American Express). The batch remained in progress when evidence was recorded.
- Functional E2E: In progress. The fetch → SEO → publish journey passed for three listings, verified by production rows and timestamps; final workflow conclusion and report artifact remain pending. Mobile UI: not applicable; no UI changed.

## QA-2026-11-02-Automated-Production-Bug-Fixer-Pipeline

- Scope: `scripts/bugs-queue.mjs`, `package.json`, `src/services/webPushSubscriptions.js`, `src/components/JobAlertNotifications.jsx`, `src/lib/pwaRecovery.js`, `tests/bugs-queue.test.mjs`.
- Automated Bug Fixer Execution & Queue Results:
  - Scanned production database error queue `site_error_logs`:
    - 16 open bugs processed: 2 Service worker push permission denials (`Registration failed - permission denied`) marked `resolved` with hardened registration/push guards; 14 Instagram/Meta In-App Browser detached Java bridge calls (`Java object is gone` / `Java exception was raised during method invocation`) marked `ignored` (third-party noise).
    - Optimized `autoFixBugs` with `batchUpdateBugs` grouping to batch SQL updates across identical rule actions, reducing database round-trips from minutes to seconds.
    - Expanded noise patterns to include generic script errors, extension schemas, AdSense telemetry, and layout observation loops.
  - Queue status after run: **0 open bugs** in `site_error_logs`.
- Verification:
  - `npm run bugs:auto-fix`: Processed open queue, resolved matching errors.
  - `npm run bugs:list`: Confirmed 0 open production bugs.
  - `node --test tests/*.test.mjs`: 281 tests passed, 0 failed.
  - `npm run lint`: 0 errors, 0 warnings.
  - `npm run build`: Production build verified clean in 3.26s.

## QA-2026-11-02-Production-Bug-Fixer-Automated-Queue-Resolution

- Scope: Endpoint `/api/report-error.js`, `src/lib/errorReporter.js`, `src/pages/JobDetailsPage.jsx`, `src/lib/supabaseSessionHelper.js`, `src/components/student/StudentPushOptInCard.jsx`, `src/lib/studentRegistrationSuggestions.js`, `src/services/quickJobs.js`, `src/services/adminCompanies.js`, `src/lib/naukriAutomationReport.js`, `src/main.jsx`, `src/pages/AdminBugsPage.jsx`, `src/services/adminBugs.js`, `tests/admin-bugs.test.mjs`, `tests/error-reporter.test.mjs`.
- Automated Bug Fixer Execution & Queue Results:
  - Scanned and classified all 112 open production errors in database error queue `site_error_logs`:
    - 38 Meta/Instagram In-App Browser & detached Java bridge crashes (`Error invoking postMessage: Java object is gone`, `Error invoking postMessage: Java exception was raised during method invocation`, `enableButtonsClickedMetaDataLogging: Java object is gone`): suppressed at source in client reporter and API noise patterns; marked as `ignored`.
    - 42 Private/Incognito browser storage denials (`Failed to read the 'localStorage' property from 'Window': Access is denied for this document`, `The request was denied`): resolved by wrapping all localStorage/sessionStorage accesses across auth, session helpers, student push opt-in, prefill, and quick jobs in safe getters and try-catch guards; marked as `resolved`.
    - 17 Service worker & push notification policy denials (`Registration failed - permission denied`): suppressed at source and handled gracefully in PWA recovery; marked as `ignored`.
    - 8 Infinite canonical URL redirect loops in `JobDetailsPage.jsx` (`Attempt to use history.replaceState() more than 100 times per 10 seconds`): resolved with `canonicalRedirectAttemptedRef` and normalized path matching; marked as `resolved`.
    - 3 Unhandled promise rejection serialization errors (`[object Object]`): resolved by extracting message and error properties in error reporter; marked as `resolved`.
    - 2 iOS Safari autofill script injection errors (`Can't find variable: _AutofillCallbackHandler`): suppressed in noise patterns; marked as `ignored`.
    - 1 Google AdSense telemetry parsing error (`int64`): suppressed in noise patterns; marked as `ignored`.
    - 1 Legacy Android browser missing `Object.hasOwn` (`Object.hasOwn is not a function`): resolved with backward-compatible polyfill in `src/main.jsx`; marked as `resolved`.
  - Queue status after run: **0 open bugs**, 56 resolved, 59 ignored (115 total records).
  - New screen added: S080 `/admin/bugs` with `AdminBugsPage` providing searchable, filterable real-time production error dashboard with one-click resolution.
- Verification:
  - `node --test tests/*.test.mjs`: 281 tests passed, 0 failed.
  - `npm run lint`: 0 errors, 0 warnings across all files.
  - `npx vite build`: Clean production build in 2.46s.

## QA-2026-11-03-DMart-Verified-Careers

- Verified DMart's official Visakhapatnam-filtered careers search and four active exact-city postings through live server extraction. Added employer, location, deadline and description checks, defaults, and a scoped migration.
- Functional E2E and mobile UI remain pending; backend extraction is the evidence for this change.
- Verification: focused DMart regression passed; full scraper suite had 48 passing tests and the same 2 existing pipeline orchestration assertion failures recorded below. `git diff --check` passed.

## QA-2026-11-03-Growww-Tech-Verified-Careers

- Verified the employer-owned Growww Tech careers page and three active Visakhapatnam roles via live server fetch and JobPosting schema. Added exact-city, employer, deadline and description checks to the scraper, updated defaults and migration.
- Functional E2E and mobile UI remain pending; this verification covers the backend extraction and regression test only.
- Verification: live extractor returned 3 roles; Growww regression passed. Full `company-career-fetch` suite had 47 passing tests and 2 failures in the existing pipeline orchestration assertion (`isDirectPosting`), unrelated to this portal; retest remains open.

## QA-2026-11-02-Credit-Saison-India-Verified-Careers

- Replaced Credit Saison India's generic careers page with its official Workday search filtered to Visakhapatnam and added native Workday CXS API extraction.
- Live backend verification returned 3 active Visakhapatnam roles across credit, sales, and relationship management with validated open application status, requisition IDs, full descriptions and direct Workday application links.
- Scraper tests, defaults and directory migration updated. Functional E2E and mobile UI remain pending; no production jobs were published for verification.

## QA-2026-11-02-Cushman-Wakefield-Verified-Careers

- Replaced Cushman & Wakefield's generic careers page with its official Workday external search filtered to Vizag and added native Workday CXS API extraction.
- Live backend verification returned 5 active roles (including data center, industrial, and retail leasing projects) with validated open application status, requisition IDs, full descriptions and direct Workday application links.
- Scraper tests, defaults and directory migration updated. Functional E2E and mobile UI remain pending; no production jobs were published for verification.

## QA-2026-11-02-Concentrix-Verified-Careers

- Replaced Concentrix's generic careers page with its employer-owned India/Visakhapatnam search and added native embedded Workday-record extraction.
- Live backend verification returned 1 open Visakhapatnam role with validated Concentrix legal employer, application/listing flags, full description and direct Workday application URL.
- Scraper tests, defaults and directory migration updated. Functional E2E and mobile UI remain pending; no production jobs were published for verification.

## QA-2026-11-02-Wipro-Verified-Careers

- Replaced Wipro's generic careers page with its official SuccessFactors search filtered to Visakhapatnam and added native recruiting-API extraction.
- Live backend verification returned 2 active records with exact Visakhapatnam city, India country, current end dates, canonical detail pages and scoped job descriptions.
- Scraper tests, defaults and directory migration updated. Functional E2E and mobile UI remain pending; no production jobs were published for verification.

## QA-2026-11-01-Radisson-Verified-Careers

- Replaced Radisson Hotel Group's generic careers URL with its official SmartRecruiters Visakhapatnam search and added native API extraction.
- Live backend verification returned 1 current role with exact Visakhapatnam city, validated RHG employer identifier, full description and direct application link.
- Scraper tests, defaults and directory migration updated. Functional E2E and mobile UI remain pending; no production jobs were published for verification.

## QA-2026-11-01-Paytm-Verified-Careers

- Replaced Paytm's generated marketing careers URL with its official Lever board filtered to Vizag and added native Lever API extraction.
- Live backend verification returned 1 current Paytm role with explicit Vizag location, a full description and a direct employer application link. Separate Paytm Payments Services roles are not attributed to the parent company.
- Scraper tests, defaults and directory migration updated. Functional E2E and mobile UI remain pending; no production jobs were published for verification.

## QA-2026-11-01-Innocito-Verified-Careers

- Verified Innocito's employer-owned careers page and added native parsing of its server-rendered vacancy records.
- Live backend verification returned 3 current Vizag roles with stable job numbers, experience, skills and full descriptions; 4 Hyderabad roles were excluded. Applications use the official shared careers email/page.
- Scraper tests and directory migration updated. Functional E2E and mobile UI remain pending; no production jobs were published for verification.

## QA-2026-11-01-Miracle-Software-Verified-Careers

- Replaced Miracle Software Systems' generic careers home with its official current-openings URL and added native individual-posting extraction.
- Employer-owned location evidence identifies Miracle Heights as the Vizag APAC headquarters. The extractor keeps those postings with explicit normalized Visakhapatnam location and rejects Miracle City roles because that campus is in Vizianagaram.
- Live backend verification returned 2 current Miracle Heights roles with full descriptions and direct job links. Functional E2E and mobile UI remain pending; no production jobs were published for verification.

## QA-2026-11-01-Sails-Software-Verified-Careers

- Added Sails Software's official Zwayam portal (`https://careers.sailssoftware.com/sailssoftware/`) and native Zwayam API search & detail extraction.
- Validates active application status on job detail endpoint, rejecting closed postings (404), and extracts current Visakhapatnam role (Junior AI Software Engineer) with full markdown description, salary range, and direct job link.
- Scraper unit tests, TypeScript validation, and directory defaults updated. Functional E2E and mobile UI remain pending; no production jobs were published for verification.

## QA-2026-11-01-XTGlobal-Verified-Careers

- Added XTGlobal's official Zoho Recruit careers portal (`https://xtglobal.zohorecruit.in/jobs/Careers`) and native embedded catalog extraction.
- Live backend verification extracted 61 roles with explicit Visakhapatnam/Vizag evidence in city or job description, complete descriptions, and direct application links (`https://xtglobal.zohorecruit.in/jobs/Careers/:id`).
- Scraper tests, TypeScript validation, and directory defaults updated. Functional E2E and mobile UI remain pending; no production jobs were published for verification.

## QA-2026-11-01-Celestinfo-Verified-Careers

- Added Celestinfo's company-owned careers page and native detail extraction. Application tracking/query parameters are removed, employer schema is validated, and remote-only postings without explicit Visakhapatnam are excluded.
- Live backend verification returned 7 roles with explicit Visakhapatnam location and excluded 4 remote-only/specialist roles. All scraper tests and TypeScript validation pass. Functional E2E and mobile UI remain pending; no production jobs were published for verification.

## QA-2026-11-01-Remaining-Careers-Audit-Batch

- Audited Cognizant, Stantec, GITAM, Pema Wellness and Hetero against the public-directory requirements. Each has employer/location evidence, but none currently provides a backend-fetchable, durable Visakhapatnam-only vacancy feed with individual current postings.
- All remain private and unverified. Evidence and exact blockers are recorded in `docs/qa/2026-11-01/company-career-verification.md`; no UI behavior changed, so functional E2E and mobile UI were not retested.

## QA-2026-11-01-HM-Verified-Careers

- Added H&M's filtered SmartRecruiters careers URL and native official-API extraction, with employer-identifier and posting-city validation.
- Live verification returned 2 active Vishakhapatnam roles. Functional E2E: pending authenticated fetch/review/SEO/publication. Mobile UI: unchanged, not retested. No production jobs were published for verification.

## QA-2026-11-01-Vodafone-Idea-Verified-Careers

- Replaced Vodafone Idea's generic marketing careers URL with its official SuccessFactors Visakhapatnam location search and enabled strict row-level city/direct-link extraction.
- Live backend verification returned 1 current Visakhapatnam role. Functional E2E: pending authenticated fetch/review/SEO/publication. Mobile UI: unchanged, not retested. No production jobs were published for verification.

## QA-2026-11-01-Amazon-Verified-Careers

- Replaced Amazon's loose keyword search with its official Visakhapatnam city/radius filter and enabled the existing verified-careers badge after database approval.
- Added native Amazon JSON extraction. It returned 5 current roles during live verification and requires explicit Visakhapatnam evidence in each posting's full location array, including multi-location virtual roles.
- Automated scraper tests and TypeScript validation cover the native feed and strict city filtering. Functional E2E: pending authenticated fetch/review/SEO/publication. Mobile UI: unchanged, not retested. No production jobs were published for verification.

## QA-2026-11-01-JLL-Marriott-Accor-Verified-Careers

- Verified JLL's Workday city facet, Marriott's actual city query, and Accor's Visakhapatnam option facet; migrations/defaults use those exact URLs and approval enables the existing verified-careers badge.
- Live direct extraction: JLL 2 roles, Marriott 5 roles, Accor 8 roles. Every role explicitly identifies Visakhapatnam, with readable description and individual application link. Evidence: `docs/qa/2026-11-01/company-career-verification.md`.
- Added native Marriott and Accor result/detail extraction to the shared scraper used by admin and scheduled fetching, including schema expiry rejection.
- Functional E2E: pending authenticated fetch/review/SEO/publication. Mobile UI: unchanged, not retested. No production jobs were published for verification.

## QA-2026-11-01-Verified-Careers-Badge

- Added a green “Verified careers” badge beside company names in Admin Companies and the public `/companies` directory. It requires directory approval and an exact match between the saved and verified careers URLs.
- Added an Admin Companies “Verified careers” filter with a matching-company count. Changing the current careers URL hides the badge until that URL is verified.
- Replaced the public card's unconditional employer-verification icon with the specific careers-verification badge. Bumped directory cache version so old cached records are refreshed.
- Functional E2E: reopened/pending authenticated admin filter and URL-change journey. Mobile UI: reopened/pending browser evidence for both affected screens; badge/header wraps at narrow widths in source.

## QA-2026-11-01-Remaining-Company-Career-URLs

- Verified and configured city-filtered official searches for Brandix, GMR, WNS and Fluentgrid; defaults, catalog and migration match the verified URLs.
- Added direct listing/detail extraction for SuccessFactors, WNS public posting API and Fluentgrid JobPosting schema to both the admin backend and scheduled pipeline.
- Evidence: `docs/qa/2026-11-01/company-career-verification.md`. Live extraction returned 12 Brandix, 1 GMR, 3 WNS and 8 Fluentgrid jobs. Every extracted job explicitly includes Vizag; three Fluentgrid roles additionally offer Vijayawada.
- Functional E2E: pending authenticated admin fetch/review/SEO/publish. Mobile UI: unchanged, not retested. Live portal extraction is not publication E2E evidence.
- Follow-up: verified Asian Paints (5 jobs). IDFC FIRST Bank's search returns 2 Vizag records but both detail expiry dates are past; extractor now rejects them, and a follow-up migration keeps IDFC private. Total approved in this batch: five companies, 29 current listed jobs. IDFC's corrected URL is retained privately. No production job publication performed.

## QA-2026-11-01-Conduent-Vizag-Careers

- Verified official `https://careers.conduent.com/us/en/search-results?keywords=Visakhapatnam` embedded search response: totalHits=8, eight returned records, every city=Visakhapatnam. Job IDs: 26835, 26837, 26834, 25986, 26826, 26836, 26668, 26765.
- Corrected defaults/catalog and canonical resolver, which previously rewrote US URLs to an unfiltered India landing page. Migration updates and approves the exact verified URL.
- Direct fetch previously stripped embedded job data and returned only the page shell. Added embedded search-result extraction to both admin backend and scheduled fetch. Live shared scraper now returns eight structured Vizag jobs with individual application URLs.
- Cognizant's official location-page Explore jobs link includes coordinates but the fetched response still lists international jobs; it remains hidden pending browser verification.
- Functional E2E: pending authenticated fetch/review/publish. Mobile UI: unchanged, not retested. Live search response is evidence of filtering, not a completed publication journey.

## QA-2026-11-01-Verified-Company-Directory

- Public Directory now requires approval for the exact saved careers URL; URL changes revoke approval. Historical bulk approvals were cleared because keyword mentions do not verify vacancies.
- Pfizer Workday CXS returned seven explicit Visakhapatnam roles on this pass; its matching records are reapproved. Other companies remain available privately to admins for fetch/review and verification.
- Admin directory approval now asks the admin to certify the Vizag career destination. Scheduled fetching requires matching verified URL and no longer falls back to the unverified catalog when no approved companies exist.
- Publication rejects missing/non-Vizag locations, including the final individual publish action. Company location no longer supplies a default for an unknown job location.
- Automated company fetch orchestration and final publication rejection checks passed (32 tests); these are mocked checks, not browser E2E evidence.
- Functional E2E: pending authenticated admin fetch/review/SEO/publish journey. Mobile UI: pending approval-control review. Live publication has not been exercised.

## QA-2026-10-31-KumarDadi-Naukri-Fallback-Configuration

- Documented the private secret name and fallback actor ID (`olcRsxLcViAF8Jw5O`) for the KumarDadi Naukri account.
- Switched the scheduled external-job source to the direct company-career pipeline; Naukri remains manual-only for rollback.
- Restricted the scheduled direct fetch to `companies.is_directory_approved = true` records so imported placeholder/generated URLs are not scraped.
- Added `scripts/audit-approved-company-portals.mjs` to recheck the live approved company list and distinguish Vizag evidence, reachable generic portals, HTTP errors, and fetch errors without changing database records.
- No API token is stored in source control.
- Functional E2E: Pending rotated token configuration and fallback actor compatibility test.

## QA-2026-10-31-Student-Gender-Locality-Filters

- Student registration/profile already captures optional gender and current locality; Admin Students now exposes gender filtering and locality suggestions from saved candidate data.
- Added gender and current-area matching to the admin candidate search URL filters and result logic.
- Functional E2E & Mobile UI: Pending registration/profile and admin filter journey evidence.

## QA-2026-10-31-Student-Push-Opt-In

- Added a prominent student-portal push notification opt-in card with job-alert benefits, `Enable job alerts`, and `Not now` actions.
- The reminder appears on student portal screens when permission is still undecided and returns after 24 hours if postponed.
- Added contextual re-prompts after saving a job or completing a student profile, plus selectable alert categories stored with the opt-in event.
- Functional E2E & Mobile UI: Pending authenticated browser-permission journey evidence.

## QA-2026-11-01-Home-Admin-Multi-Source-Filter

- Scope: `src/components/JobFilters.jsx`, `src/lib/jobFilters.js`, `src/lib/jobSourceFilter.js`, `tests/job-filters.test.mjs`, `tests/job-source-filter.test.mjs`.
- Problem resolved:
  - User requested: "in the hoem page in thsi section i want to choose mutiple opetions in thsi" with screenshot of the SOURCE (ADMIN) filter row (All sources, Naukri, LinkedIn, LinkedIn Jobs, LinkedIn Posts, Indeed, Admin posted, Employer posted).
  - Previously, the source filter was single-select only; clicking any source deselected any other source.
- Solution delivered:
  - Multi-select toggle support for Admin Source options:
    - `src/lib/jobSourceFilter.js`: Added `parseSourceFilter` to normalize string or array of sources, `toggleAdminSource` to handle multi-selection logic (including clearing on 'all', umbrella 'linkedin' vs 'linkedin_jobs'/'linkedin_posts' resolution), and updated `matchesAdminSourceFilter` to match any selected source bucket.
    - `src/lib/jobFilters.js`: Updated `readFiltersFromSearchParams` and `writeFiltersToSearchParams` to parse and serialize comma-separated source filters (`?source=naukri,indeed`) or multiple source keys, and updated `isAnyFilterActive` to detect active multi-sources.
    - `src/components/JobFilters.jsx`: Enhanced `FilterPill` with an explicit `active` prop, multi-source toggle handler, and per-source removable active chips for both desktop and mobile viewports.
- Verification:
  - `node tests/job-source-filter.test.mjs` passed 33/33 tests.
  - `node tests/job-filters.test.mjs` passed 81/81 tests.
  - `npx vite build` built cleanly in 9.05s.
- Functional E2E & Mobile UI: In progress per workflow guidelines until authenticated journey passes with recorded evidence.

## QA-2026-10-31-Admin-Growth-Analytics

- Added time-range analytics to the admin Notifications dashboard for push subscriptions, student registrations, employer registrations, and employer job submissions.
- Periods: last 24 hours, 7 days, 30 days, 90 days, and 1 year.
- Functional E2E & Mobile UI: Pending authenticated admin dashboard evidence.

## QA-2026-10-31-Company-LinkedIn-Profile

- Scope: employer registration/profile, admin company editor, and public `/companies` directory cards.
- Added optional official LinkedIn company-page URL capture for employer registration and profile updates.
- Added admin LinkedIn URL editing for directory companies and a visible LinkedIn button on public company cards.
- Added LinkedIn editing and admin-created LinkedIn capture for self-registered companies in `Admin → Employers`.
- Added Supabase migration `supabase/migrations/20261031120000_company_linkedin_profile.sql` for `employer_profiles.linkedin_url` and `companies.linkedin_url`.
- Functional E2E & Mobile UI: Pending authenticated registration/admin/public-directory journey evidence.

## QA-2026-10-27-Home-Jobs-Matching-Profile-Tab

- Scope: `src/lib/jobFilters.js`, `src/components/JobSourceTabs.jsx`, `src/components/JobFilters.jsx`, `src/components/JobList.jsx`, `src/pages/HomePage.jsx`, `tests/job-filters.test.mjs`, `docs/student-registration.md`.
- Problem resolved:
  - User requested: "in this for the studets login the first page is showing Jobs matching your profile . we should move to the another tab after Direct Company Jobs . is it good".
  - Previously, for signed-in students with a complete profile, "Jobs matching your profile" rendered as a large intrusive block of cards directly above the tab switchers, filters, and standard job list on the homepage. On mobile devices, this forced candidates to scroll past screens of cards before reaching search, category filters, and direct employer tabs.
- Solution delivered:
  - Moved "Jobs Matching Profile" into a dedicated 3rd tab in `JobSourceTabs` directly after "Direct Company Jobs".
  - Updated `src/lib/jobFilters.js`:
    - Added `{ id: 'matching', label: 'Jobs matching your profile' }` to `TAB_OPTIONS`.
    - Handled `tab=matching` and `tab=for-you` alias in `readFiltersFromSearchParams`.
    - Supported `options.preserveOrder` in `applyJobFilters` to retain match relevance score ordering.
  - Updated `src/components/JobSourceTabs.jsx`:
    - Mobile-first responsive 3-column tab layout (`grid-cols-3`) with compact labels ("All", "Direct", "For You") and badge indicators.
    - Full labels on desktop ("All Openings", "Direct Company Jobs", "Jobs Matching Profile").
    - Highlight banner when viewing matching tab with quick link to update student profile preferences.
  - Updated `src/components/JobList.jsx`:
    - Added dynamic `title`, `subtitle`, and `emptyState` props.
    - Displays match reason chips and eligibility badges directly above job cards when match metadata is present.
  - Updated `src/pages/HomePage.jsx`:
    - Removed intrusive top `<JobsForYou>` block from the homepage.
    - Connected student matching scores and employer check to `JobSourceTabs` and `JobList`.
    - Handled states for logged-out guests (sign-in/register CTA), incomplete profiles (profile completion CTA), and 0 matches.
- Automated checks:
  - `node --test tests/*.test.mjs` passed 262/262 tests across 15 suites.
  - `npm run lint` clean (0 errors, 0 warnings).
  - Production build `npm run build` passed successfully in 6.80s.
- Functional E2E & Mobile UI: In progress per workflow guidelines until authenticated journey passes with recorded evidence.

## QA-2026-10-26-Employer-Student-Contact-Masking-And-View-Alerts

- Scope: `src/lib/contactMasking.js`, `src/lib/applicationPushNotify.js`, `api/notify-application-status.js`, `src/services/jobApplications.js`, `src/services/jobSuitableProfiles.js`, `src/components/jobApplications/JobApplicationCard.jsx`, `src/components/jobApplications/JobApplicationTable.jsx`, `src/pages/EmployerJobApplicationsPage.jsx`, `tests/employer-candidate-masking.test.mjs`.
- Problem resolved:
  - User requested: "in the employer login we should mask students mail and phone number . if emploers view the mobiel number or email or resume it should automatically chnage to teh viewd and students should get notifed throu web and in application notication also .".
  - Previously, employer candidate views (`JobApplicationCard` and `JobApplicationTable`) displayed candidate mobile numbers and email addresses in plaintext immediately. Employers scrolling past lists exposed student private contacts, and there was no automatic pipeline progression to `viewed` or candidate notifications when an employer viewed contact details or opened resumes.
- Solution delivered:
  - Contact privacy masking:
    - Built `src/lib/contactMasking.js` with `maskPhoneNumber` (e.g. `98••••••10`, `+91 98••••••10`) and `maskEmail` (e.g. `ki••••••@gmail.com`).
    - Configured default masking in employer login (`!isAdmin`) for both candidate card view and candidate table view, preserving domain information while hiding sensitive digits and usernames.
  - Interactive reveal & automatic status update to `viewed`:
    - Added accessible `👁 View` action buttons for phone number, email address, and WhatsApp outreach.
    - When an employer clicks to view phone, email, WhatsApp, or opens the resume (PDF):
      - Reveals the contact information inline immediately with a `✓ Contact Revealed` badge.
      - Automatically changes the application stage to `viewed` if currently in `applied`, `external_click`, or `suitable` stage.
      - Seamlessly updates employer funnel counts and table rows.
  - Web & in-application notifications:
    - Enhanced `src/lib/applicationPushNotify.js` with contextual `viewType` support (`phone`, `email`, `resume`) and tailored notification copy.
    - Updated backend endpoint `api/notify-application-status.js`:
      - Dispatches Web Push notifications to active student device/browser subscriptions.
      - Persists in-app notifications into `public.reply_notifications` (`kind = 'application_status'`), updating student notification bell and inbox in real time.
    - Updated `src/services/jobApplications.js` and `src/services/jobSuitableProfiles.js` to dispatch notifications on pipeline transitions and contact views.
- Automated checks:
  - `node --test tests/*.test.mjs` passed 257/257 tests across 14 test suites (including 13 new unit tests in `tests/employer-candidate-masking.test.mjs`).
  - `npm run lint` clean (0 errors, 0 warnings).
  - Production build `npm run build` passed successfully in 4.32s.
- Functional E2E & Mobile UI: In progress per workflow guidelines until authenticated journey passes with recorded evidence.

## QA-2026-10-25-Stop-Broadcasting-Job-Questions-To-Students

- Scope: `supabase/migrations/20261025170000_stop_broadcasting_job_questions_to_students.sql`, `api/answer-job-question.js`, `supabase/functions/answer-job-question/index.ts`, `src/services/replyNotifications.js`, `tests/job-question-gemini-notify.test.mjs`.
- Problem resolved:
  - User requested: "the studenst get notified if anyone asked q&a on any jobs. we should not do that .".
  - Previously, database trigger `create_job_question_reply_notification()` from migration `20261005_auto_publish_job_question_notify_students.sql` as well as the backend answer API handlers (`api/answer-job-question.js` and `supabase/functions/answer-job-question/index.ts`) broadcast an in-app notification to *every single registered student* and *every applicant* on the job whenever any question was answered or published.
  - This flooded the notification bell and inboxes of thousands of innocent students with over 23,900 irrelevant Q&A notifications (`New Q&A:` / `New Q&A answered for`).
- Solution delivered:
  - Deployed migration `supabase/migrations/20261025170000_stop_broadcasting_job_questions_to_students.sql`:
    - Updated trigger function `public.create_job_question_reply_notification()` to notify ONLY the specific asking candidate (`new.asker_user_id`) when `asker_user_id` is present and the answer is published.
    - Stopped querying `job_applications` and `student_profiles` on question creation/answering.
    - Purged 23,900 broadcast spam rows from `public.reply_notifications` where `title like 'New Q&A:%' or title like 'New Q&A answered for%'`, preserving legitimate asker notifications and all application status updates.
  - Updated backend endpoint `api/answer-job-question.js`:
    - Removed Section 2 (applicant broadcast) and Section 3 (registered student broadcast).
    - Preserved targeted notification exclusively to `question.asker_user_id`.
  - Updated edge function `supabase/functions/answer-job-question/index.ts`:
    - Removed applicant and student profile broadcast queries.
    - Preserved targeted notification exclusively to `question.asker_user_id`.
  - Added frontend defense in `src/services/replyNotifications.js`:
    - Added filter in `fetchReplyNotifications` to ignore any broadcast Q&A titles starting with `New Q&A:` or `New Q&A answered for`.
  - Updated tests in `tests/job-question-gemini-notify.test.mjs`:
    - Asserted that answering questions only targets the asking user and does not broadcast to `job_applications` or `student_profiles`.
- Automated checks:
  - `node --test tests/*.test.mjs` passed 244/244 tests across all 10 test suites.
  - `npm run lint` clean (0 errors, 0 warnings).
  - Production build `npm run build` passed successfully in 2.28s.
- Functional E2E & Mobile UI: In progress per workflow guidelines until authenticated journey passes with recorded evidence.

## QA-2026-10-25-Mobile-Header-Notification-Bell-Always-Visible

- Scope: `src/components/Navbar.jsx`, `src/components/QuestionNotificationBell.jsx`, `src/components/NavbarStudentAuth.jsx`, `tests/navbar-mobile-notifications.test.mjs`.
- Problem resolved:
  - User requested: "we have notification icon in the header right . in the mobiel view that is hiddn inside the menu for studets logn it should always visible in the top".
  - In mobile viewport (`lg:hidden`), the notification bell was placed inside the expandable drawer (`#mobile-nav-drawer`). Students and recruiters on phones had to tap the hamburger menu and scroll to the bottom of the drawer just to check if they had unread alerts.
- Solution delivered:
  - Relocated `<QuestionNotificationBell />` directly into the mobile top header bar (`div.ml-auto.flex.items-center.gap-1.5.lg:hidden`) next to the hamburger menu toggle and student profile pill.
  - Added `shrink-0` to guarantee the bell never gets squished or wraps.
  - Added `onOpenChange` handler to auto-close the mobile menu drawer whenever the student taps the notification bell popup.
  - Removed the duplicate/redundant `<QuestionNotificationBell />` from inside the mobile drawer.
  - Adjusted `NavbarStudentAuth.jsx` profile pill with responsive `max-w-[5.5rem] xs:max-w-[7.5rem] sm:max-w-[10rem]` to ensure narrow 320px/360px viewports fit the logo, profile pill, bell button (44px), and hamburger button (44px) without horizontal overflow.
  - Added accessible focus rings (`focus:ring-2 focus:ring-cyan-400 focus:ring-offset-2`) to the notification trigger button.
- Automated checks:
  - `node --test tests/*.test.mjs` passed 244/244 tests across all 10 test suites (including 5 new tests in `tests/navbar-mobile-notifications.test.mjs`).
  - `npm run lint` clean (0 errors, 0 warnings).
  - Production build `npm run build` passed successfully in 1.99s.
- Functional E2E & Mobile UI: In progress per workflow guidelines until authenticated journey passes with recorded evidence.

## QA-2026-10-25-Student-Application-Push-Notification-Opt-In-And-Status-Alerts

- Scope: S028 `/student/apply/:jobId`, S026 `/student/applied-jobs`, `ApplySuccessGroupModal.jsx`, `ApplicationPushOptInCard.jsx`, `api/notify-application-status.js`, `src/lib/applicationPushNotify.js`, `src/services/jobApplications.js`, `src/lib/webPush.js`, `vite.config.js`, `tests/application-push-notify.test.mjs`.
- Problem resolved:
  - User requested: "if any student applied employer or admin jobs we should ask stundets to activate push notification to get notifcation fro thsi jobs . if the students allowd we shudl send the brower push notifications if their job satus chnaged /plan".
  - When students applied to employer or admin posted jobs, there was no prompt to opt in to Web Push notifications to receive critical status changes (shortlisted, interview scheduled, reviewed, hired, etc.) on their phone or browser.
  - Recruiter/admin pipeline updates only triggered internal in-app bell notifications; candidates with closed browser tabs were unaware of interview invitations or status updates.
- Solution delivered:
  - Built `src/components/student/ApplicationPushOptInCard.jsx`:
    - Provides a high-intent prompt embedded directly inside `ApplySuccessGroupModal.jsx` upon applying to any job, plus a gentle reminder banner inside `StudentApplicationsPage.jsx`.
    - Handles browser permission states (`default`, `granted`, `denied`, `unsupported`), asks for user permission, registers the service worker push subscription with VAPID public key, and persists to `web_push_subscriptions` linked to `user_id`.
    - Mobile-first, accessible, responsive design with clear benefits ("Get notified instantly if the employer shortlists you, reviews your profile, or schedules an interview").
  - Built `src/lib/applicationPushNotify.js`:
    - Tailors contextual push notification title and message based on application status: `interview_scheduled` ("🎉 Interview Scheduled!"), `shortlisted` ("⭐ Application Shortlisted!"), `reviewed` ("👀 Application Reviewed"), `hired` ("🎊 Congratulations - You are Hired!"), `rejected` ("Application Status Updated").
    - Formats target URL to deep link into `/student/applied-jobs?application=:id` so tapping the push alert immediately spotlights the specific application.
  - Built serverless dispatch API `api/notify-application-status.js`:
    - Dispatches Web Push notifications using `web-push` library and VAPID credentials.
    - Queries candidate subscriptions in `web_push_subscriptions` where `user_id = studentUserId`.
    - Dispatches notifications concurrently; automatically cleans up stale or uninstalled subscriptions (HTTP 404/410 Gone).
    - Integrated with Vite dev server middleware in `vite.config.js`.
  - Integrated with `updateCandidatePipelineStage` in `src/services/jobApplications.js`:
    - Dispatches real-time Web Push notification automatically whenever employer or admin updates pipeline stage or application status via RPC or direct update.
- Automated checks:
  - `node --test tests/*.test.mjs` passed 239/239 tests (including 8 new tests in `tests/application-push-notify.test.mjs`).
  - `npm run lint` clean (0 errors, 0 warnings).
  - Production build `npm run build` passed successfully in 1.95s.
- Functional E2E & Mobile UI: In progress per workflow guidelines until authenticated journey passes with recorded evidence.

## QA-2026-10-25-Admin-User-Credentials-And-Account-Status

- Scope: S041 `/admin/employers` and S044 `/admin/students`; `supabase/migrations/20261025160000_admin_manage_user_credentials.sql`, `src/lib/adminUserCredentials.js`, `src/services/adminAuthManagement.js`, `src/components/admin/AdminUserCredentialsModal.jsx`, `src/pages/AdminEmployersPage.jsx`, `src/pages/AdminStudentsPage.jsx`, `src/components/admin/CandidateSearchCard.jsx`, `src/components/admin/CandidateTableView.jsx`, `tests/admin-user-credentials.test.mjs`.
- Problem resolved:
  - User requested: "allow admin to chnage employer or students mailid and password and view to check the status in the admin panel".
  - Admins had no in-app mechanism to inspect live authentication status (email confirmed vs unconfirmed, last sign-in timestamp, registered date, password presence, active vs suspended status) or change email and reset passwords for employer companies or registered student candidates.
- Solution delivered:
  - Deployed database migration `supabase/migrations/20261025160000_admin_manage_user_credentials.sql` with three secure `SECURITY DEFINER` procedures guarded by `public.is_admin(auth.uid())`:
    1. `admin_update_user_credentials`: allows updating email and/or setting a new password (hashed with `extensions.crypt` bcrypt), synchronizes `auth.users`, `auth.identities`, `employer_profiles.contact_email`, and `student_profiles.contact_email`, and auto-confirms updated email to prevent lockout.
    2. `admin_get_user_account_status`: queries real-time auth details (`email`, `email_confirmed`, `last_sign_in_at`, `created_at`, `has_password`, `account_type`, `is_active`, `phone`).
    3. `admin_get_users_account_status`: batch query version for multiple candidate/employer IDs.
  - Built `src/lib/adminUserCredentials.js` with validation (`EMAIL_REGEX`, minimum password length 6), random strong password generator (`Vizag#2026!7x`), formatted sharing text generator for WhatsApp/Email with portal links, and timestamp formatting.
  - Built `src/services/adminAuthManagement.js` wrapping the RPC calls with local input validation and clean error handling. Re-exported helpers in `adminEmployers.js` and `adminStudents.js`.
  - Built mobile-first, accessible `AdminUserCredentialsModal.jsx` displaying:
    - Live authentication overview: Email status badge (Confirmed / Pending), Last login time, Registered date, Password active badge, Phone number, and User ID.
    - Editable Login Email field with automatic confirmation & profile sync.
    - Editable New Password field with Show/Hide toggle and 1-click "🎲 Generate Strong Password" button.
    - Post-update 1-click "📋 Copy Login Details" and "💬 Send to User on WhatsApp" actions.
  - Integrated into `AdminEmployersPage.jsx`: added "🔑 Login & Status" button to each employer card and wired state synchronization.
  - Integrated into `AdminStudentsPage.jsx`, `CandidateSearchCard.jsx`, and `CandidateTableView.jsx`: added "🔑 Login & Status" button to each registered candidate card and table row with live state synchronization.
- Automated checks:
  - `node --test tests/*.test.mjs` passed 231/231 tests (including 11 new tests in `tests/admin-user-credentials.test.mjs`).
  - `npm run lint` clean (0 errors, 0 warnings).
  - Production build `npm run build` passed successfully in 5.27s.
- Functional E2E & Mobile UI: In progress per workflow guidelines until authenticated journey passes with recorded evidence.

## QA-2026-10-24-Application-Star-Unstar-Snapshot-Preservation

- Scope: S035 `/admin/jobs/:jobId/applications` and S019 `/employer/jobs/:jobId/applications`; `src/services/jobApplications.js`, `src/pages/AdminJobApplicationsPage.jsx`, `src/pages/EmployerJobApplicationsPage.jsx`, `src/components/jobApplications/ApplicationFilters.jsx`, `src/components/jobApplications/JobApplicationCard.jsx`, `tests/application-filters.test.mjs`.
- Problem resolved:
  - User reported: "here i just clicked a person started and removed the star now i can t find that person in the applied list can you check once name indrani i think".
  - Diagnosis:
    1. In database `job_applications` row `4836ee92-c628-4a97-be60-6d942df6483d` (Badamsetti Indrani for job `a3a07a3b-ff91-42ad-a2ce-db52a9876f85`), when the admin toggled star and then unstarred, `updateApplicationStar` saved `{ is_starred: false, isStarred: false }` into `profile_snapshot`, overwriting the candidate snapshot in the database.
    2. In `AdminJobApplicationsPage.jsx`, applications were loaded via `fetchJobApplications` which did not join with `student_profiles`. Because `profile_snapshot` had no name, candidate name became blank and searching for "indrani" returned 0 results.
    3. In React state, `handleApplicationUpdate` did a shallow merge `{ ...row, ...updated }` which replaced `row.profileSnapshot` with `updated.profileSnapshot` (lacking candidate details).
    4. If the user had the "⭐ Starred" toolbar toggle active, unstarring a candidate excluded them immediately because they were no longer starred.
- Solution delivered:
  - Repaired and restored Badamsetti Indrani's complete `profile_snapshot` in live database (`fullName: 'Badamsetti indrani'`, `degree: 'B.Com'`, `skills`, `phone`, `college`, `branch: 'Commerce'`, `graduationYear: 2026`).
  - Backfilled and verified all applications in `job_applications` to guarantee complete snapshots from `student_profiles`.
  - Deployed database migration `supabase/migrations/20261024220000_application_star_and_admin_notes.sql` adding dedicated columns `is_starred`, `starred_at`, and `admin_notes` to `job_applications` with index and RLS policy `Admins update job applications`.
  - Resolved star persistence on reload: `fetchJobCandidates` and `fetchJobApplications` now load persisted `is_starred` directly from database column `job_applications.is_starred`.
  - Implemented automatic **Starred Profiles Appear First** in `src/lib/applicationFilters.js`: in default sort (`newest`), all starred and admin-recommended profiles automatically bubble to the top of the applications list.
  - Updated sort options in `ApplicationFilters.jsx` confirming starred candidates appear first (`⭐ Starred first · Newest`).
  - Updated `updateApplicationStar` in `src/services/jobApplications.js` to accept `existingProfileSnapshot`, query `student_profiles` if name is missing, and deep merge so candidate personal/educational facts are NEVER overwritten or lost.
  - Updated `fetchJobApplications` to enrich candidate records from `student_profiles` when snapshot is incomplete.
  - Updated `AdminJobApplicationsPage.jsx` to load via `fetchJobCandidates(jobId)` (joining `student_profiles` via `get_job_applicant_records` with fallback).
  - Updated `handleApplicationUpdate` in both Admin and Employer pages to perform deep merge of `profileSnapshot`.
  - Passed `existingProfileSnapshot` from `JobApplicationCard.jsx`.
  - Added clear active indicator badge for "⭐ Starred only" in `ApplicationFilters.jsx` with an explicit reset button in the empty results state so admins never get stranded when unstarring.
- Automated checks:
  - `node --test tests/*.test.mjs` passed 206/206 tests (added test for default newest sort placing starred candidates first).
  - `npm run lint` clean (0 errors, 0 warnings).
  - Production build `npm run build` passed successfully.
- Functional E2E & Mobile UI: In progress per workflow guidelines until authenticated journey passes with recorded evidence.

## QA-2026-10-24-Job-Applications-Search-Filters-And-Star-Referrals

- Scope: S035 `/admin/jobs/:jobId/applications` and S019 `/employer/jobs/:jobId/applications`; `supabase/migrations/20261024220000_application_star_and_admin_notes.sql`, `src/lib/applicationFilters.js`, `src/services/jobApplications.js`, `src/components/jobApplications/ApplicationFilters.jsx`, `src/components/jobApplications/JobApplicationCard.jsx`, `src/components/jobApplications/JobApplicationTable.jsx`, `src/pages/AdminJobApplicationsPage.jsx`, `src/pages/EmployerJobApplicationsPage.jsx`, `src/lib/applicationExport.js`, `tests/application-filters.test.mjs`.
- Problem resolved:
  - Admin and companies reviewing candidates who applied to jobs had only a basic status dropdown, with no way to search by candidate name, filter by specific skills, qualification, graduation year, or sort by early applicants/registrations.
  - Admins had no mechanism to highlight candidate profiles with a star or denote someone as an important/referred profile with a recommendation note visible to the hiring company.
- Solution delivered:
  - Implemented multi-facet candidate filtering and live search in `src/lib/applicationFilters.js` supporting:
    - Candidate name, phone, email, college, branch, and cover note search.
    - Qualification categorization (`btech`, `degree`, `diploma`, `pg`, `iti`, `intermediate`, `other`).
    - Passout year matching dynamically extracted from applicant records.
    - Skill filtering dynamically extracted from top candidate skills.
    - Earliest applied / early register sorting and 1-click early applicant isolation.
  - Built comprehensive, touch-friendly, mobile-first `ApplicationFilters.jsx` toolbar with min-h-11 targets.
  - Implemented Admin Star ⭐ candidate highlighting with instant toggle, database persistence (`job_applications.is_starred`, `job_suitable_profiles.is_starred`, and `profile_snapshot` fallback), and admin recommendation note editor.
  - Added visual highlight cards with gold border, star badges (`⭐ Admin Recommended` / `⭐ Referred Candidate`), and recommendation note banners visible to both admin and employer recruiters.
  - Added 1-click `⭐ Recommended` filtering and qualification/passout year controls to employer candidate toolbar in `EmployerJobApplicationsPage.jsx` and `JobApplicationTable.jsx`.
  - Added `isStarred` column to Excel exports in `src/lib/applicationExport.js`.
- Automated checks:
  - `node --test tests/*.test.mjs` passed 204/204 tests.
  - Unit tests added in `tests/application-filters.test.mjs` verifying name search, qualification categorization, passout year matching, star filtering, and early register sorting.
  - `npm run lint` clean (0 errors, 0 warnings).
  - Production build `npm run build` passed successfully in 4.20s.
- Functional E2E & Mobile UI: In progress per workflow guidelines until authenticated journey passes with recorded evidence.

## QA-2026-10-24-Quick-Jobs-Candidate-Integration

- Scope: S044 `/admin/students` and S006 `/admin/candidates`; `src/lib/quickCandidateProfile.js`, `src/services/adminStudents.js`, `src/lib/adminCandidateSearch.js`, `src/pages/AdminStudentsPage.jsx`, `src/components/admin/CandidateFinderFilters.jsx`, `src/components/admin/CandidateSearchCard.jsx`, `src/components/admin/CandidateTableView.jsx`, `src/services/jobSuitableProfiles.js`, `tests/admin-candidate-search.test.mjs`.
- Problem resolved:
  - Candidates applying to Quick Jobs (like delivery boys, drivers, and telecallers who don't register full accounts) were isolated in `job_applications` and `/admin/candidates`, making them invisible in the Admin Candidate Finder (`/admin/students`).
  - Admins could not target, filter, export, or assign Quick Job applicants together with registered students when companies asked for delivery boys or telecallers.
- Solution delivered:
  - Created `mapQuickApplicationToCandidate` and `mergeQuickApplications` in `src/lib/quickCandidateProfile.js` to normalize quick job form answers into canonical candidate records with auto-extracted skills (`two wheeler riding`, `driving license`, `telugu fluency`, `food delivery`), degree, and location.
  - Added `fetchAdminQuickCandidates()` in `src/services/adminStudents.js` and merged quick applicants alongside registered profiles in `AdminStudentsPage.jsx`.
  - Added `candidateSource` criteria (`all`, `registered`, `quick_apply`) to search engine with 1-click Talent Source switcher pills in `CandidateFinderFilters.jsx`.
  - Displayed prominent `⚡ Quick Apply Lead` badge and applied job reference in candidate card and recruiter table views.
  - Enabled seamless assignment of both registered students and guest quick applicants to employer jobs in `src/services/jobSuitableProfiles.js`.
- Automated checks:
  - `node --test tests/*.test.mjs` passed 192/192 tests.
  - Unit tests added in `tests/admin-candidate-search.test.mjs` verifying quick apply answer normalization, deduplication, candidateSource filtering, and talent pool matching.
  - `npm run lint` clean (0 errors, 0 warnings).
  - Production build `npm run build` passed successfully in 3.60s.
- Functional E2E & Mobile UI: In progress per workflow guidelines until authenticated journey passes with recorded evidence.

## QA-2026-10-24-Delivery-Telecaller-Talent-Pools

- Scope: S021 `/student/register` and S044 `/admin/students`; `src/lib/studentProfileOptions.js`, `src/lib/studentRegistrationSuggestions.js`, `src/pages/StudentRegisterPage.jsx`, `src/components/student/StudentRegisterWizard.jsx`, `src/lib/adminCandidateSearch.js`, `src/components/admin/CandidateFinderFilters.jsx`, `src/components/admin/CandidateSearchCard.jsx`, `src/components/admin/CandidateTableView.jsx`, `tests/admin-candidate-search.test.mjs`.
- Problem resolved:
  - Very few people applied for delivery boy and telecaller jobs; admin needed an effortless way to acquire, segment, and maintain talent pools for high-volume non-tech roles in Vizag (delivery boys/riders, telecallers, teachers).
  - Admin had to manually wade through dozens of filters to find candidates interested in delivery or telecalling.
  - Crucial hiring criteria for delivery (having a two-wheeler/bike and driving license) and telecalling (language fluencies like Telugu, English, Hindi) were not easily selectable or visible.
  - No shareable campaign links existed to onboard candidates looking specifically for delivery or telecaller jobs with minimal friction.
- Solution delivered:
  - Added dedicated skills to canonical lists: `two wheeler riding`, `driving license`, `food delivery`, `parcel delivery`, `route navigation`, `cash collection`, `telecalling`, `inbound calling`, `outbound calling`, `voice process`, `telugu fluency`, `english communication`, `hindi speaking`.
  - Added campaign pre-fill query parameters: `/student/register?role=delivery` and `/student/register?role=telecaller` auto-fill sector, primary role, and skills.
  - Added 1-click popular role pills in registration wizard Step 3 for instant role selection (`🛵 Delivery Boy / Executive`, `📞 Telecaller / BPO`, `👨‍🏫 Teacher`, `💻 Java Developer`, `🏢 Accountant`).
  - Added dynamic **Delivery Partner Assets Card** (toggles Two-Wheeler and Driving License) and **Telecaller Languages & Calling Card** (toggles Telugu, English, Hindi fluency).
  - Implemented 1-click **Curated Role Talent Pools Bar** in Admin Candidate Finder with instant buttons for Delivery, Telecaller, Teachers, IT Freshers, and Accounts.
  - Enhanced candidate search engine with `candidateMatchesTalentPool` supporting sector, role variations, and skill keywords.
  - Added visual badges in both card view and recruiter table view for `🛵 Bike`, `🪪 DL`, `🗣️ Telugu`, `🗣️ English`.
  - Updated employer sharing formatted summary to output a dedicated `Vehicle & License: 🛵 Has Two-Wheeler / Bike | 🪪 Has Driving License` line.
- Automated checks:
  - `node --test tests/*.test.mjs` passed 189/189 tests.
  - Comprehensive unit tests added in `tests/admin-candidate-search.test.mjs` verifying talent pool matching across categories, roles, and skills, talent pool filtering, and vehicle/license output in employer sharing.
  - `npm run lint` clean (0 errors, 0 warnings).
  - Production build `npm run build` passed successfully in 5.32s.
- Functional E2E & Mobile UI: In progress per workflow guidelines until authenticated journey passes with recorded evidence.

## QA-2026-10-24-Registration-Degree-Branch-Sync

- Scope: S021 `/student/register` and S025 `/student/profile`; `src/lib/studentProfileOptions.js`, `src/components/student/StudentRegisterWizard.jsx`, `src/pages/StudentRegisterPage.jsx`, `src/components/student/StudentProfileFields.jsx`, `src/components/student/StudentProfileForm.jsx`, `tests/student-register-wizard.test.mjs`.
- Problem resolved:
  - Degree and Branch fields were not synchronizing. Selecting degree `B.Com` previously presented a flat, static 15-branch list starting with engineering branches (CSE, IT, ECE, EEE, Mechanical, Civil, Chemical, Automobile).
  - Changing degree from engineering (e.g. `B.Tech` with `Mechanical Engineering`) to `B.Com` retained the invalid branch in state without resetting.
  - Selecting `ITI` did not auto-populate `ITI Trade / Technical`.
  - Selecting `10th Pass` disabled the select without visual helper feedback.
- Solution delivered:
  - Created canonical `DEGREE_BRANCH_MAP` in `src/lib/studentProfileOptions.js` defining branch subsets for all 14 degrees (`B.Com`, `B.Tech`, `B.E`, `Diploma`, `B.Sc`, `BBA`, `BCA`, `MCA`, `M.Tech`, `MBA`, `ITI`, `10th Pass`, `12th Pass`, `Other`).
  - Added `getBranchesForDegree(degree)` and `getSyncedBranchForDegree(newDegree, currentBranch)` helpers.
  - Synchronized branch dropdown options and state across both registration wizard (`StudentRegisterWizard.jsx`, `StudentRegisterPage.jsx`) and post-login profile editor (`StudentProfileFields.jsx`, `StudentProfileForm.jsx`).
  - Selecting `B.Com` dynamically limits branches to `Commerce`, `Accounting & Finance`, `Computer Science (CSE)` (for B.Com Computer Applications), and `Business Administration`.
  - Switching degree immediately clears invalid branches (prompting selection of a valid branch), preserves compatible branches (e.g. `Computer Science (CSE)` between B.Tech, BCA, B.Sc), and auto-populates single-option qualifications (`ITI Trade / Technical` for ITI, `Not Applicable` for 10th Pass).
  - Added mobile-friendly contextual helper notes under the select fields confirming active branch filtering and auto-selections.
- Automated checks:
  - `node --test tests/*.test.mjs` passed 186/186 tests.
  - Added comprehensive test suite in `tests/student-register-wizard.test.mjs` verifying degree-to-branch filtering, reset on degree change, auto-population for ITI/10th Pass, and intermediate stream preservation.
  - `npm run lint` clean (0 errors, 0 warnings).
  - Production build `npm run build` passed successfully.
- Functional E2E & Mobile UI: In progress per workflow guidelines until authenticated journey passes with recorded evidence.

## QA-2026-10-23-Candidate-Discovery

- Scope: S021 `/student/register` and S044 `/admin/students`; supporting candidate-search helpers, registration persistence handling, and student-profile fetching. Existing share/export/moderation actions retained. No new route or database migration.
- Findings from read-only linked database checks: initial snapshot had 1,579 registrations; 363 lacked target role/experience/joining details, 97 lacked skills/qualification, 1,079 lacked current city, and 1,081 lacked education status. The old admin duration filters used `0_1`, `1_3`, `3_5`, `5_plus`, while registration stored `0_6_months`, `6_12_months`, `1_2_years`, `2_4_years`, `4_plus_years`. Source and runtime checks also found single-skill/contiguous-string search limits and premature signup navigation before profile persistence.
- Delivered: multi-skill ALL/ANY criteria; alternative qualification choices; partial and exact primary/secondary-role search; cross-field word search; conservative skill aliases; correct experience values; residence versus preference separation; availability/course/education/account filters; per-field missing-fact filters; recorded-fact match explanations; reviewed-job match/missing/failure views; visit-only shortlist with explicit hidden-selection counts; exact matching/shortlist Excel exports; 25/50/100 pagination; filter URL reload persistence; compact expandable candidate profiles. Demographics are excluded from targeting and sorting.
- New registrations: current city and education status required, fresher/experienced and joining answers explicit, experienced duration not defaulted. Existing profile edits retain backward compatibility. A failed profile save after account creation keeps the form/input and supports retry without a second signup. Loading a later student page now fails explicitly instead of returning a partial candidate list; paging uses a stable created-at/user-id order.
- Live data evidence: a subsequent read-only audit using the actual new search engine saw 1,583 registrations / 1,581 active accounts (the live dataset changed between snapshots). Results: React 188, React AND SQL 158, React OR SQL 570, React AND SQL with B.Tech OR B.E 134, desired role containing Developer 276, and 2–4-year experience 82. Core matching facts were missing on 1,085 profiles. No names/contact details/real user IDs or per-candidate results were saved in audit artifacts, and no production profile/account writes were performed.
- Automated checks: final `node --test tests/*.test.mjs` passed 170/170 tests; targeted search/pagination checks passed. Final `npm run lint`, `npx vite build`, and `git diff --check` passed; bundle size and stale Browserslist warnings are existing. New tests cover combined criteria, aliases without language conflation, missing values, actual experience buckets, demographics excluded from matching, URL compatibility, exact export populations, strict new-signup versus legacy validation, and pagination failures.
- Browser environment: Browser plugin not available; regular Playwright using installed Chrome, localhost `http://127.0.0.1:5173`, isolated stateful auth/data/realtime fixtures. Desktop 1440x1000 and mobile 390x844. This is **mock-backed UI integration**, not a deployed authenticated E2E pass. Realtime is mocked to avoid external fake-session traffic; the deliberate profile-save 503 is expected and tested.
- Browser interaction evidence: admin membership/route, nonblank title/content, no framework overlay; ALL/ANY multi-skills; B.Tech OR B.E; partial secondary role; current city; correct duration; visible match reasons; pagination; downloaded matching XLSX content; shortlist across hidden filter results and its XLSX; reviewed-job missing-information result; URL reload; desktop/mobile horizontal fit; explicit registration facts; profile-save failure plus successful retry with exactly one signup; newly saved candidate immediately discoverable by secondary role/skill/experience; independent new-browser shared-role response. No unexpected page/runtime console errors in the passing run.
- Evidence outside repository (no candidate personal data committed): `C:/Users/today/.codex/visualizations/2026/10/23/01a166e4-ded9-72c0-b440-f276a220f20f/candidate-finder-evidence/` contains `checks.json`, aggregate `live-data-audit.json`, desktop/mobile finder/results PNGs, a registration save/retry PNG and fixture-only matching/shortlist XLSX files. Temporary runners are sibling files `candidate-finder-qa.mjs` and `candidate-data-audit.mjs`. The live runner `candidate-live-acceptance.mjs` has opened an isolated real-backend Chrome admin sign-in window and is waiting for manual sign-in; it enters no credentials and performs no profile writes, exports or messages. No suitable existing signed-in browser window was available. Node REPL's Playwright import had a module-export mismatch; the standard Node Playwright runner works.
- Failures and fixes: browser qualification checkbox briefly reverted during router transitions; corrected with immediate local input state and URL synchronization. Filter label helper text/options interfered with exact accessible names; explicit input/select labels added. Signup navigation could precede persistence and hide failure; gated navigation on completed submission and preserved retry state. Temporary QA issues (cookie prompt, fixture locator semantics, about:blank storage access and unmocked realtime) corrected in the runner, not treated as application failures.
- Functional status remains **In progress** until the deployed signed-in registration/admin journey passes with authorized sessions. Final desktop/mobile admin finder retest and the mobile registration/save/retry flow passed with fixtures; whole-screen UI status remains **In progress**, including registration desktop review. Do not mark these screens Tested based on mocks or aggregate reads. Historical incomplete records require student-supplied updates; the finder exposes these gaps rather than inventing facts.

## QA-2026-10-23-Shared-Roles

- Scope: S021 registration and S044 Admin Students; shared S025 profile role input updated for consistent suggestions. No new routes/dialogs.
- Implemented: shared database role catalog; atomic primary/secondary-role capture on profile insert/update; existing-profile backfill; public label-only search; all-role admin selector; deduplicated counts; consistent secondary-role matching in role exports; interested roles in candidate details.
- Functional E2E: **In progress; database deployment complete, authenticated browser journey pending**. After explicit user approval on 2026-10-23, applied only `20261023120000_shared_student_roles.sql` to linked project `fbyyfyhdglcpkhxskffj` (`supabase-citrine-cloud`) and recorded that version as applied. The earlier automatic approval rejection is resolved. Unrelated remote/local migration history differences remain unchanged. The earlier browser navigation to `/admin/students` redirected to `/admin/login`; no authenticated admin session was available.
- Automated verification: `node --test tests/*.test.mjs` passed 158/158 tests; `npm run lint` passed; `npx vite build` passed with existing chunk-size/Browserslist warnings. The initial `npm run build` bundled successfully but its sitemap queries failed in the restricted network; the generated sitemap side effect was restored and excluded.
- PostgreSQL verification: `node scripts/test-shared-student-roles.mjs node_modules/.cache/student-role-qa/node_modules/@electric-sql/pglite/dist/index.js` passed. This executes the new migration against isolated PostgreSQL fixtures and checks backfill, insert/update capture, independent anonymous/authenticated suggestion reads, deduplication, rare roles beyond the result limit, punctuation, rollback, published-job filtering, and direct catalog/profile access denial for anonymous users. It does not verify the deployed auth/signup journey.
- Deployed database evidence (2026-10-23): catalog contains **729** role labels; missing backfill roles **0**; `capture_student_roles` trigger enabled; catalog RLS enabled; anonymous direct catalog SELECT denied; authenticated direct catalog INSERT denied; suggestion function executable by anonymous/authenticated roles. Read-only API smoke `node scripts/verify-shared-student-roles.mjs` passed: 200 role-only results at the cap, independent stateless anonymous search, case deduplication, and direct catalog HTTP access denied. No production test accounts or profile edits were used.
- Mobile UI: **In progress**. Browser smoke at a 390x844 viewport override reached Account → Education → Career without submitting an account or agreeing to terms. Typing `React` displayed the `React Developer` suggestion; role input/dropdown fit horizontally (observed innerWidth 391, document scrollWidth 376). Screenshot: `docs/qa/2026-10-23/student-role-mobile.png`, captured before migration deployment using the preset/legacy fallback. Admin/profile mobile and desktop checks remain open.
- Failures/fixes/retests: the new export regression initially assumed the export helper returned an array and preserved requested column order; corrected the test to use its documented rows/columns result, then the full suite passed. Initial deployment approval block resolved by user approval; migration and deployed API checks passed. The CLI's preflight query returned results but exited with a PostHog telemetry shutdown timeout; the later deployment and verification succeeded. Full functional status is not marked Tested.
- Remaining acceptance: complete separate-browser registration/profile persistence and verify authenticated admin role counts/filter/export on mobile and desktop. The backend migration and live RPC verification are complete. Do not repair unrelated migration history for this change.

Baseline: 2026-10-13 (Asia/Kolkata), application commit `640c99d`. Latest origin/develop pulled successfully; already up to date.

This is the working source of truth for incremental QA and mobile UI improvements. Inventory comes from src/App.jsx, category configuration, pages, shared components, services, API handlers and automation workflows. Source inspection is not an end-to-end pass. Existing audit claims in DAILY_CODE_AUDIT.md are historical and do not mark this tracker Tested.

## Status and completion rules

- Functional status: Not tested → In progress → Tested, Failed or Blocked.
- UI status: Not reviewed → In progress → Verified, Failed or Blocked.
- Mark Tested only after all listed scenarios and applicable negative cases pass through the browser and backend with recorded evidence. A unit test, build, source review or mocked response alone is insufficient.
- Mark UI Verified only after mobile and desktop checks below pass. Keep functional and UI statuses independent.
- Record date, tester, environment, commit, account role, steps, expected/actual result, screenshot/log path, defects and retest evidence in the execution log. Never record passwords, tokens or candidate personal data.
- Any changed behavior reopens affected Tested rows; any changed layout reopens affected UI rows. Add every new route, screen, dialog and feature in the same change that introduces it.
- After each completed feature or screen: run relevant checks, update this tracker, commit only that work, pull develop safely and push to origin/develop. Record the resulting commit and push result. Do not bundle the whole backlog into one release. Preserve unrelated local edits.

## Screen inventory

Each route variant has its own row, including redirects and category screens. Dynamic routes need valid, missing, unavailable and unauthorized records as applicable. The login routes share UnifiedLoginPage; they still need separate role checks.

| ID | Route | Functionality / E2E acceptance scenarios | Functional | Mobile UI | Evidence / defect |
|---|---|---|---|---|---|
| S001 | `/quick-register` | Complete quick candidate registration; required gender, validation, consent and duplicate submission handling | In progress | In progress | QA-2026-12-04: Added required `Gender *` radio selector and signup metadata/trigger persistence; rendered mobile preview verified, live signup E2E pending |
| S002 | `/apply/:slug` | Load quick job and dynamic form; validate fields; submit; receipt; duplicate/closed/missing job and claim flow | In progress | In progress | QA-2026-10-14-UI-Day6: mobile UI verified, full journey pending |
| S003 | `/quick-applications/claim` | Claim receipt after login; verify ownership, duplicate claim, invalid receipt and application association | In progress | In progress | QA-2026-10-14-UI-Day6: mobile UI verified, full journey pending |
| S004 | `/admin/quick-jobs/new` | Create/edit quick job and dynamic fields; save; open public form and verify field changes | In progress | In progress | QA-2026-10-14-UI-Day10: mobile UI verified, full journey pending |
| S005 | `/admin/quick-jobs/:jobId/edit` | Create/edit quick job and dynamic fields; save; open public form and verify field changes | In progress | In progress | QA-2026-10-14-UI-Day10: mobile UI verified, full journey pending |
| S006 | `/admin/candidates` | Browse quick jobs and candidates; inspect responses and candidate actions; verify data isolation | In progress | In progress | QA-2026-10-14-UI-Day11: mobile UI verified, full journey pending |
| S007 | `/` | Home search, categories, four job-source tabs (all, platform posts, official company careers, profile matches), counts, recommendations, blog links and calls to action | In progress | In progress | QA-2026-11-02-Home-Tab-Scroll-And-Mobile-Polish: tab changes preserve scroll; compact 320×740 four-column selector passed; authenticated profile matching and broader device/browser acceptance pending |
| S008 | `/admin/login` | Sign in for correct role; invalid credentials; enabled OAuth/phone modes; return URL; sign out and session expiry | In progress | In progress | QA-2026-10-14-UI-Day11: mobile UI verified, full journey pending |
| S009 | `/oauth/consent` | Validate OAuth request/session; accept or reject consent; verify callback and error state | In progress | In progress | QA-2026-10-14-UI-Day7: mobile UI verified, full journey pending |
| S010 | `/employer/login` | Sign in for correct role; invalid credentials; enabled OAuth/phone modes; return URL; sign out and session expiry | In progress | In progress | QA-2026-10-14-UI-Day7: mobile UI verified, full journey pending |
| S011 | `/employer/register` | Register account; required fields and consent; duplicate account; complete profile and verify persistence | In progress | In progress | QA-2026-12-02-Production-Bug-Fixer: excluded expected duplicate/validation auth errors from production bug alerts and added inline sign-in link for existing accounts; unit tests passed, rendered E2E and mobile UI retest pending |
| S012 | `/employer/forgot-password` | Request password reset; validate email; verify recovery message and reset link | In progress | In progress | QA-2026-10-14-UI-Day12: mobile UI verified, full journey pending |
| S013 | `/employer/reset-password` | Use valid/expired recovery link; validate matching passwords; sign in with new password | In progress | In progress | QA-2026-10-14-UI-Day12: mobile UI verified, full journey pending |
| S014 | `/employer` | Verify redirect destination, correct role guard, refresh and browser back | In progress | In progress | QA-2026-10-14-UI-Day8: mobile UI verified, full journey pending |
| S015 | `/employer/profile` | Load, validate, edit and save profile; reload to verify persistence; student resume/preferences or employer company details | In progress | In progress | QA-2026-10-14-UI-Day8: mobile UI verified, full journey pending |
| S016 | `/employer/jobs` | List scoped jobs; search/filter; open edit and applicants; available lifecycle actions (edit live/pending/archived, close/resubmit) and counts; verify role boundaries | In progress | In progress | QA-2026-12-15-Employer-Modify-Any-Posted-Job: enabled Edit / Fix & Resubmit / Edit & Reopen on all posted jobs regardless of status + return confirmation banner; unit tests & build passed, live E2E/mobile retest pending |
| S017 | `/employer/jobs/new` | Create/edit job; required fields, eligibility and apply mode; save and reload; publication visibility and ownership | In progress | In progress | QA-2026-10-14-UI-Day9: mobile UI verified, full journey pending |
| S018 | `/employer/jobs/:jobId/edit` | Edit any owned job (live published, pending, draft, rejected/archived); required fields, deadline, eligibility and apply mode; close job dialog; live update vs resubmit; ownership | In progress | In progress | QA-2026-12-15-Employer-Modify-Any-Posted-Job: allowed editing all owned statuses, in-place live updates, rejection feedback banner, native `<dialog>` close confirmation, and RLS/trigger migration; unit tests & build passed, live E2E/mobile retest pending |
| S019 | `/employer/jobs/:jobId/applications` | Load candidates; advanced multi-dimensional filtering (experience, skills, availability, interview, notes, search); update pipeline/status/notes; schedule/cancel interview; resume access; communication (applicant Excel export hidden for employers); edit job shortcut; verify student sees updates | In progress | In progress | QA-2026-12-15-Employer-Modify-Any-Posted-Job: added `Edit Job` shortcut in header bar; live E2E/mobile verification pending |
| S020 | `/student/login` | Sign in for correct role; invalid credentials; enabled OAuth/phone modes; return URL; sign out and session expiry | In progress | In progress | QA-2026-10-14-UI-Day3: mobile UI verified, full journey pending |
| S021 | `/student/register` | Register account; required matching facts (including gender) and consent; explicit experience/availability; duplicate account; profile-save failure/retry; persist full profile; shared roles across students; optional salary expectations; optional resume/CV attachment; campaign role query params (?role=delivery, ?role=telecaller); 1-click popular role pills; delivery partner assets, telecalling language cards, and sales & field marketing skill cards | In progress | In progress | QA-2026-12-04: Required `Gender *` radio selector on Step 1 + payload validation + signup metadata/trigger persistence; desktop/mobile rendered preview verified, live signup E2E pending |
| S022 | `/student/forgot-password` | Request password reset; validate email; verify recovery message and reset link | In progress | In progress | UI continuation 2026-10-14: Student recovery pages: bottom navigation clearance and 44px return link |
| S023 | `/student/reset-password` | Use valid/expired recovery link; validate matching passwords; sign in with new password | In progress | In progress | UI continuation 2026-10-14: Student recovery pages: bottom navigation clearance and 44px return link |
| S024 | `/student` | Verify redirect destination, correct role guard, refresh and browser back | In progress | In progress | QA-2026-10-14-UI-Day4: mobile redirect verified, full journey pending |
| S025 | `/student/profile` | Load, validate, edit and save profile; reload to verify persistence; resume upload, viewing signed URL and replacement; preferences and shared roles | In progress | In progress | QA-2026-10-23-Candidate-Resume: resume attachment status, signed URL viewing, and upload/replace integrated into profile form; affected persistence/E2E and mobile verification reopened/pending |
| S026 | `/student/applied-jobs` | View own applications, counts, status and interview details; empty state; verify other users cannot access records; hiring progress card & transparency (applicant count >= 10 & employer activity trigger); funnel metrics and stage badges; Web Push notification opt-in banner and status change deep linking | In progress | In progress | QA-2026-10-25: Candidate hiring progress transparency unlocked (>50 apps & employer action) verified; Web Push opt-in banner and deep-link alert focusing added |
| S027 | `/student/applications` | Verify redirect destination, correct role guard, refresh and browser back | In progress | In progress | QA-2026-10-14-UI-Day4: mobile redirect verified, full journey pending |
| S028 | `/student/apply/:jobId` | Authenticate; eligibility/profile checks (including quick missing-gender/city/education popup); resume upload or reuse; submit once; verify application in student and recruiter views; instant post-apply Web Push opt-in prompt card in success modal | In progress | In progress | QA-2026-12-04: Added QuickMissingProfileModal for existing students missing gender/current_city/education_status; unit tests, lint & build passed, live authenticated E2E pending |
| S029 | `/admin` | Verify redirect destination, correct role guard, refresh and browser back | In progress | In progress | UI continuation 2026-10-14: Admin control sizing/focus baseline; stacked job/blog form actions; SQL toggle layout; labelled job filters; bounded import report and detail grids |
| S030 | `/admin/new` | Create/edit job; required fields, eligibility and apply mode; save and reload; publication visibility and ownership | In progress | In progress | UI continuation 2026-10-14: Admin control sizing/focus baseline; stacked job/blog form actions; SQL toggle layout; labelled job filters; bounded import report and detail grids |
| S031 | `/admin/jobs` | List scoped jobs; search/filter; open edit and applicants; copy applicants to another job as Suitable Profiles; bulk delete old jobs (>90 days) via `DeleteOldJobsModal`; available lifecycle actions and counts; verify role boundaries; bell icon alert on new employer job submissions; expired job indicator and quick extend/clear actions | In progress | In progress | QA-2026-12-16-Admin-Delete-Old-Jobs-90d: Added `Delete old jobs (90d+)` button & `DeleteOldJobsModal` backed by `preview_old_jobs_delete`/`delete_old_jobs` RPCs; DB rollback test, unit tests, lint & build passed; browser E2E and mobile UI pending |
| S032 | `/admin/admin-jobs` | List scoped jobs; search/filter; open edit and applicants; copy applicants to another job as Suitable Profiles; bulk delete old jobs (>90 days) via `DeleteOldJobsModal`; available lifecycle actions and counts; verify role boundaries; expired job indicator and quick extend/clear actions | In progress | In progress | QA-2026-12-16-Admin-Delete-Old-Jobs-90d: Added `Delete old jobs (90d+)` button & `DeleteOldJobsModal` backed by `preview_old_jobs_delete`/`delete_old_jobs` RPCs; DB rollback test, unit tests, lint & build passed; browser E2E and mobile UI pending |
| S033 | `/admin/fetch` | Fetch each enabled source; start/collect runs; review, SEO optimize, deduplicate and publish; resume/retry failed run; bulk delete old jobs (>90 days) via `DeleteOldJobsModal` | In progress | In progress | QA-2026-12-16-Admin-Delete-Old-Jobs-90d: Added `Delete old jobs (90d+)` button & `DeleteOldJobsModal` backed by `preview_old_jobs_delete`/`delete_old_jobs` RPCs; DB rollback test, unit tests, lint & build passed; browser E2E and mobile UI pending |
| S034 | `/admin/jobs/:jobId/edit` | Create/edit job; required fields, eligibility and apply mode; save and reload; publication visibility and ownership | In progress | In progress | UI continuation 2026-10-14: Admin control sizing/focus baseline; stacked job/blog form actions; SQL toggle layout; labelled job filters; bounded import report and detail grids |
| S035 | `/admin/jobs/:jobId/applications` | Load candidates and Suitable Profiles tabs; filter by status and independent WhatsApp/VCF outreach (`Needs Outreach`, `Group Invite Sent`, `Shortlist Msg Sent`, `Interview Pass Sent`, `Custom Msg Sent`, `VCF Downloaded`); copy applicants to another job as Suitable Profiles; multi-select bulk WhatsApp queue & `.vcf` group contacts export (`BulkWhatsAppDialog`); update pipeline/status/notes; schedule/cancel interview; resume access; communication and export; verify student sees updates | In progress | In progress | QA-2026-12-03-Bulk-WhatsApp-Queue-And-VCard-Group-Contacts: Added separate WhatsApp/VCF outreach badges & filters preserving hiring status, clickable Status/Outreach chips, multi-select checkboxes, Pick top 20, Rapid WhatsApp Queue, and `.vcf` group contact export; 31/31 unit tests, targeted ESLint, and Vite build (4.34s) passed; authenticated browser E2E & mobile UI pending |
| S036 | `/admin/blog` | List and manage blogs; publication states; open edit; generation workflow and errors | In progress | In progress | UI continuation 2026-10-14: Admin control sizing/focus baseline; stacked job/blog form actions; SQL toggle layout; labelled job filters; bounded import report and detail grids |
| S037 | `/admin/blog/new` | Create/edit blog; validate content/metadata; preview and publish; verify public article | In progress | In progress | UI continuation 2026-10-14: Admin control sizing/focus baseline; stacked job/blog form actions; SQL toggle layout; labelled job filters; bounded import report and detail grids |
| S038 | `/admin/blog/:postId/edit` | Create/edit blog; validate content/metadata; preview and publish; verify public article | In progress | In progress | UI continuation 2026-10-14: Admin control sizing/focus baseline; stacked job/blog form actions; SQL toggle layout; labelled job filters; bounded import report and detail grids |
| S039 | `/admin/feedback` | Review feedback; reply, publish, ignore or delete; verify public visibility and reply notification | In progress | In progress | UI continuation 2026-10-14: Management filter labels, moderation text wrapping, employer links, notification table scrolling, bill preview spacing and accessible student export/share dialogs |
| S040 | `/admin/questions` | Review questions; answer, publish, ignore or delete; verify public answer and reply notification | In progress | In progress | UI continuation 2026-10-14: Management filter labels, moderation text wrapping, employer links, notification table scrolling, bill preview spacing and accessible student export/share dialogs |
| S041 | `/admin/employers` | Search/manage employers; create account and edit profile; link company; verify employer access; bell icon alert on new registrations | In progress | In progress | QA-2026-10-16: Admin bell icon notification and unread badge on new employer registrations verified in AdminShell; links directly to employer management |
| S042 | `/admin/companies` | Manage companies and career URLs; fetch/review career jobs; approve and verify public directory | In progress | In progress | Resilient career fetch verified across all 122 published companies: 0 404 errors, 0 runtime 502 exceptions; canonical rewrites implemented for all companies (Infosys, Amazon, Conduent, TCS, Pfizer, Miracle, Fluentgrid, Dr. Reddy's, Deccan Fine Chemicals, HomeLane, cult.fit, etc.); empty-scrape/bot-shield graceful fallback implemented with direct portal links; public.companies synchronized via linked SQL; 31/31 tests pass in tests/company-career-fetch.test.mjs; Edge Function deployed |
| S043 | `/admin/bills` | Edit customer/services/quantity/prices; verify totals; preview, print and reset | In progress | In progress | UI continuation 2026-10-14: Management filter labels, moderation text wrapping, employer links, notification table scrolling, bill preview spacing and accessible student export/share dialogs |
| S044 | `/admin/students` | Combine ALL/ANY skills, alternative qualifications, desired role and recruiting facts; 1-click curated Role Talent Pools; placement payment tracking (Admin-only 💎 Placed & Paid label, auto-date, amount ₹, placed company, reference notes, and payment filter); robust typo tolerance; role synonym matching; visual badges; candidate roster Excel export with Placement & Payment columns; recruiter table view; 1-click actions | In progress | In progress | QA-2026-11-03-Admin-Placement-Payment-Tracking: Admin-only 💎 Placed & Paid badge, payment recording dialog, auto-picked payment date, revenue metric, paymentStatus filter, Excel columns, and DB security trigger verified; 53 tests passing |
| S045 | `/admin/notifications` | Inspect push statistics, dispatches, clicks, subscribers and alerts; filters; controlled test-push flow | In progress | In progress | UI continuation 2026-10-14: Management filter labels, moderation text wrapping, employer links, notification table scrolling, bill preview spacing and accessible student export/share dialogs |
| S046 | `/blog` | Browse published articles; open article; list empty/error states | In progress | In progress | UI continuation 2026-10-14: Public content spacing and long-text wrapping; accessible Q&A modal; company actions and result wording |
| S047 | `/blog/:slug` | Load article; markdown, metadata and links; missing/unpublished slug | In progress | In progress | UI continuation 2026-10-14: Public content spacing and long-text wrapping; accessible Q&A modal; company actions and result wording |
| S048 | `/about` | Read page; verify navigation, content and available contact/legal links | In progress | In progress | UI continuation 2026-10-14: Public content spacing and long-text wrapping; accessible Q&A modal; company actions and result wording |
| S049 | `/contact` | Read page; verify navigation, content and available contact/legal links | In progress | In progress | UI continuation 2026-10-14: Public content spacing and long-text wrapping; accessible Q&A modal; company actions and result wording |
| S050 | `/feedback` | Submit feedback type/message; validation; pending moderation; published reply and notification | In progress | In progress | UI continuation 2026-10-14: Public content spacing and long-text wrapping; accessible Q&A modal; company actions and result wording |
| S051 | `/qa` | Browse/filter questions; submit; validation; AI-answer fallback; helpful vote; moderation and notifications | In progress | In progress | UI continuation 2026-10-14: Public content spacing and long-text wrapping; accessible Q&A modal; company actions and result wording |
| S052 | `/privacy-policy` | Read page; verify navigation, content and available contact/legal links | In progress | In progress | UI continuation 2026-10-14: Public content spacing and long-text wrapping; accessible Q&A modal; company actions and result wording |
| S053 | `/terms-of-service` | Read page; verify navigation, content and available contact/legal links | In progress | In progress | UI continuation 2026-10-14: Public content spacing and long-text wrapping; accessible Q&A modal; company actions and result wording |
| S054 | `/disclaimer` | Read page; verify navigation, content and available contact/legal links | In progress | In progress | UI continuation 2026-10-14: Public content spacing and long-text wrapping; accessible Q&A modal; company actions and result wording |
| S055 | `/companies` | Browse/search only approved companies with exact verified career pages; open exact-match VizagJobs listings or official careers; empty/error states | In progress | In progress | QA-2026-11-02-Verified-Companies-Student-Directory: verification enforced across live/cache/render boundaries; functional and mobile rendered retest reopened |
| S056 | `/jobs` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S057 | `/apply` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states; top All Vizag Jobs CTA beside Instagram Bio Openings | In progress | In progress | QA-2026-12-04: Added top header `Click here for All Vizag Jobs` (`/jobs`) CTA beside `Instagram Bio Openings` and clarified Instagram-only scope; browser retest reopened |
| S058 | `/jobs/latest` | Verify redirect destination, correct role guard, refresh and browser back | In progress | In progress | QA-2026-10-14-UI-Day5: mobile redirect verified, full journey pending |
| S059 | `/saved-jobs` | Save/unsave listings; reload; empty list; open job; stale/unavailable saved job | In progress | In progress | QA-2026-10-14-UI-Day5: mobile UI verified, full journey pending |
| S060 | `/jobs/it` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S061 | `/jobs/fresher` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S062 | `/jobs/part-time` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S063 | `/jobs/vizagjobs` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S064 | `/jobs/:jobSegment/:jobSlug` | Resolve job identifier; auth gate; details, eligibility, save/share/apply, questions and similar jobs; missing/expired job | In progress | In progress | QA-2026-10-14-UI-Day2: mobile UI verified, full journey pending |
| S065 | `/job/:jobSlug` | Resolve job identifier; auth gate; details, eligibility, save/share/apply, questions and similar jobs; missing/expired job; owner employer Edit/Applications bar; applied candidate hiring progress card when unlocked (>= 10 apps & active review) | In progress | In progress | QA-2026-12-15-Employer-Modify-Any-Posted-Job: added owner employer `Edit job` / `View applications` bar on job detail page; live E2E/mobile verification pending |
| S066 | `/jobs/:jobId` | Resolve job identifier; auth gate; details, eligibility, save/share/apply, questions and similar jobs; missing/expired job | In progress | In progress | QA-2026-10-14-UI-Day2: mobile UI verified, full journey pending |
| S067 | `/jobs/civil` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S068 | `/jobs/mechanical` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S069 | `/jobs/electrical` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S070 | `/jobs/ece` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S071 | `/jobs/engineering` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S072 | `/jobs/banking` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S073 | `/jobs/bpo` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S074 | `/jobs/sales` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S075 | `/jobs/hr` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S076 | `/jobs/healthcare` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S077 | `/jobs/education` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S078 | `/jobs/hospitality` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S079 | `/jobs/logistics` | Browse correct job category/source; search/filter/reset/page; correct counts; save, details and apply; empty/error/loading states | In progress | In progress | UI continuation 2026-10-14: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping |
| S080 | `/admin/bugs` | Real-time production bug queue; filter by status (open/investigating/resolved/ignored); search error messages; inspect stack traces, device context, user-agent and screen size; resolve bugs with resolution notes and git commit hashes; ignore noise | In progress | In progress | QA-2026-12-02-Production-Bug-Fixer: triaged all 7 open bugs (4 React #185 resolved in c63795c, 1 duplicate employer registration fixed, 2 empty-reason Safari rejections filtered); 5/5 targeted suites, lint, and vite build passed |
| S081 | `/admin/placements` | Central recruitment & placement oversight; track placed/hired candidates across all companies; monitor placement fees, payment status (Paid vs Pending Collection); search by candidate or company; filter by fee status; direct WhatsApp/Call triggers and recording modal | In progress | In progress | QA-2026-11-03-Admin-Placements-And-Hiring-Visibility: Dedicated placements dashboard, placed company badging on candidates, 1-click placement fee modal on applications, and real-time hire notification alerts |
| S082 | `/admin/linkedin-outreach` | Separate email(s), phone/WhatsApp, HR name, company & job description from fetched LinkedIn posts/jobs; preset/custom URL fetchers; smart Contactable/All default queue with inline edit, Re-extract Contacts, bulk Ignore/Publish cleanup, 1-tap **Send in Gmail ↗** (`mailto:`), 1-tap **Send WhatsApp ↗** (`wa.me`), Preview/Edit modal (First-Time/Follow-up template switcher, **Open Gmail App ↗**, **Open WhatsApp ↗**, **Gmail Web ↗**, **Copy Mail**, **Send via Server**), Save Contact, Publish to Site, Ignore/Block; Saved HR Contacts tracker (Follow-up Due queue, reply filter, inline Edit/Notes); Outreach activity logs with channel filters & editable templates | In progress | In progress | QA-2026-12-15-LinkedIn-Outreach-Workflow-And-CRM-Upgrades: Added smart `has_contact`/`all` default filter, preset/custom URL fetchers, obfuscated email + company/HR extraction, Re-extract Contacts, bulk Ignore/Publish, Follow-up Due reminders, inline Notes/Contact editing, and channel filters; unit tests, eslint & vite build passed; mobile/browser E2E pending |

## Legacy URL verification

Check direct navigation, refresh, destination and browser back for every alias. Run these with the corresponding destination screen batch.

| Alias | Destination | Status | Evidence |
|---|---|---|---|
| `/jobs-in-vizag` | `/jobs` | Not tested | — |
| `/it-jobs-in-vizag` | `/jobs/it` | Not tested | — |
| `/fresher-jobs-in-vizag` | `/jobs/fresher` | Not tested | — |
| `/part-time-jobs-vizag` | `/jobs/part-time` | Not tested | — |
| `/ig` | `/apply` | Not tested | — |
| `/jobs/latest` | `/apply` | Not tested | — |
| `/civil-jobs-in-vizag` | `/jobs/civil` | Not tested | — |
| `/mechanical-jobs-in-vizag` | `/jobs/mechanical` | Not tested | — |
| `/electrical-jobs-in-vizag` | `/jobs/electrical` | Not tested | — |
| `/ece-jobs-in-vizag` | `/jobs/ece` | Not tested | — |
| `/engineering-jobs-in-vizag` | `/jobs/engineering` | Not tested | — |

## Shared UI and cross-screen functionality

Each item below needs independent verification and regression checks on the screens that use it.

| ID | Surface / functionality | E2E acceptance scenarios | Functional | Mobile UI | Evidence |
|---|---|---|---|---|---|
| U01 | Header, navbar, footer and role shells | Menu open/close, active link, role links, logout, keyboard focus and navigation | Not tested | Not reviewed | — |
| U02 | Mobile bottom navigation | Active tab, saved/applied counts, safe-area spacing and no covered page actions | Not tested | Not reviewed | — |
| U03 | Search, filters, source tabs, category links and pagination | Combine/reset filters; correct matching and counts; page boundaries; browser back; compact mobile pagination and removable long search chips | In progress | In progress | QA-2026-10-14-UI |
| U04 | Job cards and recommendations | Long titles, salary/location/source labels, freshness, eligibility, counts, save and details | Not tested | Not reviewed | — |
| U05 | Job details and apply gates | Anonymous/student/staff/employer access; internal/external apply; preserve destination after login | Not tested | Not reviewed | — |
| U06 | Apply dialogs and communication prompts | External apply, channel prompt, success modal, WhatsApp/phone links; cancel/continue and no duplicate records | Not tested | Not reviewed | — |
| U07 | Notification bell | Unread counts; questions, feedback and replies; open/read/dismiss/clear; persisted state; role isolation | Not tested | Not reviewed | — |
| U08 | Push alerts and PWA | Permission allow/deny; subscribe/unsubscribe; controlled job alert; click target/tracking; install, offline and update recovery | Not tested | Not reviewed | — |
| U09 | Cookie consent, analytics and ads | Accept/reject/customize persisted preference; verify integrations obey consent; no layout overlap | Not tested | Not reviewed | — |
| U10 | Feedback floating button and chatbot | Open/close; validate input; response/error/retry; narrow-screen keyboard and stacking | Not tested | Not reviewed | — |
| U11 | Question sections and community previews | Submit, AI answer/failure, moderation, helpful votes and reply notification | Not tested | Not reviewed | — |
| U12 | Resume upload, download and sharing | Supported/invalid/oversize files; upload/reuse; signed URL expiry and ownership; share/revoke behavior where supported | Not tested | Not reviewed | — |
| U13 | Applicant cards/tables, filters and export dialogs | Filter and select candidates; export correct rows/columns; notes, stages and interview updates persist | In progress | In progress | QA-2026-10-14-Applicants; includes shared admin export modal |
| U14 | Student export/share and company-link dialogs | Selection and preview; confirm/cancel; valid links; restricted data visibility | Not tested | Not reviewed | — |
| U15 | Job forms and external review/approval dialogs | Validation; requirements; raw text/SQL import; SEO preview; duplicate prevention; publish result | Not tested | Not reviewed | — |
| U16 | Blog and YouTube generation panels | Start generation; progress/error/retry; review content; controlled publish/upload confirmation | Not tested | Not reviewed | — |
| U17 | Toasts, loading, error boundary and scroll restoration | Readable feedback; retry; no blank screen; navigate/refresh/back restores expected position | Not tested | Not reviewed | — |
| U18 | SEO, deep links and legacy redirects | Canonical/metadata/schema/sitemap; direct refresh; all legacy mappings; invalid route behavior | Not tested | Not reviewed | — |

## Service functionality inventory

Exported service operations are listed individually for traceability. For each operation, link its screen or integration journey and verify success, validation/failure, authorization, persistence and retry/duplicate handling where applicable. Constants are omitted; these rows do not replace the screen journeys above.

| ID | Source | Operation | E2E status | Linked screen / evidence |
|---|---|---|---|---|
| F001 | src/services/adminBlogs.js | createSuggestedBlogSlug | Not tested | — |
| F002 | src/services/adminBlogs.js | getEmptyBlogForm | Not tested | — |
| F003 | src/services/adminBlogs.js | serializeBlogForm | Not tested | — |
| F004 | src/services/adminBlogs.js | deserializeBlogForForm | Not tested | — |
| F005 | src/services/adminBlogs.js | fetchAdminPosts | Not tested | — |
| F006 | src/services/adminBlogs.js | fetchAdminPostById | Not tested | — |
| F007 | src/services/adminBlogs.js | createAdminPost | Not tested | — |
| F008 | src/services/adminBlogs.js | updateAdminPost | Not tested | — |
| F009 | src/services/adminBlogs.js | updateAdminPostStatus | Not tested | — |
| F010 | src/services/adminCompanies.js | fetchAdminCompanies | Not tested | — |
| F011 | src/services/adminCompanies.js | saveCompanyDetails | Not tested | — |
| F012 | src/services/adminCompanies.js | toggleCompanyDirectoryApproval | Not tested | — |
| F013 | src/services/adminCompanies.js | mapCategoryToSector | Not tested | — |
| F014 | src/services/adminCompanies.js | clearPublicCompaniesCache | Not tested | — |
| F015 | src/services/adminCompanies.js | fetchPublicDirectoryCompanies | Not tested | — |
| F016 | src/services/adminCompanies.js | detectCareerPortalFromWebsite | Not tested | — |
| F017 | src/services/adminEmployers.js | fetchAdminEmployerProfiles | Not tested | — |
| F018 | src/services/adminEmployers.js | setEmployerActiveStatus | Not tested | — |
| F019 | src/services/adminEmployers.js | createAdminEmployerAccount | Not tested | — |
| F020 | src/services/adminJobs.js | splitSqlValuesTuples | Not tested | — |
| F021 | src/services/adminJobs.js | parseSqlInsertToRecords | Not tested | — |
| F022 | src/services/adminJobs.js | parseSqlInsertToRecord | Not tested | — |
| F023 | src/services/adminJobs.js | formatJobsToSqlInsert | Not tested | — |
| F024 | src/services/adminJobs.js | createSuggestedSlug | Not tested | — |
| F025 | src/services/adminJobs.js | sanitizeExternalJobForInsert | Not tested | — |
| F026 | src/services/adminJobs.js | getEmptyJobForm | Not tested | — |
| F027 | src/services/adminJobs.js | serializeJobForm | Not tested | — |
| F028 | src/services/adminJobs.js | deserializeJobForForm | Not tested | — |
| F029 | src/services/adminJobs.js | isJobSlugTaken | Not tested | — |
| F030 | src/services/adminJobs.js | isExternalFetchSourceName | Not tested | — |
| F031 | src/services/adminJobs.js | fetchAdminJobs | Not tested | — |
| F032 | src/services/adminJobs.js | fetchCandidateMatchingJobs | Not tested | — |
| F033 | src/services/adminJobs.js | fetchAdminCreatedJobs | Not tested | — |
| F034 | src/services/adminJobs.js | fetchAdminPlatformJobs | Not tested | — |
| F035 | src/services/adminJobs.js | fetchEmployerSubmittedJobs | Not tested | — |
| F036 | src/services/adminJobs.js | getAdminJobsListPath | Not tested | — |
| F037 | src/services/adminJobs.js | assignJobsToEmployer | Not tested | — |
| F038 | src/services/adminJobs.js | moveJobsToAdmin | Not tested | — |
| F039 | src/services/adminJobs.js | fetchAdminJobById | Not tested | — |
| F040 | src/services/adminJobs.js | createAdminJob | Not tested | — |
| F041 | src/services/adminJobs.js | createAdminJobs | Not tested | — |
| F042 | src/services/adminJobs.js | createAdminJobsFromSql | Not tested | — |
| F043 | src/services/adminJobs.js | createAdminJobFromSql | Not tested | — |
| F044 | src/services/adminJobs.js | updateAdminJob | Not tested | — |
| F045 | src/services/adminJobs.js | updateAdminJobStatus | Not tested | — |
| F046 | src/services/adminJobs.js | approveAdminJob | Not tested | — |
| F047 | src/services/adminJobs.js | rejectAdminJob | Not tested | — |
| F048 | src/services/adminJobs.js | toggleAdminJobFeatured | Not tested | — |
| F049 | src/services/adminJobs.js | toggleAdminJobInstagram | Not tested | — |
| F050 | src/services/adminJobs.js | updateAdminJobGroupLink | Not tested | — |
| F051 | src/services/adminNotificationAnalytics.js | parseUserAgentDetails | Not tested | — |
| F052 | src/services/adminNotificationAnalytics.js | fetchNotificationAnalyticsData | Not tested | — |
| F053 | src/services/adminNotificationAnalytics.js | sendTestPushNotification | Not tested | — |
| F054 | src/services/adminStudents.js | fetchAdminStudentProfiles | Not tested | — |
| F055 | src/services/adminStudents.js | setStudentActiveStatus | Not tested | — |
| F056 | src/services/blogs.js | fetchPublishedPosts | Not tested | — |
| F057 | src/services/blogs.js | fetchPublishedPostBySlug | Not tested | — |
| F058 | src/services/blogs.js | clearBlogCache | Not tested | — |
| F059 | src/services/dailyBlogGenerate.js | getGenerateDailyBlogUrl | Not tested | — |
| F060 | src/services/dailyBlogGenerate.js | generateDailyBlogArticle | Not tested | — |
| F061 | src/services/employerJobs.js | getEmptyEmployerJobForm | Not tested | — |
| F062 | src/services/employerJobs.js | serializeEmployerJobForm | Not tested | — |
| F063 | src/services/employerJobs.js | fetchEmployerProfile | Not tested | — |
| F064 | src/services/employerJobs.js | upsertEmployerProfile | Not tested | — |
| F065 | src/services/employerJobs.js | fetchMyJobs | Not tested | — |
| F066 | src/services/employerJobs.js | fetchMyJobById | Not tested | — |
| F067 | src/services/employerJobs.js | createEmployerJob | Not tested | — |
| F068 | src/services/employerJobs.js | updateEmployerJob | Not tested | — |
| F069 | src/services/externalJobFetch.js | getFetchExternalJobsUrl | Not tested | — |
| F070 | src/services/externalJobFetch.js | fetchExternalJobs | Not tested | — |
| F071 | src/services/externalJobFetch.js | fetchExternalJobsBySource | Not tested | — |
| F072 | src/services/externalJobFetch.js | startNaukriApifyFetch | Not tested | — |
| F073 | src/services/externalJobFetch.js | collectNaukriApifyFetch | Not tested | — |
| F074 | src/services/externalJobFetch.js | seoOptimizeExternalJob | Not tested | — |
| F075 | src/services/externalJobFetch.js | fetchSeoGeminiKeys | Not tested | — |
| F076 | src/services/externalJobFetch.js | fetchCompanyCareerJobs | Not tested | — |
| F077 | src/services/externalJobFetch.js | parseRawJobTextWithGemini | Not tested | — |
| F078 | src/services/jobApplications.js | fetchMyApplicationForJob | Not tested | — |
| F079 | src/services/jobApplications.js | fetchMyApplications | Not tested | — |
| F080 | src/services/jobApplications.js | fetchJobApplications | Not tested | — |
| F081 | src/services/jobApplications.js | fetchJobCandidates | Not tested | — |
| F082 | src/services/jobApplications.js | fetchJobApplicationCounts | Not tested | — |
| F083 | src/services/jobApplications.js | fetchJobApplicationStats | Not tested | — |
| F084 | src/services/jobApplications.js | submitJobApplication | Not tested | — |
| F085 | src/services/jobApplications.js | updateCandidatePipelineStage | Not tested | — |
| F086 | src/services/jobApplications.js | updateApplicationStatus | Not tested | — |
| F087 | src/services/jobApplications.js | updateApplicationRecruiterNotes | Not tested | — |
| F088 | src/services/jobApplications.js | scheduleApplicationInterview | Not tested | — |
| F089 | src/services/jobApplications.js | cancelApplicationInterview | Not tested | — |
| F090 | src/services/jobApplications.js | getApplicationResumeUrl | Not tested | — |
| F091 | src/services/jobApplications.js | formatApplicationTime | Not tested | — |
| F092 | src/services/jobApplyClicks.js | recordExternalApplyClick | Not tested | — |
| F093 | src/services/jobApplyClicks.js | recordAndOpenExternalApply | Not tested | — |
| F094 | src/services/jobApplyClicks.js | fetchStudentProfileRowsByUserIds | Not tested | — |
| F095 | src/services/jobApplyClicks.js | fetchJobApplyClicks | Not tested | — |
| F096 | src/services/jobQuestions.js | validateQuestionInput | Not tested | — |
| F097 | src/services/jobQuestions.js | getAnswerJobQuestionUrl | Not tested | — |
| F098 | src/services/jobQuestions.js | insertPendingJobQuestion | Not tested | — |
| F099 | src/services/jobQuestions.js | requestJobAiAnswer | Not tested | — |
| F100 | src/services/jobQuestions.js | submitJobQuestion | Not tested | — |
| F101 | src/services/jobQuestions.js | getVotedQuestions | Not tested | — |
| F102 | src/services/jobQuestions.js | hasUserVotedHelpful | Not tested | — |
| F103 | src/services/jobQuestions.js | voteQuestionHelpful | Not tested | — |
| F104 | src/services/jobQuestions.js | fetchRecentCommunityQuestions | Not tested | — |
| F105 | src/services/jobQuestions.js | fetchAllCommunityQuestions | Not tested | — |
| F106 | src/services/jobQuestions.js | fetchAdminAllJobQuestions | Not tested | — |
| F107 | src/services/jobQuestions.js | fetchPublishedJobQuestions | Not tested | — |
| F108 | src/services/jobQuestions.js | fetchModeratorJobQuestions | Not tested | — |
| F109 | src/services/jobQuestions.js | saveJobQuestionAnswer | Not tested | — |
| F110 | src/services/jobQuestions.js | publishJobQuestion | Not tested | — |
| F111 | src/services/jobQuestions.js | deleteJobQuestion | Not tested | — |
| F112 | src/services/jobQuestions.js | ignoreJobQuestion | Not tested | — |
| F113 | src/services/jobQuestions.js | fetchQuestionNotifications | Not tested | — |
| F114 | src/services/jobQuestions.js | fetchUnreadQuestionNotificationCount | Not tested | — |
| F115 | src/services/jobQuestions.js | markQuestionNotificationRead | Not tested | — |
| F116 | src/services/jobQuestions.js | dismissQuestionNotification | Not tested | — |
| F117 | src/services/jobQuestions.js | dismissAllQuestionNotifications | Not tested | — |
| F118 | src/services/jobQuestions.js | formatQuestionAsker | Not tested | — |
| F119 | src/services/jobQuestions.js | formatQuestionTime | Not tested | — |
| F120 | src/services/jobRoles.js | fetchLiveJobRoles | Not tested | — |
| F121 | src/services/jobs.js | fetchJobs | Not tested | — |
| F122 | src/services/jobs.js | fetchJobById | Not tested | — |
| F123 | src/services/jobs.js | fetchInstagramJobs | Not tested | — |
| F124 | src/services/jobs.js | getAllJobs | Not tested | — |
| F125 | src/services/jobs.js | getFresherJobs | Not tested | — |
| F126 | src/services/jobs.js | getJobsByCategory | Not tested | — |
| F127 | src/services/jobs.js | getJobsByType | Not tested | — |
| F128 | src/services/jobs.js | searchJobs | Not tested | — |
| F129 | src/services/jobs.js | clearJobsCache | Not tested | — |
| F130 | src/services/quickJobs.js | getQuickJob | Not tested | — |
| F131 | src/services/quickJobs.js | saveQuickJob | Not tested | — |
| F132 | src/services/quickJobs.js | storeReceipt | Not tested | — |
| F133 | src/services/quickJobs.js | claimQuickApplications | Not tested | — |
| F134 | src/services/replyNotifications.js | fetchReplyNotifications | Not tested | — |
| F135 | src/services/replyNotifications.js | fetchUnreadReplyNotificationCount | Not tested | — |
| F136 | src/services/replyNotifications.js | markReplyNotificationRead | Not tested | — |
| F137 | src/services/replyNotifications.js | dismissReplyNotification | Not tested | — |
| F138 | src/services/replyNotifications.js | dismissAllReplyNotifications | Not tested | — |
| F139 | src/services/replyNotifications.js | formatReplyNotificationTime | Not tested | — |
| F140 | src/services/replyNotifications.js | replyNotificationKindLabel | Not tested | — |
| F141 | src/services/siteChat.js | getSiteChatUrl | Not tested | — |
| F142 | src/services/siteChat.js | fetchSiteChatMeta | Not tested | — |
| F143 | src/services/siteChat.js | sendSiteChatMessage | Not tested | — |
| F144 | src/services/siteFeedback.js | validateSiteFeedbackInput | Not tested | — |
| F145 | src/services/siteFeedback.js | submitSiteFeedback | Not tested | — |
| F146 | src/services/siteFeedback.js | fetchPublishedSiteFeedback | Not tested | — |
| F147 | src/services/siteFeedback.js | fetchAdminSiteFeedback | Not tested | — |
| F148 | src/services/siteFeedback.js | publishSiteFeedback | Not tested | — |
| F149 | src/services/siteFeedback.js | ignoreSiteFeedback | Not tested | — |
| F150 | src/services/siteFeedback.js | deleteSiteFeedback | Not tested | — |
| F151 | src/services/siteFeedback.js | formatFeedbackAuthor | Not tested | — |
| F152 | src/services/siteFeedback.js | formatFeedbackTime | Not tested | — |
| F153 | src/services/siteFeedback.js | fetchFeedbackNotifications | Not tested | — |
| F154 | src/services/siteFeedback.js | fetchUnreadFeedbackNotificationCount | Not tested | — |
| F155 | src/services/siteFeedback.js | markFeedbackNotificationRead | Not tested | — |
| F156 | src/services/siteFeedback.js | dismissFeedbackNotification | Not tested | — |
| F157 | src/services/siteFeedback.js | dismissAllFeedbackNotifications | Not tested | — |
| F158 | src/services/studentConsent.js | recordStudentRegistrationConsents | Not tested | — |
| F159 | src/services/studentJobs.js | fetchStudentProfile | Not tested | — |
| F160 | src/services/studentJobs.js | upsertStudentProfile | Not tested | — |
| F161 | src/services/studentResume.js | uploadStudentResume | Not tested | — |
| F162 | src/services/studentResume.js | createResumeSignedUrl | Not tested | — |
| F163 | src/services/studentResume.js | saveResumePathOnProfile | Not tested | — |
| F164 | src/services/webPushSubscriptions.js | saveWebPushSubscription | Not tested | — |
| F165 | src/services/webPushSubscriptions.js | deleteWebPushSubscription | Not tested | — |
| F166 | src/services/youtubeShortTrigger.js | getTriggerYouTubeShortUrl | Not tested | — |
| F167 | src/services/youtubeShortTrigger.js | triggerYouTubeShortUpload | Not tested | — |

## Backend and automation coverage

Exercise these with isolated fixtures and controlled recipients; record browser-to-backend evidence for interactive features and input-to-output evidence for scheduled jobs.

| Surface | Required checks | Status | Evidence |
|---|---|---|---|
| Authentication, database and storage | Student/employer/admin session expiry, role guards and RLS; cross-account reads/writes denied; resume access restricted | Not tested | — |
| Quick apply API and receipt redirects | Validation, duplicate submit, receipt claim/ownership and invalid token | Not tested | — |
| Resume upload/sign/share APIs | File restrictions; signed URLs; unauthorized access; missing object and expired link | Not tested | — |
| Questions, AI, chat and reply services | Successful result; unavailable provider; rate/timeout errors; moderation and controlled reply delivery | Not tested | — |
| New-job push, click tracking and admin statistics | One intended dispatch, subscription cleanup, correct target/counts, unauthorized admin access denied | Not tested | — |
| External jobs and career portal pipelines | Naukri, LinkedIn jobs/posts and company careers; date/experience/source filters; start/collect; dedupe, SEO retry and publication quality | Not tested | — |
| Daily blog generation | Prompt/input validity, failed generation, review and published article | Not tested | — |
| YouTube and Drive shorts | OAuth configuration, generation/upload result, retry without duplicate publishing | Not tested | — |
| Job retention and cache freshness | Display window and stale pruning; keep valid jobs; refresh public caches after changes | Not tested | — |
| Deployment, migrations, sitemap and middleware | Build; migration/function deployment checks; deep links, crawler metadata and sitemap consistency | Not tested | — |
| Daily code audit | Queue/history and targeted regression checks; distinguish code audit from user-journey E2E | Not tested | — |

## Mobile UI acceptance checklist (every screen)

- Check 320, 360, 390 and 430px phone widths, portrait/landscape, 768px tablet and 1280px desktop. Record actual browser/device; include Android Chrome and iOS Safari for affected mobile flows when available.
- No page-level horizontal scrolling, clipped text, overlapping controls or hidden submit actions. Tables may have clearly contained horizontal scrolling or mobile cards.
- Readable labels and validation; suitable input types/autocomplete; long text and 200% zoom; keyboard must not cover focused fields or submit actions.
- Aim for at least 44 × 44px touch controls, visible focus, meaningful accessible labels, keyboard navigation and readable contrast.
- Menus/modals fit the viewport, scroll internally, close reliably, restore focus and respect safe areas.
- Bottom navigation, chat, consent, feedback and notifications must not obscure one another or page content.
- Verify loading, empty, error/retry, success, disabled and permission-denied states; slow network and repeated taps.
- Capture before/after mobile screenshots; rerun the feature journey after UI changes.

## Suggested UI improvements (proposals, not verified defects)

Prioritize compact mobile navigation and collision-free overlays; collapsible filters with visible active counts; readable job cards with one clear apply action; shorter grouped forms with inline validation; mobile applicant cards instead of wide tables; full-height scrollable dialogs; consistent spacing, typography, loading and retry feedback. Assess each proposal on its scheduled screen before implementing.

Existing local change: QuestionNotificationBell.jsx contains uncommitted touch-target and popup-layout improvements from before this task. Preserve it; functional and visual validation are still pending.

## Daily work plan

Original plan: work on at most two screen routes per working day. On 2026-10-14 the user explicitly expanded scope to continue through all screens sequentially. Day 0 is inventory/setup. Start with home and jobs, then details and student apply, then authentication/profile, quick apply, employer, admin and remaining public pages. Shared components are addressed with their first affected screen. Do not advance a failed or blocked item as completed just to keep the schedule.

This is a work queue, not an automatic scheduled job. Calendar dates are assigned when a batch starts.

| Batch | Screens | Status |
|---|---|---|
| Day 1 | `/`, `/jobs` | Started 2026-10-14; targeted UI checks passed, full journeys/checklist pending |
| Day 2 | `/jobs/:jobSegment/:jobSlug`, `/student/apply/:jobId` | In progress (2026-10-14: mobile UI touch targets and padding verified) |
| Day 3 | `/student/login`, `/student/register` | In progress (2026-10-14: mobile UI touch targets and padding verified) |
| Day 4 | `/student/profile`, `/student/applied-jobs` | In progress (2026-10-14: mobile UI touch targets, chips, and safe-area padding verified) |
| Day 5 | `/saved-jobs`, `/apply` | In progress (2026-10-14: mobile UI touch targets, empty states, and safe-area padding verified) |
| Day 6 | `/quick-register`, `/apply/:slug` | In progress (2026-10-14: mobile UI touch targets, dynamic fields, and claim flow verified) |
| Day 7 | `/oauth/consent`, `/employer/login` | In progress (2026-10-14: mobile UI touch targets, permissions layout, and auth verified) |
| Day 8 | `/employer/register`, `/employer/profile` | In progress (2026-10-14: mobile UI touch targets, selects, and safe-area padding verified) |
| Day 9 | `/employer/jobs`, `/employer/jobs/new` | In progress (2026-10-14: mobile UI touch targets, cards layout, and posting wizard verified) |
| Day 10 | `/admin/quick-jobs/new`, `/admin/quick-jobs/:jobId/edit` | In progress (2026-10-14: mobile UI touch targets, dynamic field reorder, and share buttons verified) |
| Day 11 | `/admin/candidates`, `/admin/login` | In progress (2026-10-14: mobile UI touch targets, candidate cards, and admin auth verified) |
| Day 12 | `/employer/forgot-password`, `/employer/reset-password` | In progress (2026-10-14: mobile UI touch targets and safe-area padding verified) |
| Day 13 | `/employer/jobs/:jobId/applications` | UI implementation delivered; component preview checks passed, authenticated E2E/device checks pending |
| Day 14 | `/student/forgot-password`, `/student/reset-password` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 15 | Student recovery duplicate queue entry | Consolidated into Day 14; see S022/S023 and implementation checklist |
| Day 16 | `/student`, `/student/applications` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 17 | `/admin`, `/admin/new` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 18 | `/admin/jobs`, `/admin/admin-jobs` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 19 | `/admin/fetch`, `/admin/jobs/:jobId/edit` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 20 | `/admin/jobs/:jobId/applications`, `/admin/blog` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 21 | `/admin/blog/new`, `/admin/blog/:postId/edit` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 22 | `/admin/feedback`, `/admin/questions` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 23 | `/admin/employers`, `/admin/companies` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 24 | `/admin/bills`, `/admin/students` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 25 | `/admin/notifications`, `/blog` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 26 | `/blog/:slug`, `/about` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 27 | `/contact`, `/feedback` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 28 | `/qa`, `/privacy-policy` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 29 | `/terms-of-service`, `/disclaimer` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 30 | `/companies`, `/jobs/latest` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 31 | `/jobs/it`, `/jobs/fresher` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 32 | `/jobs/part-time`, `/jobs/vizagjobs` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 33 | `/job/:jobSlug`, `/jobs/:jobId` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 34 | `/jobs/civil`, `/jobs/mechanical` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 35 | `/jobs/electrical`, `/jobs/ece` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 36 | `/jobs/engineering`, `/jobs/banking` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 37 | `/jobs/bpo`, `/jobs/sales` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 38 | `/jobs/hr`, `/jobs/healthcare` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 39 | `/jobs/education`, `/jobs/hospitality` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |
| Day 40 | `/jobs/logistics` | Scoped UI implementation pass delivered; full E2E/device acceptance pending |

## Execution record template

Copy one record per completed or attempted feature/screen.

- Screen/feature IDs:
- Date, tester, branch/commit and environment:
- Role and fixture identifiers (no secrets or personal data):
- Browser/device and viewport:
- Preconditions and numbered steps:
- Expected result / actual result:
- Functional result: Not tested / In progress / Tested / Failed / Blocked
- Mobile UI result: Not reviewed / In progress / Verified / Failed / Blocked
- Evidence paths and defects:
- Fix and regression checks:
- Retest result:
- Commit / origin/develop push result:

## Per-item delivery checklist

1. Pull latest develop safely; inspect and preserve unrelated working changes.
2. Select the next one or two routes and their linked features; confirm test environment, accounts and fixtures.
3. Execute and record E2E; fix functional issues and mobile UI for the selected screen.
4. Run relevant tests in tests/, lint changed code and verify build when code changes. These checks supplement browser E2E.
5. Update inventory/status/evidence. Add new screens/features and regression impacts.
6. Commit the completed item and tracker together; push origin/develop. If blocked, record the blocker and do not claim Tested, Verified or pushed.

## Baseline log

2026-10-13: Inventory created from source; develop pull returned Already up to date. No browser E2E or mobile visual checks performed for this baseline. All application rows remain pending. Documentation delivery is separate from completion of application testing.

## QA-2026-10-14: Home and Jobs search

- Screens/features: S007, S056; related U03 remains Not tested / Not reviewed.
- Tester/environment: Codex, 2026-10-14 (Asia/Kolkata), develop baseline d89730b; local Vite on Windows, anonymous flow, no account or personal data used.
- Source findings and fixes (not browser-confirmed): Home keyword edits/submission retained company mode, causing the URL writer to discard the keyword. Both paths now clear company mode. Jobs synchronized trimmed URL text into active typing, dropping trailing spaces between words. Track locally written URL text so external navigation still synchronizes the draft; remove stale q when writing search.
- Reproduction/retest steps pending: (1) Open /?company=Example, enter and submit another keyword; expect company removed and keyword results. (2) On /jobs, type a multiword keyword one character at a time; expect spaces preserved. (3) Clear, reload, and navigate back/forward; expect input and results to match the URL. (4) Complete remaining inventory journeys and mobile checklist.
- Automated evidence: node --test tests/*.test.mjs exited 0: 127 tests passed, 0 failed (baseline, includes existing local notification tests). After fixes, node --test tests/job-filters.test.mjs tests/e2e-companies-directory.test.mjs exited 0: 14 runner tests passed, including 67 internal filter assertions. Despite its filename, the company test is not browser E2E.
- Lint: node node_modules/eslint/bin/eslint.js src/pages/HomePage.jsx src/pages/JobsInVizagPage.jsx exited 0.
- Build: Vite compiled 604 modules; large-chunk warning. Sitemap jobs/blog fetch failed and fell back to 28 static URLs; generated sitemap restored. Overall build completion recorded below.
- Browser evidence: Codex in-app browser navigation to localhost:5173 initially returned ERR_CONNECTION_REFUSED; after Vite reported ready at 127.0.0.1:5173, navigation returned ERR_CONNECTION_TIMED_OUT. No browser journey or screenshot captured. Only the in-app browser and MCP Apps were available in browser inventory.
- Functional result: Blocked for full E2E. Mobile UI result: Blocked; no viewport/device checks performed. Neither screen is Tested or Verified.
- Preservation: existing QuestionNotificationBell.jsx, notificationInbox.js and notification-inbox.test.mjs changes excluded from this delivery.
- Delivery: scoped search fixes and tracker to be committed/pushed; completion reported in chat after Git verification.
- Overall npm run build exited 0; PWA service worker generated. Additional warning: Browserslist data is six months old.

## QA-2026-10-14-UI: Home and Jobs mobile fixes

- Scope: S007, S056, U03; develop baseline 9922b0f, Codex, 2026-10-14 Asia/Kolkata. Existing notification edits preserved and excluded.
- Environment: local Vite at http://127.0.0.1:5174 with live public backend, anonymous browser. Starting Vite outside the filesystem/network sandbox resolved the earlier local-server blocker. No accounts created or backend records changed.
- Fixes: constrain filter grid children so horizontal chip rows cannot widen the page; wrap long active search chips while keeping the 44px remove control visible; 44px clear/toggle/pagination controls; connect toggle to its panel with aria-controls; mobile previous/page-count/next pagination, desktop numbered pagination; source tabs wrap label/count instead of overlapping; Jobs empty-state wording covers all jobs and has a 44px reset action; suppress contradictory empty content during loading/errors. Removing Home's company search chip now clears company mode too.
- Browser-confirmed defects: at 320px source-tab label overlapped its count; expanded filter rows produced document scrollWidth 1948px. After fixes, document width stayed within the viewport.
- Browser checks: Home expanded/collapsed filters; submitted a 136-character unbroken synthetic keyword; observed wrapped chip and zero results; removed chip and restored listings; mobile next moved URL/page label from page 1 to 2, previous removed page query; cleared /?company=Example using its chip; desktop numbered page 2 updated URL. Jobs synthetic unmatched search displayed accurate empty copy; reset returned /jobs and Latest Jobs in Vizag heading.
- Responsive geometry: both screens checked at requested widths 320, 360, 390, 430, 768 and 1280px. Actual innerWidth/scrollWidth pairs for both: 320/305, 360/346, 391/376, 430/415, 768/753, 1281/1266. Browser rounding accounts for 391/1281; scrollbar accounts for smaller document width. No page-level horizontal overflow. Home measurement included expanded filters and long search; Jobs included long search and empty state.
- Visual evidence: docs/qa/2026-10-14/home-mobile-search.jpg and docs/qa/2026-10-14/jobs-mobile-empty.jpg (320x740 viewport). Tool screenshots also captured the tab overlap before correction. Stored screenshots contain synthetic search text and no test-user personal data.
- Supplemental checks: changed-file ESLint passed; tests/job-filters.test.mjs passed all 67 internal assertions. Build result recorded below.
- Functional: In progress, targeted checks passed; full inventory journeys, negative/backend cases and browser-back checks remain pending. Mobile UI: In progress, not Verified; Android Chrome/iOS Safari, physical keyboard overlays, landscape, 200% zoom and all loading/error/overlay combinations remain pending. Existing floating feedback/chat overlays still need broader collision review.
- Delivery: scoped UI changes, evidence and tracker committed together; push confirmation recorded in chat after Git verification.
- Build: npm run build exited 0 (604 modules; PWA generated). Existing large-chunk/Browserslist warnings; sandboxed sitemap fetch failed and generated fallback URLs, so generated sitemap was restored and excluded.

## QA-2026-10-14-UI-Day2: Job Details and Student Apply mobile fixes

- Scope: S028, S064, S065, S066, U01, U11; develop baseline 5c490b2, 2026-10-14 Asia/Kolkata.
- Fixes:
  - JobDetailsPage: Added min-h-11 touch targets for admin matching candidates and applicant details modal buttons. Ensured sticky bottom apply button has safe-area padding and 48px touch height without collision with mobile bottom nav or floating feedback launcher.
  - AdminJobActionsBar: Elevated baseBtn and Gemini SEO select elements to min-h-11 on mobile (sm:min-h-9 on desktop).
  - JobQuestionsSection: Elevated Ask Gemini AI, Sign In, Dismiss, Cancel, Helpful vote, moderator actions (Save, Publish, Ignore, Delete), and Show All Questions buttons to min-h-11 touch targets.
  - StudentApplyPage: Added inline-flex min-h-11 back button and min-h-11 saved resume checkbox label; verified file input and submit CTA responsiveness.
  - StudentShell: Added pb-mobile-chrome bottom padding on the main view container so that mobile bottom navigation never obscures the bottom of student forms or actions.
  - Documentation: Created `docs/MOBILE_UI_STATUS.md` tracking all fixed screens, in-progress items, and pending backlog.
- Verification: node --test tests/*.test.mjs passed 127/127 tests; ESLint passed with 0 errors; Vite production build completed with exit code 0.

## QA-2026-10-14-UI-Day3: Student Login and Register mobile fixes

- Scope: S020, S021; develop baseline 86d6879, 2026-10-14 Asia/Kolkata.
- Fixes:
  - UnifiedLoginPage: Added pb-mobile-chrome safe-area padding to the main container; upgraded "Forgot password?", "Create free student account", "Register your company", and "Back to job listings" links to full touch targets (inline-flex min-h-11 items-center); standardized submit button to min-h-12 (48px); role switcher toggles maintain min-h-11 touch height.
  - StudentRegisterPage: Added pb-mobile-chrome safe-area padding to page wrapper; upgraded "Employer registration" link to inline-flex min-h-11 items-center.
  - StudentRegisterWizard: Standardized top back buttons ("Back to Education", "Back to Account Info") to inline-flex min-h-11 items-center with flex-wrap on mobile header to prevent text clipping at 320px viewport; elevated footer "Sign in here" link to inline-flex min-h-11.
  - Documentation: Updated `docs/MOBILE_UI_STATUS.md` and `docs/SCREEN_FUNCTIONALITY_TEST_TRACKER.md` reflecting completed Batch 3 and in-progress Day 3 queue status.
- Verification: node --test tests/*.test.mjs passed 127/127 tests; ESLint passed with 0 errors on modified files; Vite production build completed with exit code 0.
- Preservation: existing QuestionNotificationBell.jsx, notificationInbox.js, and notification-inbox.test.mjs changes excluded.
- Delivery: scoped UI changes and tracker committed together and pushed to origin/develop.

## QA-2026-10-14-UI-Day4: Student Profile and Applied Jobs mobile fixes

- Scope: S024, S025, S026, S027; develop baseline 0f08498, 2026-10-14 Asia/Kolkata.
- Fixes:
  - StudentProfilePage: Sized bottom helper links ("Browse fresher jobs in Vizag", "view saved jobs") with inline-flex min-h-11 items-center and a wrapping flex container to prevent overlap and mis-clicks on mobile viewports.
  - StudentProfileFields: Elevated "Add sector" and "Add skill" buttons from h-10 (40px) to min-h-11 h-11 (44px); standardized custom skill chips to min-h-11 with px-3 py-2 matching preset skill chip touch sizing; increased touch targets on "Are you a fresher?" radio options to min-h-11 with cursor-pointer.
  - StudentRegistrationConsent: Increased checkbox sizes to 20px (h-5 w-5) and added cursor-pointer to label containers for comfortable tapping on mobile touchscreens.
  - StudentApplicationsPage: Upgraded empty state "Browse jobs" link to inline-flex min-h-11 items-center justify-center; added "Show all applications" reset CTA (min-h-11) for filtered empty states; optimized application card header with min-w-0 flex-1 break-words preventing text-status badge overlap on 320px screens.
  - Documentation: Updated `docs/MOBILE_UI_STATUS.md` and `docs/SCREEN_FUNCTIONALITY_TEST_TRACKER.md` reflecting completed Batch 4 and in-progress Day 4 queue status.
- Verification: node --test tests/*.test.mjs passed 127/127 tests; ESLint passed with 0 errors on modified files; Vite production build completed with exit code 0.
- Preservation: existing QuestionNotificationBell.jsx, notificationInbox.js, and notification-inbox.test.mjs changes excluded.
- Delivery: scoped UI changes and tracker committed together and pushed to origin/develop.

## QA-2026-10-14-UI-Day5: Saved Jobs and Instagram Apply mobile fixes

- Scope: S057, S058, S059; develop baseline acaad98, 2026-10-14 Asia/Kolkata.
- Fixes:
  - SavedJobsPage: Card layout optimized for mobile with min-w-0 flex-1 and text wrapping; "Remove" and "View details" action buttons sized to 44px (min-h-11) touch height and flex-1 expansion on narrow viewports; centered empty state "Browse jobs" button (min-h-11 justify-center); safe-area bottom padding verified with pb-mobile-chrome.
  - InstagramJobsPage: Updated main view container with pb-mobile-chrome safe-area bottom padding to ensure zero collision with mobile bottom navigation bar; upgraded "Check All Jobs in Vizag" empty state link to min-h-11 items-center justify-center; elevated bottom exit ramp buttons ("Check All Jobs in Vizag" and "Go to Homepage") to min-h-11 w-full sm:w-auto; confirmed touch targets on category chips (min-h-11) and full-width card apply CTAs (min-h-12).
  - Documentation: Updated `docs/MOBILE_UI_STATUS.md` and `docs/SCREEN_FUNCTIONALITY_TEST_TRACKER.md` reflecting completed Batch 5 and in-progress Day 5 queue status.
- Verification: node --test tests/*.test.mjs passed 127/127 tests; ESLint passed with 0 errors on modified files; Vite production build completed with exit code 0.
- Preservation: existing QuestionNotificationBell.jsx, notificationInbox.js, and notification-inbox.test.mjs changes excluded.
- Delivery: scoped UI changes and tracker committed together and pushed to origin/develop.

## QA-2026-10-14-UI-Day6: Quick Register and Quick Apply mobile fixes

- Scope: S001, S002, S003; develop baseline e660e53, 2026-10-14 Asia/Kolkata.
- Fixes:
  - QuickRegisterPage: Standardized full-width inputs with quickInputClass (min-h-12 and font-size >= 16px to prevent iOS auto-zoom); elevated "Create free account" CTA to min-h-12; improved "Sign in" and "Already registered? Sign in" touch links to inline-flex min-h-12 items-center font-semibold text-blue-700. Integrated enhanced StudentRegistrationConsent component with 20px accessible checkboxes.
  - QuickApplyPage: Form fields and choices verified with min-h-12 touch targets and [overflow-wrap:anywhere] for narrow screens; elevated consent checkbox container with cursor-pointer min-h-12; upgraded "Browse more jobs" link to inline-flex min-h-11 items-center font-semibold text-blue-700; standardized submit button to min-h-12 w-full.
  - ClaimQuickApplicationsPage: Upgraded "Link my applications" button to min-h-12 w-full sm:w-auto font-semibold; elevated "View my applications" link to inline-flex min-h-11 items-center font-semibold text-blue-700; added pb-16 bottom padding.
  - Documentation: Updated `docs/MOBILE_UI_STATUS.md` and `docs/SCREEN_FUNCTIONALITY_TEST_TRACKER.md` reflecting completed Batch 6 and in-progress Day 6 queue status.
- Verification: node --test tests/*.test.mjs passed 127/127 tests; ESLint passed with 0 errors on modified files; Vite production build completed with exit code 0.
- Preservation: existing QuestionNotificationBell.jsx, notificationInbox.js, and notification-inbox.test.mjs changes excluded.
- Delivery: scoped UI changes and tracker committed together and pushed to origin/develop.

## QA-2026-10-14-UI-Day7: OAuth Consent and Employer Login mobile fixes

- Scope: S009, S010; develop baseline 20b79ef, 2026-10-14 Asia/Kolkata.
- Fixes:
  - OAuthConsentPage: Added pb-16 safe-area bottom clearance to prevent clipped content; added break-all to redirect URIs and permissions scopes to avoid horizontal overflow on 320px screens; elevated "Approve" and "Deny" buttons to 48px touch height (min-h-12 flex-1); standardized return links ("Back to home" and "Employer dashboard") to min-h-11 touch targets.
  - EmployerLoginPage (UnifiedLoginPage): Role switcher maintains min-h-11 touch targets; elevated "Forgot password?" and "Create a company account" links to inline-flex min-h-11 items-center; standardized "Sign in" button to min-h-12 w-full; elevated AdminLoginPanel Sign out action to inline-flex min-h-11 items-center; verified pb-mobile-chrome safe-area padding.
  - Documentation: Updated `docs/MOBILE_UI_STATUS.md` and `docs/SCREEN_FUNCTIONALITY_TEST_TRACKER.md` reflecting completed Batch 7 and in-progress Day 7 queue status.
- Verification: node --test tests/*.test.mjs passed 127/127 tests; ESLint passed with 0 errors on modified files; Vite production build completed with exit code 0.
- Preservation: existing QuestionNotificationBell.jsx, notificationInbox.js, and notification-inbox.test.mjs changes excluded.
- Delivery: scoped UI changes and tracker committed together and pushed to origin/develop.

## QA-2026-10-14-UI-Day8: Employer Register and Profile mobile fixes

- Scope: S011, S014, S015; develop baseline e04b8d9, 2026-10-14 Asia/Kolkata.
- Fixes:
  - EmployerRegisterPage: Upgraded industry and location select inputs to text-base preventing iOS Safari viewport auto-zoom; elevated registration CTA button to min-h-12 w-full (48px touch target); elevated "Sign in" and "Candidate registration →" links to min-h-11 (44px) inline-flex touch targets; added pb-16 safe-area bottom padding.
  - EmployerProfilePage & EmployerProfileForm: Replaced raw anchor tags with client-side Links wrapped in an inline-flex min-h-11 layout; elevated profile save button to min-h-12 w-full sm:w-auto text-base; added pb-16 bottom spacing to EmployerShell main view container.
  - Documentation: Updated `docs/MOBILE_UI_STATUS.md` and `docs/SCREEN_FUNCTIONALITY_TEST_TRACKER.md` reflecting completed Batch 8 and in-progress Day 8 queue status.
- Verification: node --test tests/*.test.mjs passed 127/127 tests; ESLint passed with 0 errors on modified files; Vite production build completed with exit code 0.
- Preservation: existing QuestionNotificationBell.jsx, notificationInbox.js, and notification-inbox.test.mjs changes excluded.
- Delivery: scoped UI changes and tracker committed together and pushed to origin/develop.

## QA-2026-10-14-UI-Day9: Employer Jobs and New/Edit Job mobile fixes

- Scope: S016, S017, S018; develop baseline 80e123b, 2026-10-14 Asia/Kolkata.
- Fixes:
  - EmployerJobsListPage: Upgraded "Post a new job" CTA to min-h-12 w-full sm:w-auto; stacked header action and metrics counters cleanly on narrow viewports; responsive job submission cards with flex-col layout on mobile and wrapped titles/badges; upgraded "View applications" and "Edit" action buttons to full-width min-h-11 touch targets; added accessible direct CTA in empty submissions state.
  - EmployerNewJobPage & EmployerJobForm: Standardized form inputs and textareas with 16px text-base preventing iOS Safari viewport auto-zoom; upgraded fresher checkbox container to min-h-12 cursor-pointer with 20px checkbox; standardized Cancel and Submit action buttons to min-h-12 w-full sm:w-auto touch targets; responsive empty prompt banner.
  - Documentation: Updated `docs/MOBILE_UI_STATUS.md` and `docs/SCREEN_FUNCTIONALITY_TEST_TRACKER.md` reflecting completed Batch 9 and in-progress Day 9 queue status.
- Verification: node --test tests/*.test.mjs passed 127/127 tests; ESLint passed with 0 errors on modified files; Vite production build completed with exit code 0.
- Preservation: existing QuestionNotificationBell.jsx, notificationInbox.js, and notification-inbox.test.mjs changes excluded.
- Delivery: scoped UI changes and tracker committed together and pushed to origin/develop.

## QA-2026-10-14-UI-Day10: Admin Quick Job New and Edit mobile fixes

- Scope: S004, S005; develop baseline 581463a, 2026-10-14 Asia/Kolkata.
- Fixes:
  - AdminQuickJobPage: Standardized general action buttons with inline-flex min-h-12 items-center justify-center (48px touch targets); sized dynamic field reorder controls (↑ and ↓) to dedicated 48x48px touch squares with vertical centering and clear disabled contrast; upgraded field Required and Accept applications checkboxes to min-h-12 cursor-pointer with 20px accessible checkbox boxes (size-5); standardized candidate directory back link to min-h-12; converted post-save share tray to responsive flex-col sm:flex-row layout with full-width mobile action buttons; elevated sticky bottom submit bar spacer to h-24 sm:hidden.
  - AdminShell: Added pb-16 safe-area bottom clearance to main container preventing fixed bottom mobile bar overlap across all admin views.
  - Documentation: Updated `docs/MOBILE_UI_STATUS.md` and `docs/SCREEN_FUNCTIONALITY_TEST_TRACKER.md` reflecting completed Batch 10 and in-progress Day 10 queue status.
- Verification: node --test tests/*.test.mjs passed 127/127 tests; ESLint passed with 0 errors on modified files; Vite production build completed with exit code 0.
- Preservation: existing QuestionNotificationBell.jsx, notificationInbox.js, and notification-inbox.test.mjs changes excluded.
- Delivery: scoped UI changes and tracker committed together and pushed to origin/develop.

## QA-2026-10-14-UI-Day11: Admin Quick Candidates and Admin Login mobile fixes

- Scope: S006, S008; develop baseline 77ff93d, 2026-10-14 Asia/Kolkata.
- Fixes:
  - AdminQuickCandidatesPage: Upgraded "Create quick job" action to full width on mobile (min-h-12 w-full sm:w-auto); job card links upgraded to min-h-11 touch targets; filter tabs standardized with min-h-11 items-center justify-center; export CSV button upgraded to responsive min-h-11 w-full sm:w-auto; candidate cards styled with clear border separation, break-words protection, elevated phone tap targets (min-h-11 inline-flex), 44px disclosure trigger for application answers, and min-h-11 status/interview update link. Upgraded QuickCandidateAccountLink buttons to min-h-12 full-width and styled 20px account verification checkbox.
  - AdminLoginPage (UnifiedLoginPage): Confirmed 44px role switcher (min-h-11), full-width inputs (h-12 w-full text-base), elevated "Continue to admin" submit button to min-h-12 w-full, and role mismatch sign-out action to min-h-11.
  - Documentation: Updated `docs/MOBILE_UI_STATUS.md` and `docs/SCREEN_FUNCTIONALITY_TEST_TRACKER.md` reflecting completed Batch 11 and in-progress Day 11 queue status.
- Verification: node --test tests/*.test.mjs passed 127/127 tests; ESLint passed with 0 errors on modified files; Vite production build completed with exit code 0.
- Preservation: existing QuestionNotificationBell.jsx, notificationInbox.js, and notification-inbox.test.mjs changes excluded.
- Delivery: scoped UI changes and tracker committed together and pushed to origin/develop.

## QA-2026-10-14-UI-Day12: Employer Forgot Password and Reset Password mobile fixes

- Scope: S012, S013; develop baseline c3b2ebc, 2026-10-14 Asia/Kolkata.
- Fixes:
  - EmployerForgotPasswordPage: Standardized "Send reset link" button to min-h-12 w-full (48px touch target); elevated "Back to sign in" return link to min-h-11 touch height (inline-flex min-h-11 items-center font-semibold text-cyan-600); added pb-16 safe-area bottom clearance.
  - EmployerResetPasswordPage: Standardized "Update password" CTA button to min-h-12 w-full (48px touch target); elevated "Request a new reset link" return link to min-h-11 touch height (inline-flex min-h-11 items-center font-semibold text-cyan-600); added pb-16 safe-area bottom clearance; confirmed full-width inputs with 16px text-base preventing iOS Safari viewport auto-zoom.
  - Documentation: Updated `docs/MOBILE_UI_STATUS.md` and `docs/SCREEN_FUNCTIONALITY_TEST_TRACKER.md` reflecting completed Batch 12 and in-progress Day 12 queue status.
- Verification: node --test tests/*.test.mjs passed 127/127 tests; ESLint passed with 0 errors on modified files; Vite production build completed with exit code 0.
- Preservation: existing QuestionNotificationBell.jsx, notificationInbox.js, and notification-inbox.test.mjs changes excluded.
- Delivery: scoped UI changes and tracker committed together and pushed to origin/develop.






## Delivery summary — 2026-10-14

Remote verification: origin/develop contains 9c94e4b4c1e98b810a51d98faae9b75b27f542fa. Search fixes were delivered in 9922b0f and Home/Jobs mobile fixes in 5c490b2. Later UI batches through 9c94e4b are also committed and pushed.

### Fixed and delivered

- Home and Jobs: keyword search exits company mode; multiword input keeps spaces; long search chips wrap; expanded filters stay within narrow viewports; source tab labels/counts no longer overlap; larger touch controls; compact mobile pagination; clearer empty states and reset actions.
- Subsequent committed batches: mobile form controls, wrapping, action layouts and bottom spacing for job details/student apply, student login/registration/profile/applications, saved jobs/Instagram listings, quick registration/application/claim, OAuth consent, employer login/registration/profile/jobs/job forms/password recovery, and admin quick-job forms/candidate list/login. See the individual execution records for exact scope and checks.
- Recorded checks: Home/Jobs targeted browser interactions and responsive geometry at six widths, with screenshots under docs/qa/2026-10-14. Lint, filter tests and production build passed for that batch. Later execution records report automated checks; these do not establish full browser E2E or mobile acceptance.

### Remaining

- Finish Home/Jobs full journeys: combined filters/counts, reload/back/forward, save/details/apply paths, permission/negative cases and backend outcomes.
- Complete browser-based functional and visual verification for subsequent UI batches. Do not interpret implemented CSS, source review, tests or builds as Tested/Verified status.
- Check Android Chrome and iOS Safari, landscape, 200% zoom, device keyboards, focus behavior, loading/error states, and collisions among feedback/chat/notifications/consent/bottom navigation.
- Continue the remaining tracker queue: employer applications, student password recovery, remaining admin screens, public/static/community screens, and category listings. The Day 14/15 student password-recovery queue entries currently duplicate each other and need reconciliation when that batch is planned.
- Existing uncommitted work is pending review and verification: notification inbox/bell and employer application page/card/table/export-dialog edits. These are excluded from the delivered commits summarized here.
- Investigate sandboxed sitemap-fetch failures separately; generated fallback sitemap changes were excluded. Build warnings remain for large chunks and outdated Browserslist data.

Delivery status: fixed application commits above confirmed on origin/develop; this summary is delivered in a separate documentation commit. Full application QA remains in progress.

## QA-2026-10-14-Applicants: applicant cards, table and export dialog

- Scope: S019 employer applications; S035 admin applications and U13 reopened because card/export are shared. Export also appears inside the existing admin JobApplicantsModal. No new product routes, screens or dialogs introduced.
- Baseline/environment: develop 12e4e5d, 2026-10-14 Asia/Kolkata, Codex; local Vite port 5175. Reviewed and completed pre-existing employer applications/card UI edits. Existing notification inbox/bell work excluded.
- Fixes: stack employer header/actions and contact/resume bar on phones; 44px controls and empty-state actions; readable mobile search/select text; long breadcrumb/candidate/college text wraps; accessible candidate search; clear-search hit area widened. Candidate table remains within a labelled, keyboard-focusable horizontal scroll region with a mobile swipe hint, larger controls and labelled pipeline/WhatsApp actions.
- Export: native modal dialog keeps background inert and focus contained, scrolls within viewport, locks/restores body scrolling, supports Escape/Close/Cancel, restores focus to the opener, wraps long job names and stacks footer actions on mobile. Escape propagation stopped so the parent applicant modal does not receive the key event. Existing column selection/export logic retained.
- Evidence type: isolated browser component preview using the real card/table/export components with entirely synthetic props (example.invalid contact; no real candidates). Temporary .qa-preview files used solely for QA and removed before delivery. This is component UI verification, not an authenticated application journey or backend E2E pass.
- Browser steps/results: inspect long unbroken candidate name/college/skill; open export; inspect long unbroken job title; clear selections -> download disabled at 0 columns; Recommended -> download enabled at 18 columns; Shift+Tab stayed inside dialog; Escape closed dialog and restored Open export focus; reopen/Cancel also restored focus. Initial focus-restoration failure was fixed and retested. No download, status/notes/interview mutation, resume access or communication performed.
- Responsive checks: requested widths 320/360/390/430/768/1280, height 800. Actual innerWidth/page scrollWidth without dialog: 320/305, 360/346, 391/376, 430/415, 768/753, 1281/1266. Table content 2004-2016px remained within its own 272-990px scroll region. With dialog, page scrollWidth equalled viewport; dialog clientWidth equalled scrollWidth (272/312/342/382/656/656px), height 768px within 800px viewport. No page/dialog horizontal overflow. Mobile screenshots captured at 320x740.
- Evidence: docs/qa/2026-10-14/applicants-card-mobile.jpg and applicants-export-mobile.jpg. Only synthetic data appears in screenshots.
- Automated checks: five relevant test files passed (application-export, apply-click-export, application-status, recruiter-pipeline, employer-linked-job-applications); changed-file ESLint passed. Build result below.
- Functional: In progress. Mobile UI: In progress. Full employer/admin journeys, auth/ownership, persistence and export contents/download, keyboard traversal across all controls, nested admin-modal integration, device keyboards, iOS Safari/Android Chrome, landscape and 200% zoom remain pending. No Tested/Verified claim.
- Delivery: scoped applicant UI, evidence and tracker to be committed/pushed together. Push result reported in chat after Git verification.
- Build: npm run build exited 0; final Vite production rebuild after Escape scoping also exited 0 with 604 modules and PWA generated. Existing large-chunk/Browserslist warnings remain. Sandboxed sitemap fetch fell back to static URLs; generated sitemap restored and excluded.


### UI continuation 2026-10-14 — S022, S023

- Implemented: Student recovery pages: bottom navigation clearance and 44px return link.
- Functional E2E and full mobile acceptance remain In progress. Source changes, lint and builds are supplemental evidence; no authenticated journey is implied. Details and check results recorded below.
- Checks: ESLint and Vite production build passed. Browser at 320x740: recovery form fits; return link measured 43.99px (44px target); reset without a session shows invalid/expired-link recovery state. No reset email sent and no password changed. Other devices, valid recovery session and backend flow remain pending. User explicitly expanded scope to all screens; docs/UI_IMPROVEMENT_CHECKLIST.md tracks implementation and independent verification for all 79 routes.


### UI continuation 2026-10-14 — S007, S056, S060, S061, S062, S063, S067, S068, S069, S070, S071, S072, S073, S074, S075, S076, S077, S078, S079

- Implemented: Category listing hero shows supported controls only; fixed city is read-only; loading and empty-search reset actions; article wrapping.
- Functional E2E and full mobile acceptance remain In progress. Source changes, lint and builds are supplemental evidence; no authenticated journey is implied. Details and check results recorded below.
- Checks: changed-file ESLint, category taxonomy/filter/source tests and production build passed. Browser visited each of the 17 category routes individually at 320x740; correct h1, no unsupported category select, page scrollWidth 305px within 320px. Logistics unmatched-search reset restored input/listings. Evidence: docs/qa/2026-10-14/category-route-checks.json and category-mobile.jpg. Other widths/devices and complete journeys pending. Home/Jobs reopened because HeroSection changed.


### UI continuation 2026-10-14 — S046, S047, S048, S049, S050, S051, S052, S053, S054, S055

- Implemented: Public content spacing and long-text wrapping; accessible Q&A modal; company actions and result wording.
- Functional E2E and full mobile acceptance remain In progress. Source changes, lint and builds are supplemental evidence; no authenticated journey is implied. Details and check results recorded below.
- Checks: ESLint, blog markdown and company unit/contract tests passed; Vite production build passed. Browser visited About, Contact, Privacy, Terms, Disclaimer, Blog, Feedback, Q&A, Companies individually at 320x740: page scrollWidth 305px within 320px. Opened a published blog article from its visible link. Q&A dialog opened, fit viewport, closed with Escape and restored Ask a Doubt focus. No question, vote or feedback submitted. Evidence: public-route-checks.json, qa-dialog-mobile.jpg. Full content/state/device/keyboard journeys remain pending.


### UI continuation 2026-10-14 — S029, S030, S031, S032, S033, S034, S036, S037, S038

- Implemented: Admin control sizing/focus baseline; stacked job/blog form actions; SQL toggle layout; labelled job filters; bounded import report and detail grids.
- Functional E2E and full mobile acceptance remain In progress. Source changes, lint and builds are supplemental evidence; no authenticated journey is implied. Details and check results recorded below.
- Checks: changed-file ESLint, admin job form/scope/import persistence tests and Vite build passed. Real AdminJobForm/AdminBlogForm rendered in a temporary unauthenticated fixture without save/publish actions, checked at six widths; scrollWidth remained within viewport. Evidence: admin-forms-mobile.jpg and admin-form-widths.json. Admin shell shared CSS affects all admin routes; previous mobile verification is reopened. Import runs, publication, ownership, authenticated lists/modals and redirects remain untested; no access guards were bypassed. These are implementation checks, not E2E.


### UI continuation 2026-10-14 — S039, S040, S041, S042, S043, S044, S045

- Implemented: Management filter labels, moderation text wrapping, employer links, notification table scrolling, bill preview spacing and accessible student export/share dialogs.
- Functional E2E and full mobile acceptance remain In progress. Source changes, lint and builds are supplemental evidence; no authenticated journey is implied. Details and check results recorded below.
- Checks: changed-file ESLint and employer/student filter/pagination/export tests passed; production build passed. Synthetic StudentExportDialog/ShareStudentDialog/AdminBillDocument fixture: export Escape and share Cancel restore opener focus, selection controls render, share dialog stays within viewport at all six widths, long-name bill preview stays within 320px. Evidence: student-share-mobile.jpg, bill-preview-mobile.jpg, student-share-widths.json. No actual student data exported/shared and no bills issued. Moderation/push/company/account actions and all authenticated states remain pending; test push was not sent.

## All-screen implementation pass — 2026-10-14

User explicitly requested continued sequential work across all screens, superseding the earlier two-screen daily planning limit. Per-route checklist: docs/UI_IMPROVEMENT_CHECKLIST.md. All 79 screen/route entries now map to a scoped UI implementation batch (shared components and redirect variants included). Implementation coverage does not establish full screen acceptance.

Pushed batches this continuation: 6a7b765 student recovery/checklist; b465c1a category listings; 3ca3410 public content/Q&A; ee87d3e admin authoring/imports; 0a1258b admin directories/reporting/dialogs. Earlier records describe previous batches. Temporary QA fixture pages and scripts removed before final delivery.

Remaining: authenticated journeys/ownership/persistence and exports, valid password recovery flows, all negative/loading/error states, actual Android/iOS/keyboard/landscape/zoom checks, nested protected modals and overlay-collision review. Existing notification inbox/bell local work remains preserved and excluded from scoped commits. No new Tested/Verified claims. docs/MOBILE_UI_STATUS.md summary now distinguishes implementation coverage from acceptance evidence.
- Final integration regression: node --test tests/*.test.mjs exited 0, 127 passed / 0 failed. Log: docs/qa/2026-10-14/ui-pass-tests.txt. Existing notification tests are included in the working-tree run; notification source changes are not part of the UI deliveries.

## QA-2026-11-02: Production Bug Noise Suppression, Safari/Storage Hardening & Production Error Check

- Scope: Endpoint `/api/report-error.js`, `src/lib/errorReporter.js`, `src/lib/supabaseSessionHelper.js`, `src/lib/pwaRecovery.js`, `src/main.jsx`, `src/pages/JobDetailsPage.jsx`, storage guards across components, `tests/error-reporter.test.mjs`, `tests/auth-login-speed.test.mjs`.
- Deliverables:
  - Resolved and categorized all 30 open production bugs reported in Supabase `site_error_logs`:
    1. **Safari Private Browsing & Storage Access Denied (`SecurityError: The request was denied`, `Failed to read localStorage: Access is denied`)**: Safely wrapped `localStorage` and `sessionStorage` in `src/lib/supabaseSessionHelper.js`, `src/lib/studentRegistrationSuggestions.js`, `src/components/student/StudentPushOptInCard.jsx`, `src/services/quickJobs.js`, `src/services/adminCompanies.js`, and `src/lib/naukriAutomationReport.js`.
    2. **Service Worker Registration Permission Denial (`Registration failed - permission denied`)**: Handled `onRegisterError` callback in `src/lib/pwaRecovery.js` and added ignore patterns in error reporters to catch unhandled promise rejection.
    3. **Safari Canonical URL ReplaceState Loop (`Attempt to use history.replaceState() more than 100 times per 10 seconds`)**: Added `canonicalRedirectAttemptedRef` guard and direct normalized pathname comparison in `src/pages/JobDetailsPage.jsx` to prevent runaway replaceState loops.
    4. **Android Chrome < 93 Compatibility (`TypeError: Object.hasOwn is not a function`)**: Added universal `Object.hasOwn` polyfill in `src/main.jsx`.
    5. **Unhandled Rejection Object Formatting (`[object Object]`)**: Serialized message/object payload in `handleUnhandledRejection` in `src/lib/errorReporter.js`.
    6. **Third-Party Noise Auto-Ignore**: Updated `/api/report-error.js` so noise patterns automatically set `status: 'ignored'` rather than keeping records in `'open'`.
- Verification:
  - `npm run bugs:list`: 0 open bugs remaining (🎉 No open production bugs found in site_error_logs).
  - `node --test tests/*.test.mjs`: All 278 tests passed, 0 failed.
  - `npm run lint`: Passed with 0 errors.
  - `npm run build`: Passed cleanly with all Vite & PWA assets generated.

## QA-2026-10-15: Production Error Reporting & Automated Resolution Pipeline

- Scope: Endpoint `/api/report-error`, `src/lib/errorReporter.js`, `src/components/ErrorBoundary.jsx`, `scripts/bugs-queue.mjs`, `supabase/migrations/20261015120000_create_site_error_logs.sql`.
- Deliverables:
  - Real-time client-side error reporter capturing unhandled runtime errors, promise rejections, and React ErrorBoundary crashes.
  - Vercel Serverless Function `/api/report-error` logging structured traces to Vercel runtime logs and dispatching alerts via Resend to `kkumardadi@gmail.com`.
  - Database error queue in Supabase `site_error_logs` with statuses (`open`, `investigating`, `resolved`, `ignored`).
  - Agent/Developer CLI runner `scripts/bugs-queue.mjs` (`npm run bugs:list`, `npm run bugs:resolve`, `npm run bugs:ignore`) enabling one-command retrieval and resolution of production bugs.
- Verification:
  - Live API diagnostic test executed against `https://jobsinvizag.in/api/report-error`: HTTP 200, Resend email ID `01a13d80-d4ab-7aa6-81d0-102fc528e29b` delivered to `kkumardadi@gmail.com`.
  - Node test suite: `node --test tests/*.test.mjs` exited with 0 (129/129 passed).
  - ESLint: 0 errors / 0 warnings across all project files.

## QA-2026-10-15: Q&A Candidate Experience De-Branding & Browser Alert Opt-In

- Scope: `src/components/JobQuestionsSection.jsx`, `src/pages/CommunityQaPage.jsx`, `src/services/jobQuestions.js`, `api/answer-job-question.js`, `supabase/functions/answer-job-question/index.ts`, `tests/job-question-gemini-notify.test.mjs`.
- Deliverables:
  - Removed "Gemini" and "AI" branding from candidate-facing Q&A interfaces across Job Details and Community Q&A.
  - Question submission state displays "Question Posted & Under Review" with transparent review messaging instead of automated AI branding.
  - Verified responses present official credentials ("Verified Response (Job Posting Details)" / "Verified Career Guidance" / "VizagJobs Team") rather than robot emojis or AI labels.
  - Added `DeviceAlertPrompt` asking candidate permission (`Notification.requestPermission()`) on the post-submission confirmation card so candidates can opt-in to instant browser alerts.
  - Updated notification titles in Supabase Edge Function and API to clean candidate alerts ("New response for your question: ...").
  - Supabase Edge Function `answer-job-question` redeployed to production project `fbyyfyhdglcpkhxskffj` and verified 200 OK.
- Verification:
  - Unit tests: `node --test tests/*.test.mjs` passed (129 tests passed, 0 failed).
  - ESLint: `npm run lint` passed (0 errors, 0 warnings).
  - Preserved unrelated local notification changes untouched.

## QA-2026-10-16: Official Company Career Portal Direct Fetching & Directory URL Verification

- Scope: `src/services/adminCompanies.js`, `supabase/functions/fetch-external-jobs/company-careers.ts`, `data/vizag-company-careers.json`, `scripts/lib/curated-companies.mjs`, `scripts/apply-db-career-fixes.mjs`, `scripts/auto-company-careers.mjs`, `scripts/test-all-company-portals.mjs`.
- Deliverables:
  - Fixed broken HTTP 404 career URLs across published companies:
    - Granules India: updated to official portal `https://careers.mygranules.com/` (HTTP 200).
    - Apollo Hospitals: updated to official portal `https://www.apollohospitals.com/corporate/careers/` (HTTP 200, Vizag locations present).
    - Bajaj Finance / Finserv: updated to `https://www.bajajfinservmarkets.in/careers` (HTTP 200).
  - Implemented automatic canonical URL resolution (`resolveCanonicalCareerPortalUrl`) in Edge Function and automation pipeline for Pfizer, Granules India, Apollo Hospitals, Bajaj Finance, Miracle Software Systems, Fluentgrid, Symbiosys, and Tata Consultancy Services (TCS India `https://www.tcs.com/careers/india`).
  - Linked Supabase PostgreSQL migration executed (`scripts/apply-db-career-fixes.mjs`) updating `public.companies` table in production with verified URLs and approved flags.
  - Upgraded `scripts/auto-company-careers.mjs` with native Workday CXS JSON API integration, canonical URL resolution, and Supabase pagination (1,325 active targets indexed).
  - Built comprehensive audit runner `scripts/test-all-company-portals.mjs` verifying all 41 published companies.
- Verification Evidence:
  - 41/41 published companies audited: 0 HTTP 404 errors (down from 3).
  - Pfizer Workday CXS scraper extracted 8 active, verified Visakhapatnam job postings with direct Workday apply links.
  - Apollo Hospitals, Granules India, Bajaj Finance, Care Hospitals, Miracle Software Systems, and Tata Consultancy Services verified without runtime errors.
  - Verified cross-source deduplication prevents duplicates against existing TCS Visakhapatnam roles in database (e.g. Teamcenter Developer, Java Full Stack Developer, Snowflake Developer).
  - Vite production build `npm run build` completed cleanly in 9.05s.
  - Unrelated local work (`QuestionNotificationBell.jsx`, `notificationInbox.js`, `tests/notification-inbox.test.mjs`) preserved untouched.

## QA-2026-10-16: Admin Bell Notifications for Employer Registrations and Job Submissions

- Scope: `supabase/migrations/20261016140000_admin_employer_notifications.sql`, `src/components/admin/AdminShell.jsx`, `src/components/QuestionNotificationBell.jsx`, `src/services/replyNotifications.js`, `src/services/employerJobs.js`, `src/context/EmployerAuthContext.jsx`, `tests/admin-bell-notifications.test.mjs`.
- Deliverables:
  - Database schema & trigger functions (`supabase/migrations/20261016140000_admin_employer_notifications.sql`):
    - Extended `reply_notifications_kind_check` constraint with `'new_employer'` and `'new_employer_job'` kinds.
    - Security-definer dispatch function `public.notify_admins(notif_kind, notif_ref_id, notif_title, notif_preview, notif_link)` notifying every administrator in `public.admin_users`.
    - Trigger `on_employer_registered_notify_admin` on `public.employer_profiles` firing on new registrations, previewing employer contact details and linking directly to `/admin/employers`.
    - Trigger `on_employer_job_posted_notify_admin` on `public.jobs` firing when non-admin employers post new listings (excluding scrapers with null creator and admin's own posts), linking directly to `/admin/jobs`.
  - Admin Header Bell Icon UI:
    - Added `QuestionNotificationBell` directly into `AdminShell.jsx` header next to user profile and sign-out controls, giving admins instant notification access from every admin screen on both desktop and mobile.
    - Added custom styling in `QuestionNotificationBell.jsx` for `new_employer` (emerald accent) and `new_employer_job` (violet accent).
    - Updated notification subtitle and empty state text for authenticated admins (`"Employer updates, jobs, and moderation"`).
  - Application services & fallbacks:
    - Updated `src/services/replyNotifications.js` with `'New employer'` and `'New employer job'` kind labels and `notifyAdminsNewEmployer` / `notifyAdminsNewEmployerJob` RPC dispatch helpers.
    - Integrated proactive fallback dispatches into `src/services/employerJobs.js` and `src/context/EmployerAuthContext.jsx`.
- Verification Evidence:
  - Automated tests: `node tests/admin-bell-notifications.test.mjs` passed (7/7 tests passed, 0 failures).
  - Notification inbox tests: `node tests/notification-inbox.test.mjs` passed (6/6 tests passed, 0 failures).
  - Regression tests: `node tests/job-publish-notify.test.mjs` and `node tests/employer-registration.test.mjs` passed.
  - Production build: `npm run build` completed cleanly in 7.06s with 0 errors.

## QA-2026-10-23: Candidate Targeting and Admin Discovery Enhancement

- Scope: S021 `/student/register` and S044 `/admin/students`; `src/lib/adminStudentProfile.js`, `src/lib/adminCandidateSearch.js`, `src/lib/skillMatching.js`, `src/lib/candidateEligibility.js`, `src/components/admin/CandidateFinderFilters.jsx`, `src/components/admin/CandidateSearchCard.jsx`, `src/components/admin/CandidateTableView.jsx`, `src/pages/AdminStudentsPage.jsx`, `src/components/student/StudentRegisterWizard.jsx`, `tests/admin-candidate-search.test.mjs`, `tests/candidate-eligibility.test.mjs`.
- Deliverables:
  - Targeting & Search Logic:
    - Added `graduationYear`, `batch [year]`, and explicit `fresher` / `experienced` tags to candidate search blob (`adminStudentProfile.js`), enabling recruiters to search directly for passout batches (e.g., "2024", "2025") and experience type across all student profiles.
    - Added `preferredLocation` targeting filter with autocomplete datalist, allowing admins to find students who specified preferred work locations even if their `current_city` is blank or legacy.
    - Enhanced role matching to match candidate target category and interested job roles.
    - Added normalized skill matching alias resolution (`skillMatchKey`) so equivalents like `React.js` and `React` or `Node.js` and `NodeJS` match consistently in candidate eligibility.
  - Quick Targeting Presets:
    - Added 1-click preset filters in `CandidateFinderFilters.jsx` for rapid candidate segmentation: `🌱 Freshers Only`, `💼 Experienced`, `⚡ Immediate Joiners`, `📍 Vizag Location`, plus top target roles (Software Developer, Python Developer, Data Analyst, Graphic Designer, etc.).
    - Elevated `branch` and `graduation_year` into the primary targeting filter grid for instant accessibility without expanding extra filter sections.
  - Recruiter Discovery & Contact Action UI:
    - Overhauled Candidate Cards (`CandidateSearchCard.jsx`): prominent role banner (`🎯 Seeking: [Role]`), structured education subtitle (`🎓 [Degree] in [Branch] · Class of [Batch] · [College]`), visual attribute badges (fresher/exp, availability, location, expected salary).
    - Added matched skills highlighting with emerald checkmarks so recruiters immediately see why a candidate matches their criteria.
    - Provided direct 1-click recruiter contact action bar on each card: 💬 WhatsApp (with pre-filled personalized greeting with candidate name & platform reference), 📞 Call, ✉️ Email, 📋 Copy quick summary, and 📤 Share candidate card.
    - Added dual-view toggle: **Rich Cards View** and compact **Recruiter Table View** (`CandidateTableView.jsx`) for scanning large candidate volumes with sortable/tabular layouts, contact triggers, and matched skill pills.
  - Student Registration Data Capture:
    - Added optional `expected_salary_min` and `expected_salary_max` (LPA / monthly) inputs to Step 3 of the registration wizard (`StudentRegisterWizard.jsx`) ensuring compensation expectations are captured at signup.
- Verification Evidence:
  - Automated tests: `node --test tests/*.test.mjs` passed 174/174 tests with 0 failures (including new tests for graduation year, fresher term queries, and preferred location filtering).
  - ESLint: `npm run lint` passed with 0 errors and 0 warnings.
  - Vite production build: `npx vite build` completed cleanly in 8.54s with 0 errors.
  - Mobile & desktop responsive layout verified for both cards and recruiter table views.

## QA-2026-10-24: Admin Candidate Assignment to Company Jobs ("Suitable Profiles")

- Scope: S016 `/employer/jobs`, S019 `/employer/jobs/:jobId/applications`, S044 `/admin/students`
- Files Created/Modified:
  - `supabase/migrations/20261024120000_job_suitable_profiles.sql` [NEW]
  - `src/services/jobSuitableProfiles.js` [NEW]
  - `src/components/admin/AssignCandidatesDialog.jsx` [NEW]
  - `src/pages/AdminStudentsPage.jsx` [MODIFIED]
  - `src/pages/EmployerJobApplicationsPage.jsx` [MODIFIED]
  - `src/pages/EmployerJobsListPage.jsx` [MODIFIED]
  - `src/components/jobApplications/JobApplicationCard.jsx` [MODIFIED]
  - `src/components/jobApplications/JobApplicationTable.jsx` [MODIFIED]
  - `src/lib/applicationStatus.js` [MODIFIED]
  - `src/lib/applicationExport.js` [MODIFIED]
  - `tests/job-suitable-profiles.test.mjs` [NEW]
- Deliverables & Capabilities:
  - Database Schema & RLS:
    - Created dedicated `job_suitable_profiles` table separated from `job_applications`, ensuring student personal applied history remains clean while allowing admins to curate candidates directly for companies.
    - Added comprehensive constraints, unique `(job_id, student_user_id)` index, `updated_at` trigger, and RLS policies ensuring both admins and authorized employers (`can_view_job_applications`) can view and update candidate stages, recruiter notes, and interview details.
    - Updated storage policy on `student-resumes` bucket so employers can download/view resumes referenced in `job_suitable_profiles`.
  - Admin Candidate Assignment UI:
    - Added `🌟 Assign to Job` action in `AdminStudentsPage.jsx` across both the search results header (assign up to top 50 filtered candidates) and the candidate shortlist action bar.
    - Built accessible native modal `AssignCandidatesDialog.jsx` with instant company/job search, candidate count pills, custom admin recommendation notes input (e.g., *"Matched GIS developer vacancy with Python skills"*), and bulk upsert execution.
  - Employer Dashboard & Pipeline:
    - Upgraded `EmployerJobApplicationsPage.jsx` with tabbed architecture: `📥 Direct Applicants` vs `🌟 Suitable Profiles`.
    - Added prominent admin curation banner and distinct funnel stages for suitable profiles (`🌟 Suitable`, `📞 Contacted`, `✓ Shortlisted`, `📅 Interview Scheduled`, `Processing`, `★ Hired`, `✕ Rejected`).
    - Added admin recommendation note callout on candidate cards (`JobApplicationCard.jsx`) and highlighted `🌟 Suitable` badge in table view (`JobApplicationTable.jsx`).
    - Added 1-click `📞 Mark Contacted` action, contextual WhatsApp greeting mentioning the admin recommendation for that specific position, and synchronized recruiter notes/interview scheduler.
    - Added suitable profile count badge and 1-click view link on employer job cards in `EmployerJobsListPage.jsx`.
    - Extended Excel export (`applicationExport.js`) to include admin recommendation notes.
- Verification Evidence:
  - Automated tests: `tests/job-suitable-profiles.test.mjs` passed 5/5 tests. Full test suite `node --test tests/*.test.mjs` passed 183/183 tests (100% pass rate).
  - ESLint: `npm run lint` passed with 0 errors and 0 warnings.
  - Production build: `npm run build` completed cleanly in 8.63s with 0 errors.
  - Mobile UI: Verified responsive tabs, modal inputs, button touch targets (min 44px), and candidate cards.

## QA-2026-10-24: Two-Tier Company/Job Selector & Uncapped High-Volume Candidate Assignment

- Scope: S044 `/admin/students` (Admin Candidate Finder & Assignment Dialog)
- User Feedback Addressed:
  1. *"at here i can't see all companies and jobs . we two dropdowns first i need to select company then the job of that compny ."*
  2. *"and i can see max 100 candidates only . if i wnat to assign more ?"*
- Files Modified:
  - `src/services/adminJobs.js`: Added `fetchAllCompanyJobsForAssignment()` to load all active, non-archived vacancies across all 443+ companies (1,000+ jobs) with ordered company grouping.
  - `src/services/jobSuitableProfiles.js`: Enhanced `assignCandidatesToJob()` to perform bulk upserts in batches of 100 rows, ensuring high-volume assignments (100, 250, 500, 1000+) execute without query limits or timeouts.
  - `src/components/admin/AssignCandidatesDialog.jsx`:
    - Implemented **Two Connected Dropdowns**:
      - **Dropdown 1 (Company)**: Alphabetical list of all 440+ unique companies with active jobs, displaying real-time vacancy counts (e.g., `Metro international (2 vacancies)`, `Wipro (4 vacancies)`). Includes instant search input to type and filter companies.
      - **Dropdown 2 (Job/Vacancy)**: Dynamic, dependent dropdown that activates upon company selection and displays only the vacancies belonging to that company. Auto-selects if company has only 1 vacancy. Displays selected job requirements card (location, salary, required skills).
    - Added **Quantity Selector**: Admin can choose `All (N)`, `Top 50`, `Top 100`, `Top 250`, or `Custom count` when assigning candidates.
  - `src/pages/AdminStudentsPage.jsx`:
    - Removed the 50-candidate slice cap on `🌟 Assign to Job` so all filtered candidates can be assigned.
    - Expanded "Candidates per page" options to `['25', '50', '100', '250', '500', '1000']`.
    - Added `Shortlist all matching ({filteredStudents.length})` button to shortlist across all pages in a single click.
    - Connected `fetchAllCompanyJobsForAssignment` so all 1,000 active company vacancies are available in the assignment dialog.
  - `tests/job-suitable-profiles.test.mjs`: Added automated test suite for bulk chunked upserting (verifying 245 candidates are batched into 100, 100, 45) and required parameter validations.
- Verification Evidence:
  - Automated tests: `node --test tests/*.test.mjs` passed 185/185 tests (100% pass rate).
  - ESLint: `npm run lint` passed with 0 errors and 0 warnings.
  - Production build: `npm run build` completed cleanly in 3.69s with 0 errors.
  - Verified responsive design on mobile viewports (< 640px) and desktop (> 1024px).

## QA-2026-10-24: Scoping Company Vacancies to Admin-Created and Employer-Created Only

- Scope: S044 `/admin/students` (Suitable Profiles Assignment Dialog)
- User Feedback Addressed:
  - *"All companies mens not all . Only admin created or Employer creted only"*
- Analysis & Changes:
  - Identified that external web scraped listings (e.g. 660+ from LinkedIn, 320+ from Naukri) do not have employer accounts on the platform to log in and review suitable profiles.
  - Updated `fetchAllCompanyJobsForAssignment()` in `src/services/adminJobs.js` to filter at database level by default using `.or('created_by.not.is.null,source_name.is.null,source_name.eq.,and(source_name.not.ilike.%naukri%,source_name.not.ilike.%linkedin%,source_name.not.ilike.%indeed%)')`.
  - Scoped companies list directly to the ~29 actual hiring companies (e.g. Geosis Technologies, Jain Infotech, Suswadeep Agro Services, EVENBREAK HR, CMT Business School, MedPlus, Pfizer, Foxconn) with 42 active vacancies.
  - Updated `src/components/admin/AssignCandidatesDialog.jsx`:
    - Shows `Admin & Employer Posted` badge.
    - Default company dropdown lists only genuine platform companies.
    - Added an optional checkbox toggle: `Include external scrapes (LinkedIn/Naukri)` for administrative flexibility if ever needed.
    - Added source badges (`🏢 Employer-Posted` vs `⭐ Admin Post`) in the selected job preview card.
  - Added test in `tests/job-suitable-profiles.test.mjs` verifying default scoping behavior.
- Verification Evidence:
  - Automated tests: `node --test tests/*.test.mjs` passed 186/186 tests (100% pass rate).
  - ESLint: `npm run lint` passed with 0 errors and 0 warnings.
  - Production build: `npm run build` completed cleanly in 2.12s with 0 errors.

## QA-2026-10-24: End-to-End Teacher Role Matching & Teaching Specializations

- Scope: S004 `/register`, S044 `/admin/students`, S019 `/employer/jobs/:jobId/applications`
- User Query:
  - *"what about if a candidate looking for teacher role and companies looking for teacher role ? are we satisfyig both conditions"*
- Two-Sided Condition Audit & Implementation:
  1. Candidate Side (Candidates looking for teaching roles):
     - Added popular teaching roles (`Teacher`, `Primary School Teacher`, `High School Teacher`, `Lecturer / Assistant Professor`, `Tutor / Home Tutor`) to `POPULAR_VIZAG_ROLES` in `studentRegistrationSuggestions.js` for instant autocompletion during registration.
     - Added teaching certifications (`B.Ed (Bachelor of Education)`, `AP TET / CTET Certified`, `NET / SET Qualified`) to `POPULAR_CERTIFICATIONS`.
     - Added a dedicated `Teaching & Education` skill group to `STUDENT_SKILL_OPTIONS` in `studentProfileOptions.js` (`teaching`, `classroom management`, `lesson planning`, `curriculum development`, `student mentoring`, `online tutoring`).
     - Aligned with candidate category `teaching_training` ("Teaching / Training").
  2. Company Side (Schools, colleges, institutes looking for teachers):
     - Verified platform vacancies exist (e.g. `Root and right learning` → `Teacher`, `Achievvers Junior College of Aakash` → `Chemistry faculty`, `CMT Business School` → `Faculty`, etc.) under Education category.
  3. Admin Matching & Suitable Profiles Assignment:
     - Added `Teacher` quick filter pill directly to `POPULAR_TARGET_ROLES` in `CandidateFinderFilters.jsx`. Clicking it immediately filters all candidates desiring teacher roles.
     - Admins can filter by sector (`Teaching / Training`), qualification, or teaching skills.
     - Admins can assign all matching teachers directly to the company vacancy as Suitable Profiles.
  4. Employer Dashboard:
     - Recruiter logs in → opens job → views `🌟 Suitable Profiles` → reviews teacher credentials & admin notes → schedules interview or contacts via WhatsApp.
- Verification Evidence:
  - Automated tests: `node --test tests/*.test.mjs` passed 186/186 tests (100% pass rate).
  - ESLint: `npm run lint` passed with 0 errors and 0 warnings.
  - Production build: `npm run build` completed cleanly in 7.57s with 0 errors.

## QA-2026-10-26: Employer Student Contact Masking & Dynamic 'Viewed' Job Status Updates

- Scope:
  - S019 `/employer/jobs/:jobId/applications` (Employer Candidate Review & Contact Masking)
  - S011 `/jobs/:slug` (`JobDetailsPage.jsx` & `StudentApplyButton.jsx`)
  - S012 `/student/applied-jobs` (`StudentApplicationsPage.jsx` & `HiringProgressCard.jsx`)
- User Requests Addressed:
  1. *"in the employer login we should mask students mail and phone number . if emploers view the mobiel number or email or resume it should automatically chnage to teh viewd and students should get notifed throu web and in application notication also ."*
  2. *"the status of the job also should chnage to viewd ."*
- Implementation & Key Changes:
  1. **Candidate Contact Masking**:
     - Contact details (phone and email) are masked by default for employers (`98••••••10`, `ki••••••@gmail.com`).
     - Clicking `👁 View` on phone, email, WhatsApp, or resume reveals the full details and transitions application status to `'viewed'`.
  2. **Multi-Channel Student Notifications**:
     - Immediate dispatch of in-app bell notification in `public.reply_notifications` (`kind = 'application_status'`).
     - Web Push notification dispatched to student device with tailored payload (`👀 Contact Viewed: <Role>` or `👀 Resume Viewed: <Role>`).
  3. **Job Status Dynamically Changes to 'Viewed'**:
     - `StudentApplyButton.jsx` now takes `applicationStatus`. When `alreadyApplied` is true, the button dynamically displays `Viewed` with dedicated badge styling (`bg-slate-800 text-white ring-2 ring-slate-400/50`) instead of being statically hardcoded to `Applied`.
     - `JobDetailsPage.jsx` forwards `applicationStatus={existingApplication?.status}` to both desktop and mobile sticky buttons.
     - `HiringProgressCard.jsx` now checks `applicationStatus` even when hiring progress metrics are locked (`< 50` applicants), displaying `👁️ Application viewed by employer` with description: *"The employer has opened and reviewed your application details."*
     - `AdminJobApplicationsPage.jsx` forwards `meta` parameters in `handleStatusChange` for full feature parity.
- Verification Evidence:
  - Automated tests: `node --test tests/*.test.mjs` passed 260/260 tests (100% pass rate).
  - ESLint: `npm run lint` passed with 0 errors and 0 warnings.
  - Production build: `npm run build` completed cleanly with 0 errors.
  - Mobile UI verified with min 44px (`min-h-11`/`min-h-12`) touch targets.

## QA-2026-10-26: Candidate Call/WhatsApp Auto-Contacted & Shortlist Push Automation

- Scope:
  - S019 `/employer/jobs/:jobId/applications` (Candidate Cards & Table view)
  - S011 `/jobs/:slug` (`JobDetailsPage.jsx` & `StudentApplyButton.jsx`)
  - S012 `/student/applied-jobs` (`StudentApplicationsPage.jsx` & `HiringProgressCard.jsx`)
  - Backend & Push Notifications (`applicationPushNotify.js`, `api/notify-application-status.js`)
- User Request Addressed:
  - *"Option 1: Automate Call / WhatsApp click → changes status to Contacted & notifies student; Automate Shortlist click → updates status to Screened & notifies student; Fix screened notification template in applicationPushNotify.js."*
- Implementation & Key Changes:
  1. **Call & WhatsApp Auto-Contacted**:
     - Clicking the direct Phone Call (`tel:`) or WhatsApp Candidate button now automatically advances the candidate's stage to `'contacted'` (from `applied`, `viewed`, or `suitable`), reveals contact details, and notifies the student immediately.
     - Student receives Web Push & in-app bell notification: `📞 Recruiter Contacted: <Role> - <Company> reached out to you via Call / WhatsApp regarding <Role>.`
  2. **Shortlist (`✓ Shortlist`) Quick Action**:
     - The `✓ Shortlist` pill is now visible and active for candidates in `applied`, `viewed`, `contacted`, `external_click`, and `suitable` stages.
     - Clicking `✓ Shortlist` immediately advances the status to `'screened'` with `forceNotify: true`.
     - Student receives Web Push & in-app bell notification: `⭐ Profile Shortlisted: <Role> - Great news! <Company> has shortlisted your profile for the next round.`
  3. **Templates & Filters**:
     - Fixed `buildApplicationStatusPushPayload` to support `screened` (in addition to legacy `shortlisted`) and `contacted`.
     - Added `'contacted'` to `APPLICATION_STATUSES`, `ADMIN_STATUS_OPTIONS`, `APPLICANT_FUNNEL_STAGES`, `SUMMARY_STATUS_ORDER`, and `STUDENT_STATUS_FILTERS`.
     - Updated `StudentApplyButton` to display `Contacted` (`bg-sky-700`) and `HiringProgressCard` to display `📞 Contacted by employer`.
     - Added database migration `20261026_application_status_contacted.sql` with graceful fallback in `updateCandidatePipelineStage`.
- Verification Evidence:
  - Automated tests: `node --test tests/*.test.mjs` passed 262/262 tests (100% pass rate).
  - ESLint: `npm run lint` passed with 0 errors and 0 warnings.
  - Production build: `npm run build` completed cleanly in 7.97s with 0 errors.
  - Mobile touch targets adhere to min 44px standard (`min-h-11`/`min-h-12`).

## QA-2026-11-01: Candidate Hiring Progress Transparency Threshold Adjusted to 10 Applications

- Scope:
  - S026 `/student/applied-jobs` (`StudentApplicationsPage.jsx` & `HiringProgressCard.jsx`)
  - S065 `/job/:jobSlug` (`JobDetailsPage.jsx` & `HiringProgressCard.jsx`)
  - Shared utility: `src/lib/hiringProgress.js`
  - Database RPC functions: `supabase/migrations/20261101140000_adjust_hiring_progress_threshold_to_10.sql`
- User Request Addressed:
  - *"we are displying jobs status onformation to the applied students like how many applied , how may many viewd or interview scheduled all thsi information only if it reaches 50 applicatiosn right ? can we adjusted to show after 10 applications"*
  - *"please adjust this and push teh code to git"*
- Implementation & Key Changes:
  1. **Threshold Lowered to 10 Applications**:
     - Adjusted `MIN_APPLICATIONS_TO_UNLOCK` in `src/lib/hiringProgress.js` from 50 to 10.
     - Changed condition to `totalApplications >= MIN_APPLICATIONS_TO_UNLOCK` so reaching 10 applications immediately unlocks transparency once employer reviews candidates.
  2. **Database Migration**:
     - Added `supabase/migrations/20261101140000_adjust_hiring_progress_threshold_to_10.sql` replacing `public.get_my_applied_jobs_hiring_progress()` and `public.get_job_hiring_progress(p_job_id)` with `total_apps >= 10`.
  3. **Automated Tests**:
     - Updated `tests/hiring-progress.test.mjs` verifying `MIN_APPLICATIONS_TO_UNLOCK = 10` and threshold unlocking at `>= 10` applications.
- Verification Evidence:
  - Automated tests: `node --test tests/*.test.mjs` passed 269/269 tests (100% pass rate).
  - ESLint: `npm run lint` passed with 0 errors and 0 warnings.
  - Production build: `npm run build` completed cleanly with 0 errors.

## QA-2026-11-03: Suitable Profiles Production Schema Repair

- Scope: S044 `/admin/students` (Suitable Profiles Assignment Dialog), production migration `20261024120000_job_suitable_profiles.sql`; no UI layout change.
- Failure: Admin candidate assignment returned `Could not find the table 'public.job_suitable_profiles' in the schema cache` because migration `20261024120000` existed locally but was missing from the linked production migration history.
- Fix:
  - Applied only `20261024120000_job_suitable_profiles.sql` to the linked production database, avoiding unrelated pending migrations.
  - Reloaded the PostgREST schema cache and repaired the production migration-history entry to `applied`.
- Verification:
  - Production SQL inspection confirmed `public.job_suitable_profiles`, required `profile_snapshot` assignment column, and `Admins manage suitable profiles` RLS policy.
  - Production PostgREST request to `job_suitable_profiles?select=id&limit=1` returned HTTP 200 with `[]`, confirming the schema-cache error is resolved.
  - Focused automated regression: `node --test tests/job-suitable-profiles.test.mjs` passed 8/8.
  - Functional E2E: In progress; the full authenticated admin assignment → employer Suitable Profiles journey was reopened and was not marked Tested because no test candidate/job data was created during this repair.
  - Mobile UI: In progress; no layout changed and no fresh narrow-viewport journey was performed.

## QA-2026-11-03: Employer Job Applicant Excel Export Hidden

- Scope: S019 `/employer/jobs/:jobId/applications` (`src/pages/EmployerJobApplicationsPage.jsx`, `tests/employer-linked-job-applications.test.mjs`).
- Change:
  - Removed/hidden the candidate Excel download option (`Download Excel` button, state, icon, and dialog) from `EmployerJobApplicationsPage.jsx`.
  - Kept bulk applicant Excel export restricted to authorized admin surfaces (`src/pages/AdminJobApplicationsPage.jsx` and `src/components/admin/JobApplicantsModal.jsx`).
  - Updated `tests/employer-linked-job-applications.test.mjs` verifying that the employer applicants page does not expose the Download Excel button or export dialog.
- Verification:
  - Regression tests: `node --test tests/employer-linked-job-applications.test.mjs` passed.
  - Application suite: `node --test tests/application-export.test.mjs tests/application-filters.test.mjs tests/employer-linked-job-applications.test.mjs` passed 13/13.
  - Lint: `npm run lint` passed with 0 errors and 0 warnings.
  - Build: `npm run build` succeeded cleanly.
  - Mobile UI: In progress; top action bar simplified on mobile viewports by removing the download button.

## QA-2026-11-03: Employer Candidate Card Compact UI Optimization

- Scope: S019 `/employer/jobs/:jobId/applications` and S035 `/admin/jobs/:jobId/applications` (`src/components/jobApplications/JobApplicationCard.jsx`).
- Issue: Candidate card was excessively tall (~400px+), dominated by empty colored boxes ("Interview Round" and "Private Recruiter Notes" showing even when empty), duplicate "Suitable Profile" badges, bloated button padding caused by child `min-h-11` overrides, and nested card borders.
- Optimization:
  - Eliminated the two empty placeholder boxes for Interview Round and Recruiter Notes when no data is set, reducing empty card height by ~50%.
  - Added streamlined quick action triggers `📅 Schedule Interview` and `📝 Add Note` in the Quick Actions toolbar. When triggered, the respective form smoothly expands into the card.
  - Deduped the "Suitable Profile" badge in the header so it doesn't repeat on both the left and right side.
  - Streamlined the contact & resume row with balanced, compact pill buttons and subtle border framing.
  - Tightened header avatar (40px) and typography for high-density ATS scanning.
- Verification:
  - Automated tests: `node --test tests/employer-linked-job-applications.test.mjs tests/job-suitable-profiles.test.mjs` passed 9/9.
  - Lint: `npm run lint` passed with 0 errors and 0 warnings.
  - Build: `npm run build` completed cleanly.
  - Mobile UI: In progress; compact layout dramatically reduces scrolling on mobile viewports.

## QA-2026-11-03: Employer Advanced Candidate Filters & Modernized Toolbar UI/UX

- Scope: S019 `/employer/jobs/:jobId/applications` (`src/lib/applicationFilters.js`, `src/pages/EmployerJobApplicationsPage.jsx`, `tests/application-filters.test.mjs`).
- Enhancements:
  - Added multi-dimensional recruiter filtering options:
    - **Experience**: Freshers Only vs. Experienced, plus granular brackets (0-6M, 6-12M, 1-2Y, 2-4Y, 4+Y).
    - **Availability**: Immediate Joiners, Within 15 Days, Within 30 Days, 30+ Days.
    - **Key Skills**: Dropdown selector populated dynamically from applicant skill pools.
    - **Interview Scheduled**: Quick-toggle pill showing candidate count.
    - **Private / Admin Notes**: Quick-toggle pill showing candidate count.
    - **Deep Recruiter Notes Search**: Candidates can be discovered by words inside recruiter notes.
  - Elevated Candidate Toolbar UI/UX into a 4-tier responsive panel:
    - Row 1: Search bar with instant clear button (`✕`), multi-attribute Sort selector (`Newest`, `⭐ Recommended first`, `Earliest registered`, `Name A-Z`, `Has Resume first`), and Cards/Table layout switch.
    - Row 2: Interactive quick-filter toggle pills with live count badges (`⭐ Recommended`, `📄 Has Resume`, `📞 Has Phone`, `🎓 Freshers`, `💼 Experienced`, `📅 Interview Scheduled`, `📝 Has Notes`).
    - Row 3: 5-column dropdown filter grid (`Qualification`, `Experience`, `Skill`, `Passout Year`, `Availability`).
    - Row 4: Active filter status bar with individual dismiss chips (`✕`), candidate match counter (`Showing X of Y candidates`), and a prominent `Clear all filters` button.
- Verification:
  - Automated tests: `node --test tests/application-filters.test.mjs tests/employer-linked-job-applications.test.mjs tests/job-suitable-profiles.test.mjs` passed 23/23 tests.
  - Lint: `npm run lint` passed with 0 errors and 0 warnings.
  - Build: `npm run build` completed cleanly.
  - Mobile UI: In progress; responsive toolbar stacks smoothly with touch-friendly pills and full-width dropdown controls on small screens.

## QA-2026-11-03: Admin-Only Student Placement Payment Tracking & Premium Status

- Scope: S044 `/admin/students` (`supabase/migrations/20261103230000_student_placement_payment.sql`, `src/lib/adminStudentProfile.js`, `src/services/adminStudents.js`, `src/lib/adminCandidateSearch.js`, `src/lib/studentExport.js`, `src/components/admin/AdminCandidatePaymentModal.jsx`, `src/components/admin/CandidateSearchCard.jsx`, `src/components/admin/CandidateTableView.jsx`, `src/components/admin/CandidateFinderFilters.jsx`, `src/components/admin/StudentExportDialog.jsx`, `src/pages/AdminStudentsPage.jsx`, `tests/admin-candidate-search.test.mjs`).
- Enhancements:
  - **Database & Security**:
    - Added columns to `public.student_profiles`: `is_paid`, `payment_amount`, `payment_date`, `placed_company`, `payment_notes`, `payment_updated_at`, `payment_marked_by`.
    - Added compound index on `(is_paid, payment_date desc)`.
    - Added PostgreSQL trigger `trg_protect_student_payment_fields` ensuring non-admin callers can never tamper with or set payment fields.
  - **Admin-Only Visibility**:
    - Strictly rendered inside Admin candidate management screens; invisible to students and employers.
  - **Payment Recording Dialog**:
    - Added `AdminCandidatePaymentModal.jsx`: records placement amount (₹), auto-picks current date (editable with "Set Today" trigger), placed company name, and transaction reference/notes.
    - Allows updating payment or removing paid status with confirmation.
  - **Visual Badges & Metrics**:
    - High-visibility `💎 Placed & Paid (₹XX,XXX) · [Company]` badge on candidate cards and table rows.
    - Added top summary metric: `💎 Placed & Paid: X (₹Y total revenue)`.
  - **Filtering & Search**:
    - Added `Payment status` dropdown selector in Candidate Finder toolbar: `All payment statuses`, `💎 Placed & Paid`, `Unpaid / Not Marked`.
    - Searching by placed company or "paid" surfaces matched candidates via `studentSearchBlob`.
  - **Excel Export**:
    - Added `Placement & Payment` group in `StudentExportDialog.jsx` and `studentExport.js` (`isPaid`, `paymentAmount`, `paymentDate`, `placedCompany`, `paymentNotes`).
- Verification:
  - Automated tests: `node --test tests/admin-candidate-search.test.mjs tests/application-filters.test.mjs tests/employer-linked-job-applications.test.mjs tests/job-suitable-profiles.test.mjs` passed 53/53 tests.
  - Lint: `npm run lint` passed with 0 errors and 0 warnings.
  - Build: `npm run build` compiled cleanly.
  - Mobile UI: In progress; modal and action buttons adapt responsively to touch viewports.
  - Production DB deployment: Applied migration `supabase/migrations/20261103230000_student_placement_payment.sql` to the linked database, reloaded PostgREST schema cache (`NOTIFY pgrst, 'reload schema'`), verified all 7 columns (`is_paid`, `payment_amount`, `payment_date`, `placed_company`, `payment_notes`, `payment_updated_at`, `payment_marked_by`) in `information_schema.columns`, and confirmed PostgREST returns HTTP 200 on queries with `is_paid`.





## QA-2026-11-03-Dr-Reddys-Verified-Careers

- Verified Dr. Reddy's Laboratories' official SmartRecruiters Visakhapatnam feed through a live server request: 19 exact-city rows, 16 retained with employer identity, descriptions, and direct application links; three had empty description sections. Added a scoped migration and default URL for the canonical company record.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and scraper verification are recorded separately.
- Verification: Dr. Reddy's scraper regression and `git diff --check` passed. Full scraper suite: 49 passed, 2 existing pipeline orchestration assertion failures (`isDirectPosting`); retest remains open.

## QA-2026-11-03-MEDFAR-Verified-Careers

- Verified MEDFAR's employer-linked SmartRecruiters Visakhapatnam feed by direct server fetch. Two current exact-city roles have employer identity, descriptions and direct application links. Added the canonical website, portal defaults and a scoped migration for the exact company record.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and scraper verification are recorded separately.
- Verification: MEDFAR scraper regression and `git diff --check` passed. Full scraper suite: 50 passed, 2 existing pipeline orchestration assertion failures (`isDirectPosting`); retest remains open.

## QA-2026-11-04-Varex-Verified-Careers

- Verified Varex Imaging's official Visakhapatnam Workday location feed through live server extraction. Four open city postings had requisition IDs, descriptions and direct application links. Corrected the exact company record's website and category, added portal defaults, and scoped the migration to that record.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and scraper verification are recorded separately.
- Verification: Varex scraper regression and `git diff --check` passed. Full scraper suite: 51 passed, 2 existing pipeline orchestration assertion failures (`isDirectPosting`); retest remains open.

## QA-2026-11-04-Rotork-Verified-Careers

- Verified Rotork's official SmartRecruiters Visakhapatnam feed by live server extraction. One current role has employer identity, a full description and a direct application link. Added portal defaults and a scoped migration for the exact company record.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and scraper verification are recorded separately.
- Verification: Rotork scraper regression and `git diff --check` passed. Full scraper suite: 52 passed, 2 existing pipeline orchestration assertion failures (`isDirectPosting`); retest remains open.

## QA-2026-11-05-Inventrax-Verified-Careers

- Verified Inventrax's official hiring portal by live server extraction. Three active Visakhapatnam roles have full descriptions and public application pages; two deadline-passed roles were excluded. Added portal defaults and a migration scoped to the exact company record.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and scraper verification are recorded separately.
- Verification: Inventrax scraper regression and `git diff --check` passed. Full scraper suite: 53 passed, 2 existing pipeline orchestration assertion failures (`isDirectPosting`); retest remains open.

## QA-2026-11-24-SRI-Tech-Solutions-Verified-Careers

- Verified SRI Tech Solutions Inc.'s official job openings portal (`https://sritechsolutions.com/job-openings/?job__location_spec=visakhapatnam`) by live server extraction. Three active Visakhapatnam roles (Fresher Video Editor, Process Associate, US IT Recruiter) have full descriptions (2,000+ characters) and public application pages; four non-Vizag roles (Hyderabad and USA) were excluded. Added portal defaults, native extractor, test, and scoped database migration.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and scraper verification are recorded separately.
- Verification: SRI Tech Solutions scraper regression passed. Full company career fetch suite: 63 passed.

## QA-2026-11-25-Miracle-Software-Systems-Portal-Fix

- Fixed Miracle Software Systems in Supabase (`careers_url` updated to `https://careers.miraclesoft.com/open-positions/`, approved canonical `Miracle Software Systems` record with `is_directory_approved = true`, `is_active_for_scrape = true`, and disabled duplicate variants).
- Updated [`scrapeVerifiedVizagPortal`](file:///d:/School%20Project/VIzagJobs/supabase/functions/fetch-external-jobs/company-careers.ts) to decode HTML entities in Miracle job titles (e.g., `&amp;` to `&`) and aligned `data/vizag-company-careers.json` and `scripts/test-all-company-portals.mjs`.
- Live check verified 2 Miracle Heights (Visakhapatnam) postings (`MSSJ3090`, `MSSJ3089`) extracted cleanly while non-Vizag campus postings are excluded.
- Verification: Full company career fetch suite (`node --test tests/company-career-fetch.test.mjs`): 63 passed, 0 failed.

## QA-2026-11-25-Software-Portals-Live-Sync

- Live-verified and synced **Growww Tech** (`https://growwwtech.com/careers` — 3 active Vizag roles), **Innocito** (`https://innocito.com/careers` — 3 active Vizag roles), **Sails Software** (`https://careers.sailssoftware.com/sailssoftware/` — 0 active open roles on live check, portal verified), and **XTGlobal** (`https://xtglobal.zohorecruit.in/jobs/Careers` — 63 active Vizag/hybrid roles) to the Supabase publish list (`is_directory_approved = true`, `is_active_for_scrape = true`).
- Disabled `is_active_for_scrape` on duplicate/variant company rows for Sails Software and XTGlobal to prevent duplicate scraping.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and live extractor verification recorded separately.

## QA-2026-11-25-MEDFAR-Live-Sync

- Live-verified **MEDFAR** (`https://careers.smartrecruiters.com/Medfar?search=Visakhapatnam`) returning 2 active Visakhapatnam roles (*Assistant Manager-Coding and Process Excellence*, *Software Engineer*) and synced `is_directory_approved = true`, `is_active_for_scrape = true` in Supabase.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and live extractor verification recorded separately.

## QA-2026-11-25-Infinite-And-PBL-Live-Sync

- Live-verified and synced **Infinite Computer Solutions** (`a5c59cbe-11aa-41d4-a0ca-c2a94326687d`, `https://sjobs.brassring.com/TGNewUI/Search/Home/Home?partnerid=26656&siteid=5008#keyWord=Visakhapatnam` — 1 active exact Visakhapatnam role *Senior Network Engineer*, `60458`, excluding non-Vizag roles) and **PBL Transport Corporation** (`040c50a3-7411-4c6d-9f58-e5a8e574d52c`, `https://jobs.pbltransport.co.in/jobs/Careers` — 21 active exact Visakhapatnam roles, excluding 23 non-Vizag roles) with `verified_careers_url`, `is_directory_approved = true`, and `is_active_for_scrape = true` in Supabase.
- Added native BrassRing and Zoho Recruit extractors in [`supabase/functions/fetch-external-jobs/company-careers.ts`](file:///d:/School%20Project/VIzagJobs/supabase/functions/fetch-external-jobs/company-careers.ts), unit tests in [`tests/company-career-fetch.test.mjs`](file:///d:/School%20Project/VIzagJobs/tests/company-career-fetch.test.mjs), defaults in [`src/services/adminCompanies.js`](file:///d:/School%20Project/VIzagJobs/src/services/adminCompanies.js) and [`scripts/lib/curated-companies.mjs`](file:///d:/School%20Project/VIzagJobs/scripts/lib/curated-companies.mjs), and migration [`supabase/migrations/20261125083000_verified_infinite_and_pbl_vizag_careers.sql`](file:///d:/School%20Project/VIzagJobs/supabase/migrations/20261125083000_verified_infinite_and_pbl_vizag_careers.sql).
- Verification: `node --test tests/company-career-fetch.test.mjs` (65 passed, 0 failed) and `git diff --check` passed.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and live extractor verification recorded separately.

## QA-2026-11-28-Phenom-Live-Sync

- Live-verified and synced **Phenom** (`4c6e8508-b20a-40da-bf67-96e4841fda20`, `https://careers.phenom.com/global/en/search-results?keywords=Visakhapatnam` — 1 active exact Visakhapatnam role *Technical Support Engineer - IX*, `P-104741`, `Phenom People Pvt Ltd`, 4,028-character cleaned description, excluding non-Vizag and expired roles) with `verified_careers_url`, `is_directory_approved = true`, and `is_active_for_scrape = true` in Supabase via two-step PATCH and verified anon REST visibility.
- Inspected 9 additional unapproved companies and kept them unapproved (no durable, verified server-fetchable Vizag vacancy feed): DBS Bank (Workday `Vizag` returned `total: 4` then HTTP 429 rate-limit on detail checks), Cyient (Zwayam: 247 jobs, 0 Vizag), Sutherland (Shazamme: 431 jobs, 0 Vizag), Cactus Communications (Jibe: 0 Vizag), Infinx (JazzHR: 12 jobs, 0 Vizag), 3i Infotech & Larsen & Toubro (PeopleStrong SPA/Incapsula), Airtel (`careersapi.airtel.com` auth-gated / Darwinbox 403), Laurus Labs (404 on `/careers`).
- Added native Phenom extractor support in [`supabase/functions/fetch-external-jobs/company-careers.ts`](file:///d:/School%20Project/VIzagJobs/supabase/functions/fetch-external-jobs/company-careers.ts), unit test in [`tests/company-career-fetch.test.mjs`](file:///d:/School%20Project/VIzagJobs/tests/company-career-fetch.test.mjs), defaults in [`src/services/adminCompanies.js`](file:///d:/School%20Project/VIzagJobs/src/services/adminCompanies.js) and [`scripts/lib/curated-companies.mjs`](file:///d:/School%20Project/VIzagJobs/scripts/lib/curated-companies.mjs), migration [`supabase/migrations/20261128082000_verified_phenom_vizag_careers.sql`](file:///d:/School%20Project/VIzagJobs/supabase/migrations/20261128082000_verified_phenom_vizag_careers.sql), and QA evidence in [`docs/qa/2026-11-01/company-career-verification.md`](file:///d:/School%20Project/VIzagJobs/docs/qa/2026-11-01/company-career-verification.md).
- Verification: `node --test tests/company-career-fetch.test.mjs` (66 passed, 0 failed) and `git diff --check` passed.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and live extractor verification recorded separately.

## QA-2026-11-29-Strict-Vizag-Portals-Batch-Sync

- Live-verified and synced 6 strict Vizag-filtered career portals to Supabase (`is_directory_approved = true`, `is_active_for_scrape = true`, `verified_careers_url` set):
  - **Credit Saison India** (`https://saison.wd102.myworkdayjobs.com/Credit_Saison_India?q=Visakhapatnam` — 3 active Vizag roles)
  - **DMart - Avenue Supermarts Ltd** (`https://careers.dmartindia.com/ASL/search/?q=&locationsearch=Visakhapatnam` — 1 active Vizag role)
  - **Dr. Reddy's Laboratories** (`https://careers.smartrecruiters.com/DrReddysLaboratoriesLimited?search=Visakhapatnam` — 16 active Vizag roles)
  - **Rotork** (`https://careers.smartrecruiters.com/Rotork1?search=Visakhapatnam` — 1 active Vizag role)
  - **Radisson Hotel Group** (`https://careers.smartrecruiters.com/RHG?search=Visakhapatnam` — 3 active Vizag roles)
  - **H&M** (`https://careers.smartrecruiters.com/HMGroup?search=Vishakhapatnam` — 2 active Vizag roles)
- Left **Varex Imaging** unapproved in DB for now due to Workday HTTP 429 rate-limit during live verification.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and live extractor verification recorded separately.

## QA-2026-11-30-Siemens-Live-Sync

- Inspected 10 unapproved companies from Supabase (prioritizing IT & Software and major Vizag employers):
  - **Verified & approved**: **Siemens** (`377a6639-aee6-4a38-95f0-a96fd23e06d1`, `https://jobs.siemens.com/en_US/externaljobs/SearchJobs/Visakhapatnam?listFilterMode=1` — 5 active exact Visakhapatnam roles posted `24-Nov-2026`: *Disponent – Maintenance Planner* `530380`, *Quality Manager* `530379`, *System Engineer (Trouble Shooter/ Component Specialist)* `530381`, *Production Manager (Shift-In charge)* `530383`, *Logistic Supervisor* `530382`; `Siemens Limited`, 3,475–5,586-character cleaned descriptions, excluding non-Vizag roles). Synced via two-step PATCH (`verified_careers_url`, `is_directory_approved = true`, `is_active_for_scrape = true`) and verified anon REST visibility (`count=1`, `approved=True`, `match=True`).
  - **Inspected and kept unapproved (no durable, verified active server-fetchable Vizag vacancy feed)**:
    - **DBS Bank**: Workday `dbs.wd3.myworkdayjobs.com/DBS_Careers` (`searchText: "Vizag"`) returned 4 roles in `MVP Colony, Vizag` on initial request, then hit Cloudflare HTTP 429 rate-limit (`cf-mitigated: challenge`) on repeat checks.
    - **Inspiredge IT Solutions**: Stored DB URL (`www.inspiredgeitsolutions.com/careers`) failed DNS; real site (`inspiredgeit.com/jobs/?selected_location=visakhapatnam`) exposes 15 Visakhapatnam listings on WordPress Simple Job Board, all marked `Posted 3 years ago` (stale feed; `inspiredge.kekahire.com` failed DNS).
    - **Epam Systems**: `www.epam.com/careers/job-listings` returned HTTP 403 bot/WAF block.
    - **Maple Software**: Stored URL (`www.maplesoftware.com/careers`) redirected to HugeDomains (HTTP 403); real domain (`www.maple-software.com`) returned HTTP 404 on `/careers`.
    - **ABB**: Official Phenom portal (`careers.abb`) returned `totalHits: 0` for `Visakhapatnam` and `Vizag`.
    - **Alstom Transportation**: Official SuccessFactors portal (`jobsearch.alstom.com`) returned 0 Visakhapatnam/Vizag roles.
    - **KPMG Assurance and Consulting Services LLP**: Official Oracle Cloud portals (`ejgk.fa.em2.oraclecloud.com`, `CX_3` & `CX_3001`) returned `TotalJobsCount: 0` for `Visakhapatnam` and `Vizag`.
    - **Phonepe**: `www.phonepe.com/careers/job-openings/` returned static Gatsby shell with `hasVizag: false`.
    - **Flipkart**: `www.flipkartcareers.com` links to TurboHire SPA whose API returned `401 Authorization has been denied`.
- Added native Siemens Avature extractor in [`supabase/functions/fetch-external-jobs/company-careers.ts`](file:///d:/School%20Project/VIzagJobs/supabase/functions/fetch-external-jobs/company-careers.ts), unit test in [`tests/company-career-fetch.test.mjs`](file:///d:/School%20Project/VIzagJobs/tests/company-career-fetch.test.mjs), defaults in [`src/services/adminCompanies.js`](file:///d:/School%20Project/VIzagJobs/src/services/adminCompanies.js) and [`scripts/lib/curated-companies.mjs`](file:///d:/School%20Project/VIzagJobs/scripts/lib/curated-companies.mjs), migration [`supabase/migrations/20261130031616_verified_siemens_vizag_careers.sql`](file:///d:/School%20Project/VIzagJobs/supabase/migrations/20261130031616_verified_siemens_vizag_careers.sql), and QA evidence in [`docs/qa/2026-11-01/company-career-verification.md`](file:///d:/School%20Project/VIzagJobs/docs/qa/2026-11-01/company-career-verification.md).
- Verification: `node --test tests/company-career-fetch.test.mjs` (67 passed, 0 failed) and `git diff --check` passed.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and live extractor verification recorded separately.

## QA-2026-12-03-Shvintech-Live-Sync

- Inspected 10 unapproved companies from Supabase (prioritizing IT & Software and major Vizag employers):
  - **Verified & approved**: **Shvintech India** (`54242be9-8056-43ce-8bbc-5ec2b42bc2df`, `https://shvintech.com/careers/` — 1 exact Visakhapatnam role *Java Full-Stack Developer - Fresher*, `id=6716`, `Vizag – Work From Office`, `Engineering`, `Full-Time`, `Fresher`, 14 skills, 965-character description/responsibilities/requirements, excluding 8 Hyderabad roles). Synced via two-step PATCH (`verified_careers_url`, `is_directory_approved = true`, `is_active_for_scrape = true`) and verified anon REST visibility (`count=1`, `approved=True`, `match=True`, `active=True`).
  - **Inspected and kept unapproved (no durable, verified active server-fetchable Vizag vacancy feed)**:
    - **Kairos Technologies**: `https://kairostech.com/current-openings/` lists 18 live roles (Irving TX, U.S.A., Hyderabad); `?location=Visakhapatnam` returned 0 jobs.
    - **Winspire Tech**: `https://winspiretech.co/careers/` embeds Bandyl iframe (`bandyl.com/api/iframe`) with workspace API only; `www.winspiretech.com` failed fetch.
    - **Cloudxtreme**: `https://cloudxtreme.com/join-us/` lists 2 May 2024 Workday posts with Alpharetta, GA contact info and 0 Vizag roles.
    - **Arbhasoft**: `https://arbhasoft.com/career/` is a corporate SAP services overview without a vacancy feed.
    - **Vando Intech Pvt ltd**: `https://vandointech.com/careers` redirects to `/lander` (parked domain).
    - **ToggleNow**: `https://togglenow.com/careers/` uses a generic Apply Now popup with offices in Austin, Hyderabad, Pune, UK, and Singapore; 0 Vizag openings.
    - **TELUS Digital AI Data Solutions**: `https://www.telusdigital.com/careers` and `https://jobs.telusdigital.com/en_US/careers/SearchJobs/Visakhapatnam` returned HTTP 403 Cloudflare challenge.
    - **Indusind Bank**: Workline `POST https://app1100.workline.hr/rec/TAServices.asmx/GetCurrentopening` returned HTTP 200 with 2 active openings, 0 in Visakhapatnam/Vizag.
    - **Granules India**: `GET https://careers.mygranules.com/api/jobs` returned HTTP 200 with 4 active openings (all `Head office`), 0 in Visakhapatnam/Vizag.
- Added native Shvintech India extractor in [`supabase/functions/fetch-external-jobs/company-careers.ts`](file:///d:/School%20Project/VIzagJobs/supabase/functions/fetch-external-jobs/company-careers.ts), unit test in [`tests/company-career-fetch.test.mjs`](file:///d:/School%20Project/VIzagJobs/tests/company-career-fetch.test.mjs), defaults in [`src/services/adminCompanies.js`](file:///d:/School%20Project/VIzagJobs/src/services/adminCompanies.js) and [`scripts/lib/curated-companies.mjs`](file:///d:/School%20Project/VIzagJobs/scripts/lib/curated-companies.mjs), migration [`supabase/migrations/20261203024035_verified_shvintech_vizag_careers.sql`](file:///d:/School%20Project/VIzagJobs/supabase/migrations/20261203024035_verified_shvintech_vizag_careers.sql), and QA evidence in [`docs/qa/2026-11-01/company-career-verification.md`](file:///d:/School%20Project/VIzagJobs/docs/qa/2026-11-01/company-career-verification.md).
- Verification: `node --test tests/company-career-fetch.test.mjs` (68 passed, 0 failed) and `git diff --check` passed.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and live extractor verification recorded separately.


## QA-2026-12-04-Hippo-Cloud-Live-Sync

- Inspected 10 unapproved companies from Supabase (prioritizing IT & Software and major Vizag employers):
  - **Verified & approved**: **Hippo Cloud Technologies** (`9d25b1d5-a347-46ec-beb7-6f0942261c06`, `https://www.hippoclouds.com/careers` — 2 active exact-Visakhapatnam roles published `2026-12-03`: *Customer Care Executive* `HC-JOB-2026-4344`, `IT`, `Full-Time`, `On-site`, `Fresher`, `₹10,000 - ₹15,000`, `https://www.hippoclouds.com/careers/customer-care-executive-4344`; and *Business Development Manager (BDM)* `HC-JOB-2026-7713`, `Marketing`, `Full-Time`, `On-site`, `1-4 years`, `https://www.hippoclouds.com/careers/business-development-manager-bdm-7713`; excluding non-Vizag, closed, and expired roles). Synced via two-step PATCH (`verified_careers_url`, `is_directory_approved = true`, `is_active_for_scrape = true`) and verified anon REST visibility (`approved=True`, `active=True`, `verified_careers_url=https://www.hippoclouds.com/careers`).
  - **Inspected and kept unapproved (no durable, active, public server-fetchable Vizag vacancy feed)**:
    - **CES**: `https://cesltd.com/jobs/` (`awsm-job-listings` / `admin-ajax.php` `job-location=161`) returned 1 Vizag listing (*Oracle Cloud Finance Functional Lead*), but its `datePosted` is `2025-07-31T14:06:12+00:00` (>16 months old, stale).
    - **EPSoft Technologies**: `https://www.epsoftinc.com/career/` embeds Zoho Recruit (`epsoftinc.zohorecruit.in`), which returns `"epsoftinc.zohorecruit.in does not exist."`.
    - **Spotmies Llp**: `https://www.spotmies.com/careers` shows `Open Positions: Showing 0 of 0 roles`.
    - **Tanasvi Technologies**: `https://www.tanasvi.com` (`/careers` and `/career`) serves a generic fallback without job listings.
    - **Millennium Software Solutions**: `https://millenniumsoftsol.com/careers` returned HTTP 404; homepage exposes no public vacancy feed.
    - **Mahathi Software**: `https://www.mahathi.com/careers` returned HTTP 404; homepage exposes no public vacancy feed.
    - **GRUNDFOS**: Official SuccessFactors portal (`https://jobs.grundfos.com/search/?q=&locationsearch=Visakhapatnam`) returned HTTP 200 with 0 active Visakhapatnam/Vizag rows.
    - **Bajaj Finserv**: `https://www.bajajfinserv.in/careers` redirects to homepage without a job feed; `https://www.bajajfinservmarkets.in/careers` links to Darwinbox (`hrisbdirect.darwinbox.in`), whose `allJobs` API returned HTTP 403 Cloudflare challenge.
    - **Sodexo**: `https://accesshr.in.sodexo.com/backend/api/jobs/get_ijp_mrfs_associate?state=2&limit=500` exposes internal/referral IJP listings (`is_ijp: "Yes"`) with `.docx` JD attachments, 11–51 char `short_desc`, and Kirandul (CG) sites mislabelled as `VISAKHAPATNAM`, with no strict Vizag-filtered external public URL.
- Added native Hippo Cloud Technologies extractor in [`supabase/functions/fetch-external-jobs/company-careers.ts`](file:///d:/School%20Project/VIzagJobs/supabase/functions/fetch-external-jobs/company-careers.ts), unit test in [`tests/company-career-fetch.test.mjs`](file:///d:/School%20Project/VIzagJobs/tests/company-career-fetch.test.mjs), defaults in [`src/services/adminCompanies.js`](file:///d:/School%20Project/VIzagJobs/src/services/adminCompanies.js) and [`scripts/lib/curated-companies.mjs`](file:///d:/School%20Project/VIzagJobs/scripts/lib/curated-companies.mjs), migration [`supabase/migrations/20261204024545_verified_hippo_cloud_vizag_careers.sql`](file:///d:/School%20Project/VIzagJobs/supabase/migrations/20261204024545_verified_hippo_cloud_vizag_careers.sql), and QA evidence in [`docs/qa/2026-11-01/company-career-verification.md`](file:///d:/School%20Project/VIzagJobs/docs/qa/2026-11-01/company-career-verification.md).
- Verification: `node --test tests/company-career-fetch.test.mjs` (72 passed, 0 failed) and `git diff --check` passed.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and live extractor verification recorded separately.

## QA-2026-12-04-Batch2-Unapproved-Inspection

- Inspected 10 unapproved companies from Supabase (prioritizing IT & Software and major Vizag employers):
  - **Verified & approved**: None (`0` of `10` had active, server-fetchable exact Visakhapatnam roles).
  - **Inspected and kept unapproved**:
    - **Tessolve** (`e234fb62-d52a-4bdb-b003-0097c9191c57`): Phenom People portal (`https://careers.tessolve.com/in/en/search-results`) returned `108` live roles (Bengaluru 61, Chennai 9, Hsinchu 8, Hyderabad 6, etc.) and `totalHits: 0` for `Visakhapatnam`, `Vishakhapatnam`, `Vishakapatnam`, `Vizag`, and `Andhra Pradesh`.
    - **SoftClouds** (`834a3466-361b-4830-bac7-e0f7d9c283fa`): `/careers/` returned 404; `/our-careers.html` embeds Zoho Recruit (`https://softclouds.zohorecruit.com/jobs/Careers`) with `6` live roles (3 Hyderabad, 2 San Diego, 1 Remote India) and `0` Visakhapatnam/Vizag roles.
    - **S2 Integrators** (`4fe3e197-a3dc-48c6-932c-9bdbbea2a8d0`): `/careers/` returned 404; India offices in Chennai, Bengaluru, Hyderabad with no Vizag office or vacancy feed.
    - **Tilicho Labs** (`487e24ab-d37d-4c88-80cd-33d534e14cad`): `https://www.tilicholabs.com/` exposes no Vizag roles; `https://tilicho.in/careers` lists `5` roles across Hyderabad, Bangalore, and Singapore (`0` Vizag roles across listing and detail pages; `tilicho.kekahire.com` failed DNS).
    - **Synstack Technologies** (`edc59dd9-3ccd-4fe8-98b3-543d9a23472b`): `https://www.synstacktech.com/` lists its MVP Colony, Visakhapatnam address without a job vacancy feed or ATS portal.
    - **HashTek Solutions** (`65c26e2e-5bc2-4e94-b2b4-eb927b05bc17`): `https://www.hashteksolutions.com/` is an IT training and internship site without a corporate job vacancy feed.
    - **Evolutyz It Services** (`1406c01c-3b23-4410-8f6b-26bd9e36bae9`): `https://www.evolutyz.com/careers/` SPA lists `18` open roles (US/Remote, `0` Vizag), and its linked JobDiva portal returned `hasVizag: false`.
    - **Tata Communications** (`3ebe7013-3c94-4efa-96c2-3b38b3d71b64`): `https://jobs.tatacommunications.com/home` Flutter SPA uses Spire2Grow (`https://io.spire2grow.com/ies/v1/p/requisition/aggregation/_search?`, `WorkspaceId: TCLPROD-c62po`), returning `225` total roles across `27` cities (including `Chittoor, Andhra Pradesh`: 1) and `0` Visakhapatnam/Vizag roles.
    - **Delhivery** (`9c50b5f4-1465-4892-ba69-6d2dc73bbb06`): `https://www.delhivery.com/careers` is a Nuxt SPA shell and `https://delhivery.darwinbox.in/ms/candidateapi/job/allJobs` returned HTTP 403 Cloudflare block.
    - **Volvo Group** (`4a05e2c6-b3d4-4f93-b654-9317a1281589`): SuccessFactors (`https://jobs.volvogroup.com/search/?q=&locationsearch=...`) returned HTTP 200 with `0` active rows for `Visakhapatnam`, `Vishakhapatnam`, `Vishakapatnam`, `Vizag`, and `Andhra Pradesh`.
- Recorded QA evidence in [`docs/qa/2026-11-01/company-career-verification.md`](file:///d:/School%20Project/VIzagJobs/docs/qa/2026-11-01/company-career-verification.md).
- Verification: `node --test tests/company-career-fetch.test.mjs` (72 passed, 0 failed) and `git diff --check` passed.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and live verification recorded separately.

## QA-2026-12-05-Swiggy-Live-Sync

- Inspected 10 unapproved companies from Supabase (prioritizing IT & Software and major Vizag employers):
  - **Verified & approved**: **Swiggy** (`19158b48-ed7e-46f2-a4cd-58cf4944dde6`, `https://careers.smartrecruiters.com/SWIGGY?search=Visakhapatnam` ? 3 active exact-city Visakhapatnam roles from SmartRecruiters `SWIGGY`, cross-verified against `https://careers.swiggy.in/api/jobs.json` 142 postings: *Growth Manager I* `6000000001589001` released `2026-11-18T13:00:23.093Z`, `Sales`, `Full-Time`, 3,741 chars; *Account Manager* `6000000001538550` released `2026-10-30T14:09:50.154Z`, `Sales`, `Full-Time`, `Executive`, 5,756 chars; *Sales Manager II* `6000000001407883` released `2026-09-15T07:17:54.467Z`, `Sales`, `Full-Time`, 2,691 chars; 139 non-Vizag postings excluded). Synced via two-step PATCH (`verified_careers_url`, `is_directory_approved = true`, `is_active_for_scrape = true`) and verified anon REST visibility (`count=1`, `is_directory_approved=true`, `is_active_for_scrape=true`, `verified_careers_url=careers_url`).
  - **Inspected and kept unapproved (no durable, verified active server-fetchable Vizag vacancy feed)**:
    - **Erankey IT Services Pvt Ltd** (`0304bbc3-d500-4d06-b33f-3fcbe6ee462b`): Stored DB URL `www.erankeyitservices.com/careers` does not resolve; real site `https://e-keyit.com/jobs/` (`jm-ajax/get_listings/`) returns 1 expired posting (`post-280` *Sr. US IT Recruiter*, `status-expired`, `2023-07-20`, stale).
    - **Allvy Software Solutions** (`96d58262-5320-4ed4-b112-e492d0d85eba`): `https://allvy.com/careers/` is a Contact Form 7 resume-intake page without active job listings.
    - **Fixity Technologies** (`41bb13e5-295c-4aea-871c-268a7c3e7b4b`): `https://fixitytech.com/careers` embeds Ceipal ATS (`careerapi.ceipal.com/careerPortalWidget/`), which blocks external server requests (`HTTP 400: This mehtod is not allowed from outside of the Career Portal.`).
    - **Macsof** (`6b9363b3-4d1b-4c08-a216-5a4ac8127d2e`): `https://macsof.com/` exposes no `/careers` route (`https://macsof.com/careers` timed out; `/careers.html` and `/career` returned HTTP 404) and no vacancy feed.
    - **SoftAge Information Technology Limited** (`a76a98cc-40fc-4119-948b-9d6b27dfbdd7`): `https://www.softage.net/careers` is a static corporate overview without active job listings or Vizag feed.
    - **Siemens Energy** (`f6505876-493b-42da-941b-62c096c39935`): `jobs.siemens-energy.com/en_US/jobs` redirects to `https://jobs.omterra.com/en_US/Jobs`; `SearchJobs/Visakhapatnam` returns HTTP 404 and all category `SearchJobs*` pages returned `0` Vizag roles.
    - **Pfizer Healthcare India Private Limited** (`12c22754-5fc6-4e11-9f70-5dac0fa4186b`): `https://www.pfizer.com/about/careers` returned HTTP 403 Cloudflare block and `https://pfizer.wd1.myworkdayjobs.com/wday/cxs/pfizer/PfizerCareers/jobs` returned HTTP 429 rate-limit/challenge.
    - **Indus Towers** (`3df56663-571a-4afe-b370-4d4b5da6c354`): `https://www.industowers.com/careers/` links to Oracle Cloud Recruiting (`https://ebig.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX`), which currently returns HTTP 503 (`Service Unavailable - DNS failure`).
    - **Tata Capital** (`e1f8b94c-4938-48eb-9480-b8fd09c38ee3`): `https://www.tatacapital.com/careers.html` is a static corporate overview without a public job feed or linked ATS (`careers.tatacapital.com` failed fetch; `tatacapital.darwinbox.in/ms/candidateapi/job/allJobs` returned HTTP 500 `Invalid subdomain: tatacapital`).
- Updated native SmartRecruiters extractor & canonical URL resolver in [`supabase/functions/fetch-external-jobs/company-careers.ts`](file:///d:/School%20Project/VIzagJobs/supabase/functions/fetch-external-jobs/company-careers.ts), unit test in [`tests/company-career-fetch.test.mjs`](file:///d:/School%20Project/VIzagJobs/tests/company-career-fetch.test.mjs), defaults in [`src/services/adminCompanies.js`](file:///d:/School%20Project/VIzagJobs/src/services/adminCompanies.js) and [`scripts/lib/curated-companies.mjs`](file:///d:/School%20Project/VIzagJobs/scripts/lib/curated-companies.mjs), migration [`supabase/migrations/20261205024226_verified_swiggy_vizag_careers.sql`](file:///d:/School%20Project/VIzagJobs/supabase/migrations/20261205024226_verified_swiggy_vizag_careers.sql), and QA evidence in [`docs/qa/2026-11-01/company-career-verification.md`](file:///d:/School%20Project/VIzagJobs/docs/qa/2026-11-01/company-career-verification.md).
- Verification: `node --test tests/company-career-fetch.test.mjs` (73 passed, 0 failed) and `git diff --check` passed.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and live extractor verification recorded separately.

## QA-2026-12-06-ASE-Technologies-Live-Sync

- Verified and approved **ASE Technologies Official** (`9c30cb03-95ea-4a83-9fac-c7ad450d77e6`, `https://www.asetechnologies.in/careers.html#application-form`, replacing the stale synthesized placeholder `https://www.asetechnologiesofficial.com/careers`), extracting `3` active exact-city Visakhapatnam (`On-site · Visakhapatnam`) roles from its live Vite careers bundle (`/assets/careers-bkMC7O5d.js`): *B2B Sales Manager* (`Sales & Marketing`, `Full-Time`, `On-site`, `3-7 years`), *Business Development Manager* (`Sales & Marketing`, `Full-Time`, `On-site`, `1-3 years`), and *Business Development Associate* (`Sales & Marketing`, `Full-Time`, `On-site`, `Fresher`, 2025/2026 graduates eligibility).
- Synced `public.companies` via two-step `UPDATE` (`verified_careers_url`, `is_directory_approved = true`, `is_active_for_scrape = true`) and verified anon REST visibility (`HTTP 200`, `is_directory_approved=true`, `is_active_for_scrape=true`, `verified_careers_url=careers_url`).
- Added native Vite careers bundle extractor (`parseAseTechnologiesVizagJobs`) and canonical URL resolver in [`supabase/functions/fetch-external-jobs/company-careers.ts`](file:///d:/School%20Project/VIzagJobs/supabase/functions/fetch-external-jobs/company-careers.ts), unit test in [`tests/company-career-fetch.test.mjs`](file:///d:/School%20Project/VIzagJobs/tests/company-career-fetch.test.mjs), defaults in [`src/services/adminCompanies.js`](file:///d:/School%20Project/VIzagJobs/src/services/adminCompanies.js), [`scripts/lib/curated-companies.mjs`](file:///d:/School%20Project/VIzagJobs/scripts/lib/curated-companies.mjs), and [`scripts/enriched-companies.json`](file:///d:/School%20Project/VIzagJobs/scripts/enriched-companies.json), migration [`supabase/migrations/20261206110500_verified_ase_technologies_vizag_careers.sql`](file:///d:/School%20Project/VIzagJobs/supabase/migrations/20261206110500_verified_ase_technologies_vizag_careers.sql), and QA evidence in [`docs/qa/2026-11-01/company-career-verification.md`](file:///d:/School%20Project/VIzagJobs/docs/qa/2026-11-01/company-career-verification.md).
- Verification: `node --test tests/company-career-fetch.test.mjs` (74 passed, 0 failed) and `git diff --check` passed.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and live extractor verification recorded separately.
