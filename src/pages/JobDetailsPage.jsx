import JobEligibilityNotice from '../components/student/JobEligibilityNotice';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import SEO from '../components/SEO';
import LoadingSpinner from '../components/LoadingSpinner';
import { fetchJobById } from '../services/jobs';
import { getJobDetailPath } from '../lib/jobRoutes';
import {
  formatRelativePostedAt,
  shouldHighlightPostedTime,
} from '../lib/jobFreshness';
import JobDescriptionContent from '../components/JobDescriptionContent';
import {
  looksLikeStructuredJobDescription,
  stripMarkdownForPlainText,
} from '../lib/jobDescriptionDisplay';
import { buildJobPostingSchema, isJobExpired } from '../lib/jobPostingSchema';
import { buildBreadcrumbSchema } from '../lib/breadcrumbSchema';
import { SITE_URL } from '../lib/site';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { useEmployerAuth } from '../hooks/useEmployerAuth';
import { useStudentAuth } from '../hooks/useStudentAuth';
import AdminJobActionsBar from '../components/admin/AdminJobActionsBar';
import StudentApplyButton from '../components/student/StudentApplyButton';
import QuickMissingProfileModal from '../components/student/QuickMissingProfileModal';
import { getMissingQuickProfileFields } from '../lib/quickProfilePrompt';
import {
  buildInternalApplyPath,
  consumePendingApplyJobId,
  consumePendingApplyUrl,
  openExternalApplyLink,
  shouldAutoApplyAfterAuth,
} from '../lib/studentApplyRedirect';
import { consumeStudentAuthSuccess } from '../lib/studentAuthSuccess';
import { isInternalApplyJob } from '../lib/jobApplyMode';
import {
  formatApplicantCountLabel,
  jobApplicationCount,
  shouldShowAdminApplicantCount,
} from '../lib/jobApplicationCount';
import JobApplicantsModal from '../components/admin/JobApplicantsModal';
import HiringProgressCard from '../components/student/HiringProgressCard';
import { fetchJobHiringProgress, fetchMyApplicationForJob } from '../services/jobApplications';
import JobShareButtons from '../components/JobShareButtons';
import JobSourceAttribution from '../components/JobSourceAttribution';
import JobQuestionsSection from '../components/JobQuestionsSection';
import SimilarJobs from '../components/SimilarJobs';
import {
  displayCompanyName,
  displayFresher,
  displayJobCategory,
  displayJobType,
  displayLocation,
  displayPostedAt,
  displaySalary,
  displayWorkMode,
} from '../lib/jobDisplayLabels';
import { jobSupportsApply } from '../lib/jobApplyMode';
import { resolveJobExperienceForDisplay } from '../lib/jobRecordInference';

const splitCommaValues = (value) =>
  (value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

export default function JobDetailsPage() {
  const { jobId, jobSlug, jobSegment } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAdmin, user: adminUser } = useAdminAuth();
  const { isEmployer, user: employerUser } = useEmployerAuth();
  const { isStudent, profile, session: studentSession, profileComplete } = useStudentAuth();
  const user = adminUser || employerUser;
  const [job, setJob] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [existingApplication, setExistingApplication] = useState(null);
  const [appliedHiringProgress, setAppliedHiringProgress] = useState(null);
  const [isApplicantsModalOpen, setIsApplicantsModalOpen] = useState(false);
  const [showQuickProfileModal, setShowQuickProfileModal] = useState(false);
  const [authWelcome] = useState(() => consumeStudentAuthSuccess());
  const location = useLocation();
  const canonicalRedirectAttemptedRef = useRef(false);

  const routeJobIdentifier = jobSlug || jobId || '';
  const currentPath = jobSlug && jobSegment ? `/jobs/${jobSegment}/${jobSlug}` : null;
  const jobDetailPath = useMemo(
    () => (job ? getJobDetailPath(job) : currentPath || `/job/${routeJobIdentifier}`),
    [currentPath, job, routeJobIdentifier],
  );

  /**
   * Fetch only the single row we're rendering. Bandwidth per detail-page
   * hit drops from ~2.4 MB (full list) to ~10 KB (one row). Admins see a
   * job in any status (draft / archived / published) so they can re-publish
   * unpublished jobs from this page; RLS still gates that access.
   *
   * `refreshTick` is bumped after Make SEO completes (or any other action
   * that may have rewritten every field) to force a re-fetch.
   */
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let isMounted = true;

    fetchJobById(routeJobIdentifier, {
      includeAllStatuses: isAdmin,
      forceRefresh: refreshTick > 0,
    })
      .then((found) => {
        if (!isMounted) return;
        setJob(found);
        setLoadError('');
      })
      .catch((error) => {
        if (!isMounted) return;
        console.error('Error fetching job details:', error);
        setLoadError(error instanceof Error ? error.message : 'Failed to load job details.');
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [routeJobIdentifier, isAdmin, refreshTick]);

  /**
   * Optimistic in-place update after a quick admin action — the server is
   * the source of truth (the action already returned successfully), but we
   * patch local state to avoid a follow-up network round-trip.
   */
  const handleAdminPatch = (patch) => {
    if (!patch) return;
    setJob((current) => (current ? { ...current, ...patch } : current));
  };

  /** Force a full re-fetch — used after Make SEO since every field may have changed. */
  const handleAdminRefetch = () => {
    setRefreshTick((tick) => tick + 1);
  };

  // Scroll to top when opening a job, unless we're deep-linking to a question.
  useEffect(() => {
    if (searchParams.get('question')) {
      return;
    }

    window.scrollTo(0, 0);
  }, [routeJobIdentifier, searchParams]);

  useEffect(() => {
    canonicalRedirectAttemptedRef.current = false;
  }, [routeJobIdentifier]);

  useEffect(() => {
    if (!job) {
      return;
    }

    const canonicalPath = getJobDetailPath(job);
    const normalizedCurrent = (location.pathname || '').replace(/\/+$/, '');
    const normalizedCanonical = (canonicalPath || '').replace(/\/+$/, '');

    if (normalizedCurrent === normalizedCanonical) {
      return;
    }

    if (canonicalRedirectAttemptedRef.current) {
      return;
    }

    canonicalRedirectAttemptedRef.current = true;
    const targetUrl = location.search ? `${canonicalPath}${location.search}` : canonicalPath;
    navigate(targetUrl, { replace: true });
  }, [currentPath, job, location.pathname, location.search, navigate]);

  useEffect(() => {
    if (!job?.id || !isInternalApplyJob(job) || !studentSession || !isStudent) {
      setExistingApplication(null);
      setAppliedHiringProgress(null);
      return;
    }

    let ignore = false;

    fetchMyApplicationForJob(job.id)
      .then((application) => {
        if (!ignore) {
          setExistingApplication(application);
          if (application) {
            fetchJobHiringProgress(job.id)
              .then((progress) => {
                if (!ignore) {
                  setAppliedHiringProgress(progress);
                }
              })
              .catch(() => {
                if (!ignore) {
                  setAppliedHiringProgress(null);
                }
              });
          } else {
            setAppliedHiringProgress(null);
          }
        }
      })
      .catch(() => {
        if (!ignore) {
          setExistingApplication(null);
          setAppliedHiringProgress(null);
        }
      });

    return () => {
      ignore = true;
    };
  }, [isStudent, job, studentSession]);

  useEffect(() => {
    if (!job || !studentSession || !isStudent || !profileComplete) {
      return;
    }

    if (!shouldAutoApplyAfterAuth(searchParams)) {
      return;
    }

    if (isInternalApplyJob(job)) {
      const pendingJobId = consumePendingApplyJobId();
      navigate(buildInternalApplyPath(pendingJobId || job.id, jobDetailPath), { replace: true });
      return;
    }

    if (!job.applyLink) {
      return;
    }

    const pendingApply = consumePendingApplyUrl();
    if (getMissingQuickProfileFields(profile).needsPrompt) {
      setShowQuickProfileModal(true);
      return;
    }
    openExternalApplyLink(pendingApply || job.applyLink, {
      jobTitle: job.title,
      jobId: job.id,
    });
  }, [isStudent, job, jobDetailPath, navigate, profile, profileComplete, searchParams, studentSession]);

  const skills = splitCommaValues(job?.skills);
  const responsibilities = splitCommaValues(job?.responsibilities);
  const eligibility = splitCommaValues(job?.eligibility);
  const structuredDescription = looksLikeStructuredJobDescription(job?.description);
  const showSeparateSections = !structuredDescription;
  const highlightQuestionId = searchParams.get('question');
  const canModerateQuestions = useMemo(() => {
    if (!job || !user) return false;
    if (isAdmin) return true;
    return Boolean(isEmployer && job.createdBy && job.createdBy === user.id);
  }, [isAdmin, isEmployer, job, user]);

  const jobTitle = job
    ? `${job.title} at ${displayCompanyName(job.company)} - Vizag Jobs`
    : 'Job Details - Vizag Jobs';
  const jobDescription = job
    ? `Apply for ${job.title} position at ${displayCompanyName(job.company)} in ${displayLocation(job.location)}. ${
        stripMarkdownForPlainText(job.shortDescription || job.description, 200) ||
        'Find more job opportunities in Visakhapatnam.'
      }`
    : 'Job details and application information for positions in Visakhapatnam.';

  const experienceLabel = useMemo(
    () => (job ? resolveJobExperienceForDisplay(job) : null),
    [job],
  );

  const workModeLabel = useMemo(
    () => (job ? displayWorkMode(job.workMode) : null),
    [job],
  );

  const jobExpired = Boolean(job && isJobExpired(job));

  const structuredData = useMemo(() => {
    if (!job) {
      return undefined;
    }

    // Match edge middleware: omit JobPosting when expired; keep breadcrumb.
    const jobPosting = jobExpired ? null : buildJobPostingSchema(job, { siteUrl: SITE_URL });
    const breadcrumb = buildBreadcrumbSchema(job, { siteUrl: SITE_URL });
    const graph = [jobPosting, breadcrumb].filter(Boolean);

    if (graph.length === 0) {
      return undefined;
    }

    if (graph.length === 1) {
      return graph[0];
    }

    return {
      '@context': 'https://schema.org',
      '@graph': graph,
    };
  }, [job, jobExpired]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-blue-50/20 to-white pb-24 sm:pb-0">
      <SEO
        title={jobTitle}
        description={jobDescription}
        canonical={job ? getJobDetailPath(job) : currentPath || `/job/${routeJobIdentifier}`}
        structuredData={structuredData}
        noindex={!job || jobExpired}
      />
      <Navbar />
      <main className="mx-auto w-full max-w-5xl px-3 py-6 pb-mobile-chrome sm:px-6 sm:py-8 lg:px-8">
        <Link to="/" className="inline-flex min-h-11 items-center text-sm font-semibold text-blue-600 hover:text-blue-700">
          ← Back to jobs
        </Link>

        {authWelcome ? (
          <p className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {authWelcome.type === 'register' ? 'Welcome! Your account is ready.' : "You're signed in."}{' '}
            {authWelcome.apply ? 'Tap Apply to continue with this job.' : 'You can now view full job details and apply.'}
          </p>
        ) : null}

        {isAdmin && job?.requirements_verified && (
          <Link
            className="my-3 inline-flex min-h-11 items-center rounded-xl border border-indigo-300 px-4 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50"
            to={`/admin/students?job=${encodeURIComponent(job.id)}`}
          >
            Find matching candidates
          </Link>
        )}
        {isAdmin && job ? (
          <AdminJobActionsBar
            job={job}
            onPatch={handleAdminPatch}
            onRefetch={handleAdminRefetch}
          />
        ) : null}

        {isAdmin && job && job.status && job.status !== 'published' ? (
          <p className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-800">
            This job is currently <strong>{job.status}</strong> — public visitors cannot see it.
          </p>
        ) : null}

        {isLoading ? (
          <LoadingSpinner message="Loading job details..." />
        ) : null}

        {!isLoading && loadError ? (
          <section className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 shadow-sm">
            {loadError}
          </section>
        ) : null}

        {!isLoading && !job ? (
          <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h1 className="text-xl font-bold text-slate-900">Job not found</h1>
            <p className="mt-2 text-sm text-slate-600">
              This job may be removed or inactive. Please go back and choose another listing.
            </p>
          </section>
        ) : null}

        {job ? (
          <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:mt-6 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <h1 className="break-words text-xl font-extrabold leading-snug text-slate-900 sm:text-3xl">{job.title}</h1>
                <p className="mt-1 text-sm text-slate-600 sm:text-base">
                  {displayCompanyName(job.company)} · {displayLocation(job.location)}
                </p>
              </div>
              <div className="hidden flex-wrap items-center gap-2 sm:flex">
                {jobSupportsApply(job) && !jobExpired ? (
                  <StudentApplyButton
                    applyLink={job.applyLink}
                    applyMode={job.applyMode}
                    isQuickJob={job.isQuickJob}
                    jobId={job.id}
                    jobPath={jobDetailPath}
                    jobTitle={job.title}
                    jobCompany={displayCompanyName(job.company)}
                    alreadyApplied={Boolean(existingApplication)}
                    applicationStatus={existingApplication?.status}
                  />
                ) : null}
                <JobShareButtons job={job} />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 sm:hidden">
              <JobShareButtons job={job} />
            </div>

            <div className="mt-5 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700 sm:grid-cols-2 sm:p-4">
              <p><span className="font-semibold text-slate-900">Category:</span> {displayJobCategory(job.category)}</p>
              <p><span className="font-semibold text-slate-900">Job Type:</span> {displayJobType(job.jobType)}</p>
              {workModeLabel ? (
                <p><span className="font-semibold text-slate-900">Work Mode:</span> {workModeLabel}</p>
              ) : null}
              {experienceLabel ? (
                <p><span className="font-semibold text-slate-900">Experience:</span> {experienceLabel}</p>
              ) : null}
              <p><span className="font-semibold text-slate-900">Fresher:</span> {displayFresher(job.isFresher)}</p>
              <p><span className="font-semibold text-slate-900">Salary:</span> {displaySalary(job.salary)}</p>
              <p>
                <span className="font-semibold text-slate-900">Posted At:</span>{' '}
                <span
                  className={
                    job.postedAt && shouldHighlightPostedTime(job.postedAt)
                      ? 'font-semibold text-red-600'
                      : undefined
                  }
                >
                  {displayPostedAt(
                    job.postedAt,
                    job.postedAt ? formatRelativePostedAt(job.postedAt) : null
                  )}
                </span>
              </p>
              {shouldShowAdminApplicantCount(job, isAdmin) ? (
                <p className="flex items-center gap-1.5">
                  <span className="font-semibold text-slate-900">Applications:</span>{' '}
                  <button
                    type="button"
                    onClick={() => setIsApplicantsModalOpen(true)}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-1 font-bold text-indigo-700 underline decoration-indigo-300 underline-offset-2 transition hover:text-indigo-900 hover:decoration-indigo-500"
                    title="View applicant details (Admin)"
                  >
                    <span>👥</span>
                    <span>{formatApplicantCountLabel(jobApplicationCount(job))}</span>
                  </button>
                </p>
              ) : null}
            </div>

            {existingApplication ? (
              <div className="mt-4">
                <HiringProgressCard
                  progress={appliedHiringProgress}
                  applicationStatus={existingApplication.status}
                />
              </div>
            ) : null}

            {jobExpired && <p role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-base text-amber-900">Applications for this job are closed. <Link to="/jobs" className="font-semibold underline">Browse current openings</Link></p>}
            <JobEligibilityNotice job={job} />
            <JobSourceAttribution job={job} />

            {job.shortDescription && !structuredDescription ? (
              <div className="mt-6">
                <h2 className="text-lg font-bold text-slate-900">Overview</h2>
                <p className="mt-2 text-sm leading-7 text-slate-700">{job.shortDescription}</p>
              </div>
            ) : null}

            {job.description ? (
              <div className="mt-6">
                <h2 className="text-lg font-bold text-slate-900">Job Details</h2>
                <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/50 p-4 sm:p-5">
                  <JobDescriptionContent markdown={job.description} />
                </div>
              </div>
            ) : null}

            {showSeparateSections && skills.length > 0 ? (
              <div className="mt-6">
                <h2 className="text-lg font-bold text-slate-900">Skills</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  {skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {showSeparateSections && responsibilities.length > 0 ? (
              <div className="mt-6">
                <h2 className="text-lg font-bold text-slate-900">Responsibilities</h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-slate-700">
                  {responsibilities.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {showSeparateSections && eligibility.length > 0 ? (
              <div className="mt-6">
                <h2 className="text-lg font-bold text-slate-900">Eligibility</h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-slate-700">
                  {eligibility.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {job.warning ? (
              <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <span className="font-semibold">Warning:</span> {job.warning}
              </div>
            ) : null}

            <JobQuestionsSection
              jobId={job.id}
              job={job}
              canModerate={canModerateQuestions}
              userId={user?.id ?? null}
              highlightQuestionId={highlightQuestionId}
            />
          </section>
        ) : null}

        {job ? <SimilarJobs job={job} /> : null}

        {job && isApplicantsModalOpen ? (
          <JobApplicantsModal
            jobId={job.id}
            jobTitle={job.title}
            companyName={displayCompanyName(job.company)}
            isOpen={isApplicantsModalOpen}
            onClose={() => setIsApplicantsModalOpen(false)}
          />
        ) : null}
      </main>

      {job && jobSupportsApply(job) && !jobExpired ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-3 py-3 shadow-[0_-8px_30px_rgba(15,23,42,0.12)] backdrop-blur sm:hidden pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <StudentApplyButton
            applyLink={job.applyLink}
            applyMode={job.applyMode}
            isQuickJob={job.isQuickJob}
            jobId={job.id}
            jobPath={jobDetailPath}
            jobTitle={job.title}
            jobCompany={displayCompanyName(job.company)}
            alreadyApplied={Boolean(existingApplication)}
            applicationStatus={existingApplication?.status}
            className="min-h-12 w-full rounded-xl bg-blue-600 px-5 py-3.5 text-base font-semibold text-white transition hover:bg-blue-700"
          />
        </div>
      ) : null}

      <Footer />

      {showQuickProfileModal ? (
        <QuickMissingProfileModal
          open={showQuickProfileModal}
          onComplete={() => setShowQuickProfileModal(false)}
          onDismiss={() => setShowQuickProfileModal(false)}
        />
      ) : null}
    </div>
  );
}
