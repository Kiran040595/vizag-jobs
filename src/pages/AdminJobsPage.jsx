import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import SEO from '../components/SEO';
import LoadingSpinner from '../components/LoadingSpinner';
import AdminShell from '../components/admin/AdminShell';
import AssignCandidatesDialog from '../components/admin/AssignCandidatesDialog';
import { useAdminAuth } from '../hooks/useAdminAuth';
import {
  approveAdminJob,
  assignJobsToEmployer,
  fetchAdminCreatedJobs,
  fetchEmployerSubmittedJobs,
  isExternalFetchSourceName,
  moveJobsToAdmin,
  rejectAdminJob,
  toggleAdminJobFeatured,
  toggleAdminJobInstagram,
  updateAdminJobExpiry,
  updateAdminJobGroupLink,
  updateAdminJobStatus,
} from '../services/adminJobs';
import { isJobExpired } from '../lib/jobPostingSchema';
import { fetchAdminEmployerProfiles } from '../services/adminEmployers';
import { fetchJobApplicationCounts } from '../services/jobApplications';
import { fetchJobApplicantsForCopy } from '../services/jobSuitableProfiles';
import { buildCopyApplicantsNotice } from '../lib/copyJobApplicants';
import {
  formatApplicationCountNoun,
  formatUniqueApplyClickNoun,
  jobApplyClickCount,
  resolveOnPlatformApplicationCount,
} from '../lib/jobApplicationCount';
import CopyInstagramCaptionButton from '../components/CopyInstagramCaptionButton';
import JobPosterModal from '../components/JobPosterModal';
import { INSTAGRAM_BIO_JOBS_PATH } from '../lib/instagramBioJobsPath';
import JobApplicantsModal from '../components/admin/JobApplicantsModal';
import LinkCompanyModal from '../components/admin/LinkCompanyModal';
import DeleteOldJobsModal from '../components/admin/DeleteOldJobsModal';
import { isJobOlderThanDays, matchesAdminOldJobsScope } from '../lib/jobRetention';

const STATUS_STYLES = {
  published: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  pending: 'border-blue-200 bg-blue-50 text-blue-700',
  draft: 'border-amber-200 bg-amber-50 text-amber-700',
  archived: 'border-slate-200 bg-slate-100 text-slate-600',
};

const normalizeSearchText = (job) =>
  [
    job.title,
    job.company,
    job.slug,
    job.status,
    job.category,
    job.job_type,
    job.location,
    job.created_by,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

const sortJobs = (jobs) =>
  [...jobs].sort((left, right) => {
    const pendingRank = (status) => (status === 'pending' ? 0 : 1);
    const rankDiff = pendingRank(left.status) - pendingRank(right.status);
    if (rankDiff !== 0) {
      return rankDiff;
    }

    const leftTime = left.posted_at ? new Date(left.posted_at).getTime() : 0;
    const rightTime = right.posted_at ? new Date(right.posted_at).getTime() : 0;
    return rightTime - leftTime;
  });

const upsertJob = (jobs, nextJob) => {
  const existingIndex = jobs.findIndex((job) => job.id === nextJob.id);

  if (existingIndex === -1) {
    return sortJobs([nextJob, ...jobs]);
  }

  const nextJobs = [...jobs];
  nextJobs[existingIndex] = nextJob;
  return sortJobs(nextJobs);
};

const formatDateTime = (value) => {
  if (!value) {
    return 'Not set';
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
};

export default function AdminJobsPage({ scope = 'employer' }) {
  const isAdminScope = scope === 'admin';
  const jobsListPath = isAdminScope ? '/admin/admin-jobs' : '/admin/jobs';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  useAdminAuth();
  const [jobs, setJobs] = useState([]);
  const [employers, setEmployers] = useState([]);
  const [applicationCounts, setApplicationCounts] = useState({});
  const [selectedJobIds, setSelectedJobIds] = useState(() => new Set());
  const [assignEmployerId, setAssignEmployerId] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyJobId, setBusyJobId] = useState('');
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get('q') || '');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') || 'all');
  const [employerIdFilter, setEmployerIdFilter] = useState(() => searchParams.get('employerId') || '');
  const [employerLabelById, setEmployerLabelById] = useState(() => new Map());
  const [rejectingJob, setRejectingJob] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [modalJob, setModalJob] = useState(null);
  const [linkingJob, setLinkingJob] = useState(null);
  const [posterJob, setPosterJob] = useState(null);
  const [copySourceState, setCopySourceState] = useState(null);
  const [copyLoadingJobId, setCopyLoadingJobId] = useState('');
  const [copiedTargetLink, setCopiedTargetLink] = useState(null);
  const [isDeleteOldJobsOpen, setIsDeleteOldJobsOpen] = useState(false);

  useEffect(() => {
    let ignore = false;

    const loadJobs = async () => {
      try {
        const data = isAdminScope ? await fetchAdminCreatedJobs() : await fetchEmployerSubmittedJobs();
        if (ignore) {
          return;
        }

        setJobs(sortJobs(data));
        setLoadError('');
        setIsLoading(false);

        const jobIds = data.map((job) => job.id);

        Promise.all([
          fetchAdminEmployerProfiles(),
          jobIds.length > 0 ? fetchJobApplicationCounts(jobIds) : Promise.resolve({}),
        ])
          .then(([employerRows, counts]) => {
            if (ignore) {
              return;
            }

            setEmployers(employerRows.filter((row) => row.isActive));
            const labelMap = new Map();
            for (const row of employerRows) {
              labelMap.set(row.userId, row.companyName || row.contactEmail || row.userId);
            }
            setEmployerLabelById(labelMap);
            setApplicationCounts(counts);
          })
          .catch((error) => {
            console.warn('Could not load admin job secondary data:', error);
          });
      } catch (error) {
        if (ignore) {
          return;
        }

        setLoadError(error instanceof Error ? error.message : 'Could not load jobs.');
      } finally {
        if (!ignore) {
          setIsLoading(false);
        }
      }
    };

    loadJobs();

    return () => {
      ignore = true;
    };
  }, [isAdminScope]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setSearchTerm(searchParams.get('q') || '');
      setStatusFilter(searchParams.get('status') || 'all');
      setEmployerIdFilter(searchParams.get('employerId') || '');
    }, 0);

    return () => window.clearTimeout(handle);
  }, [searchParams]);

  const deferredSearchTerm = useDeferredValue(searchTerm);

  const filteredJobs = useMemo(() => {
    const normalizedTerm = deferredSearchTerm.trim().toLowerCase();

    return jobs.filter((job) => {
      if (employerIdFilter && job.created_by !== employerIdFilter) {
        return false;
      }

      if (statusFilter === 'pending' && job.status !== 'pending') {
        return false;
      }

      if (statusFilter === 'published' && (job.status !== 'published' || isJobExpired(job))) {
        return false;
      }

      if (statusFilter === 'expired' && !isJobExpired(job)) {
        return false;
      }

      if (statusFilter === 'draft' && job.status !== 'draft') {
        return false;
      }

      if (statusFilter === 'archived' && job.status !== 'archived') {
        return false;
      }

      if (!normalizedTerm) {
        return true;
      }

      return normalizeSearchText(job).includes(normalizedTerm);
    });
  }, [deferredSearchTerm, employerIdFilter, jobs, statusFilter]);

  const pendingCount = useMemo(() => {
    const scoped = employerIdFilter
      ? jobs.filter((job) => job.created_by === employerIdFilter)
      : jobs;
    return scoped.filter((job) => job.status === 'pending').length;
  }, [employerIdFilter, jobs]);
  const selectedCount = selectedJobIds.size;

  const activeEmployerLabel = employerIdFilter
    ? employerLabelById.get(employerIdFilter) || 'Selected employer'
    : '';

  const clearEmployerFilter = () => {
    setEmployerIdFilter('');
    const next = new URLSearchParams(searchParams);
    next.delete('employerId');
    const query = next.toString();
    navigate(query ? `${jobsListPath}?${query}` : jobsListPath, { replace: true });
  };

  const toggleJobSelected = (jobId) => {
    setSelectedJobIds((current) => {
      const next = new Set(current);
      if (next.has(jobId)) {
        next.delete(jobId);
      } else {
        next.add(jobId);
      }
      return next;
    });
  };

  const toggleSelectFiltered = () => {
    const filteredIds = filteredJobs.map((job) => job.id);
    const allSelected = filteredIds.length > 0 && filteredIds.every((id) => selectedJobIds.has(id));
    setSelectedJobIds((current) => {
      const next = new Set(current);
      if (allSelected) {
        for (const id of filteredIds) next.delete(id);
      } else {
        for (const id of filteredIds) next.add(id);
      }
      return next;
    });
  };

  const handleAssignSelected = async () => {
    if (selectedCount === 0 || !assignEmployerId) {
      setLoadError('Select jobs and an employer before assigning.');
      return;
    }

    setIsAssigning(true);
    setLoadError('');
    setNotice('');

    try {
      const updatedJobs = await assignJobsToEmployer({
        jobIds: [...selectedJobIds],
        employerUserId: assignEmployerId,
      });
      const employerName =
        employerLabelById.get(assignEmployerId) || 'the selected employer';

      if (isAdminScope) {
        // Assigned jobs leave the admin-created list (they now have created_by).
        const assignedIds = new Set(updatedJobs.map((job) => job.id));
        setJobs((current) => current.filter((job) => !assignedIds.has(job.id)));
      } else {
        setJobs((current) => {
          let next = current;
          for (const updated of updatedJobs) {
            next = upsertJob(next, updated);
          }
          return next;
        });
      }

      setSelectedJobIds(new Set());
      setAssignEmployerId('');
      setNotice(
        `Assigned ${updatedJobs.length} job${updatedJobs.length === 1 ? '' : 's'} to ${employerName}.`,
      );
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not assign jobs.');
    } finally {
      setIsAssigning(false);
    }
  };

  const handleMoveSelectedToAdmin = async () => {
    if (selectedCount === 0) {
      setLoadError('Select at least one job to move to admin.');
      return;
    }

    setIsAssigning(true);
    setLoadError('');
    setNotice('');

    try {
      const updatedJobs = await moveJobsToAdmin({ jobIds: [...selectedJobIds] });
      const movedIds = new Set(updatedJobs.map((job) => job.id));

      if (!isAdminScope) {
        // Unassigned jobs leave the employer submissions list.
        setJobs((current) => current.filter((job) => !movedIds.has(job.id)));
      } else {
        setJobs((current) => {
          let next = current;
          for (const updated of updatedJobs) {
            next = upsertJob(next, updated);
          }
          return next;
        });
      }

      setSelectedJobIds(new Set());
      setAssignEmployerId('');
      setNotice(
        `Moved ${updatedJobs.length} job${updatedJobs.length === 1 ? '' : 's'} back to admin ownership.`,
      );
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not move jobs to admin.');
    } finally {
      setIsAssigning(false);
    }
  };

  const handleStatusChange = async (jobId, status) => {
    setBusyJobId(jobId);
    setLoadError('');
    setNotice('');

    try {
      const updatedJob = await updateAdminJobStatus(jobId, status);
      setJobs((currentJobs) => upsertJob(currentJobs, updatedJob));
      setNotice(`Job moved to ${status}.`);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not update job status.');
    } finally {
      setBusyJobId('');
    }
  };

  const handleApprove = async (jobId) => {
    setBusyJobId(jobId);
    setLoadError('');
    setNotice('');

    try {
      const updatedJob = await approveAdminJob(jobId);
      setJobs((currentJobs) => upsertJob(currentJobs, updatedJob));
      setNotice('Job approved and published on the portal.');
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not approve the job.');
    } finally {
      setBusyJobId('');
    }
  };

  const handleReject = async () => {
    if (!rejectingJob) {
      return;
    }

    setBusyJobId(rejectingJob.id);
    setLoadError('');
    setNotice('');

    try {
      const updatedJob = await rejectAdminJob(rejectingJob.id, rejectReason);
      setJobs((currentJobs) => upsertJob(currentJobs, updatedJob));
      setNotice('Job rejected.');
      setRejectingJob(null);
      setRejectReason('');
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not reject the job.');
    } finally {
      setBusyJobId('');
    }
  };

  const handleFeaturedToggle = async (job) => {
    setBusyJobId(job.id);
    setLoadError('');
    setNotice('');

    try {
      const updatedJob = await toggleAdminJobFeatured(job.id, !job.is_featured);
      setJobs((currentJobs) => upsertJob(currentJobs, updatedJob));
      setNotice(updatedJob.is_featured ? 'Job marked as featured.' : 'Job removed from featured listings.');
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not update featured status.');
    } finally {
      setBusyJobId('');
    }
  };

  const handleInstagramToggle = async (job) => {
    setBusyJobId(job.id);
    setLoadError('');
    setNotice('');

    try {
      const updatedJob = await toggleAdminJobInstagram(job.id, !job.is_instagram);
      setJobs((currentJobs) => upsertJob(currentJobs, updatedJob));
      setNotice(
        updatedJob.is_instagram
          ? `Job added to the Instagram bio page (${INSTAGRAM_BIO_JOBS_PATH}).`
          : 'Job removed from the Instagram bio page.',
      );
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not update Instagram listing.');
    } finally {
      setBusyJobId('');
    }
  };

  const handleGroupLink = async (job) => {
    const current = String(job.group_link || '').trim();
    const next = window.prompt(
      'Recruitment group link (WhatsApp or Instagram). Leave empty to clear. Shown after on-platform apply only.',
      current,
    );
    if (next === null) {
      return;
    }

    setBusyJobId(job.id);
    setLoadError('');
    setNotice('');

    try {
      const updatedJob = await updateAdminJobGroupLink(job.id, next);
      setJobs((currentJobs) => upsertJob(currentJobs, updatedJob));
      setNotice(
        updatedJob.group_link
          ? 'Group link saved. Applicants will see it after applying on-platform.'
          : 'Group link cleared.',
      );
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not update group link.');
    } finally {
      setBusyJobId('');
    }
  };

  const handleExtendExpiry = async (job) => {
    setBusyJobId(job.id);
    setLoadError('');
    setNotice('');

    try {
      const nextDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const updatedJob = await updateAdminJobExpiry(job.id, nextDate);
      setJobs((currentJobs) => upsertJob(currentJobs, updatedJob));
      setNotice(`Job expiry extended to ${formatDateTime(nextDate)}. It is now live on the public site.`);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not extend expiry date.');
    } finally {
      setBusyJobId('');
    }
  };

  const handleClearExpiry = async (job) => {
    setBusyJobId(job.id);
    setLoadError('');
    setNotice('');

    try {
      const updatedJob = await updateAdminJobExpiry(job.id, null);
      setJobs((currentJobs) => upsertJob(currentJobs, updatedJob));
      setNotice('Job expiry cleared. The job follows the standard display window and is live on the public site.');
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not clear expiry date.');
    } finally {
      setBusyJobId('');
    }
  };

  const handleOpenCopyApplicants = async (job) => {
    if (!job?.id) return;
    setCopyLoadingJobId(job.id);
    setLoadError('');
    setNotice('');
    setCopiedTargetLink(null);

    try {
      const payload = await fetchJobApplicantsForCopy(job.id);
      const useSuitableAsPrimary =
        payload.direct.candidates.length === 0 && payload.suitable.candidates.length > 0;

      setCopySourceState({
        job,
        candidates: useSuitableAsPrimary
          ? payload.suitable.candidates
          : payload.direct.candidates,
        skippedSummary: useSuitableAsPrimary
          ? payload.suitable.stats
          : payload.direct.stats,
        suitablePool:
          !useSuitableAsPrimary && payload.suitable.candidates.length > 0
            ? payload.suitable
            : null,
      });
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'Could not load applicants to copy.',
      );
    } finally {
      setCopyLoadingJobId('');
    }
  };

  return (
    <AdminShell
      title={isAdminScope ? 'Admin jobs' : 'Employer submissions'}
      description={
        isAdminScope
          ? 'Manage jobs you posted manually from the admin form. Assign them to employers, or take jobs back under admin ownership.'
          : 'Review employer submissions, approve jobs, assign ownership, or move jobs back to admin.'
      }
    >
      <SEO
        title={isAdminScope ? 'Admin Jobs | Vizag Jobs Admin' : 'Employer Submissions | Vizag Jobs Admin'}
        description={
          isAdminScope
            ? 'Manage admin-created Vizag Jobs listings.'
            : 'Review employer-submitted Vizag Jobs listings.'
        }
        canonical={jobsListPath}
      />

      <section className="rounded-[2rem] border border-slate-200 bg-white p-4 shadow-xl sm:p-6 shadow-slate-200/60">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-400">
              {isAdminScope ? 'Admin listings' : 'Employer listings'}
            </p>
            <h2 className="mt-2 text-2xl font-black text-slate-950">
              {isAdminScope ? 'Admin jobs' : 'Employer submissions'}
            </h2>
            {!isAdminScope && pendingCount > 0 ? <p className="mt-2 text-sm font-medium text-blue-700">{pendingCount} pending employer submission(s)</p> : null}
            {isAdminScope ? <p className="mt-2 text-xs text-slate-600">LinkedIn jobs &amp; posts wait for approval on <Link to="/admin/fetch#pending-linkedin" className="font-semibold text-blue-700 underline hover:text-blue-900">Fetch external jobs → Pending LinkedIn approval</Link>.</p> : null}
          </div>
          <div className="flex w-full max-w-2xl flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
            <select
              aria-label="Filter jobs by status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="h-11 rounded-2xl border border-slate-200 px-4 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100"
            >
              <option value="all">All statuses</option>
              {!isAdminScope ? <option value="pending">Pending review only</option> : null}
              <option value="published">Published (Active on site)</option>
              <option value="expired">Expired (Hidden from public)</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
            <input
              type="search"
              aria-label="Search jobs by title, company or slug"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search title, company, slug..."
              className="h-11 min-w-0 flex-1 rounded-2xl border border-slate-200 px-4 text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100 sm:min-w-[14rem]"
            />
            <button
              type="button"
              onClick={() => setIsDeleteOldJobsOpen(true)}
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 px-4 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              Delete old jobs (90d+)
            </button>
          </div>
        </div>

        {employerIdFilter ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm text-cyan-900">
            <p>
              Showing jobs for{' '}
              <span className="font-semibold">{activeEmployerLabel}</span>
              {filteredJobs.length > 0 ? ` (${filteredJobs.length})` : ''}. Edit, publish, feature,
              or manage applications as usual.
            </p>
            <button
              type="button"
              onClick={clearEmployerFilter}
              className="rounded-xl border border-cyan-300 bg-white px-3 py-1.5 text-xs font-semibold text-cyan-800 transition hover:bg-cyan-100"
            >
              Clear employer filter
            </button>
          </div>
        ) : null}

        {!isLoading && filteredJobs.length > 0 ? (
          <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-violet-200 bg-violet-50/70 p-4 sm:flex-row sm:flex-wrap sm:items-end">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={
                  filteredJobs.length > 0 && filteredJobs.every((job) => selectedJobIds.has(job.id))
                }
                onChange={toggleSelectFiltered}
                className="h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-400"
              />
              Select filtered ({selectedCount} selected)
            </label>
            <label className="block min-w-0 flex-1 sm:min-w-[14rem]">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Assign to employer
              </span>
              <select
                value={assignEmployerId}
                onChange={(event) => setAssignEmployerId(event.target.value)}
                className="mt-1 h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 text-base text-slate-900 outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
              >
                <option value="">Choose employer…</option>
                {employers.map((employer) => (
                  <option key={employer.userId} value={employer.userId}>
                    {employer.companyName}
                    {employer.contactEmail ? ` · ${employer.contactEmail}` : ''}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={isAssigning || selectedCount === 0 || !assignEmployerId}
              onClick={handleAssignSelected}
              className="h-11 rounded-2xl bg-violet-600 px-4 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isAssigning ? 'Working…' : `Assign to employer`}
            </button>
            <button
              type="button"
              disabled={isAssigning || selectedCount === 0}
              onClick={handleMoveSelectedToAdmin}
              className="h-11 rounded-2xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Move to admin
            </button>
          </div>
        ) : null}

        {loadError ? (
          <p className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{loadError}</p>
        ) : null}

        {notice ? (
          <div
            role="status"
            className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
          >
            <span>{notice}</span>
            {copiedTargetLink?.jobId ? (
              <Link
                to={`/admin/jobs/${copiedTargetLink.jobId}/applications?tab=suitable`}
                className="inline-flex min-h-9 items-center rounded-xl border border-emerald-300 bg-white px-3 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              >
                View on {copiedTargetLink.jobTitle || 'target job'} →
              </Link>
            ) : null}
          </div>
        ) : null}

        {isLoading ? (
          <div className="mt-8">
            <LoadingSpinner message={isAdminScope ? 'Loading admin jobs...' : 'Loading employer submissions...'} />
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center">
            <h3 className="text-lg font-bold text-slate-900">No jobs match this filter.</h3>
            <p className="mt-2 text-sm text-slate-600">
              {employerIdFilter
                ? 'This employer has no jobs matching the current status/search filters.'
                : isAdminScope
                ? 'Create a new job from New Job to get started. External fetch jobs stay on Fetch external jobs.'
                : 'Try a different search or status filter.'}
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {filteredJobs.map((job) => {
              const isBusy = busyJobId === job.id;
              const isPending = job.status === 'pending';
              const isSelected = selectedJobIds.has(job.id);
              const ownerLabel = job.created_by ? employerLabelById.get(job.created_by) : '';
              const isExpired = isJobExpired(job);

              return (
                <article
                  key={job.id}
                  className={`rounded-3xl border p-5 ${
                    isSelected
                      ? 'border-violet-300 bg-violet-50/40'
                      : isPending
                        ? 'border-blue-200 bg-blue-50/50'
                        : isExpired
                          ? 'border-rose-200 bg-rose-50/30'
                          : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex min-w-0 gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleJobSelected(job.id)}
                        className="mt-1.5 h-4 w-4 shrink-0 rounded border-slate-300 text-violet-600 focus:ring-violet-400"
                        aria-label={`Select ${job.title}`}
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-bold text-slate-950">{job.title}</h3>
                          <span
                            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${
                              STATUS_STYLES[job.status] || STATUS_STYLES.draft
                            }`}
                          >
                            {job.status}
                          </span>
                          {isExpired ? (
                            <span
                              className="rounded-full border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-800"
                              title="This job has passed its expiration date and is hidden from public visitor search and homepage"
                            >
                              ⏰ Expired (Hidden from public)
                            </span>
                          ) : null}
                          {job.created_by ? (
                            <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700">
                              {ownerLabel ? `Owner: ${ownerLabel}` : 'Employer submitted'}
                            </span>
                          ) : isExternalFetchSourceName(job.source_name) ? (
                            <span className="rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-1 text-[11px] font-semibold text-cyan-700">
                              External fetch
                            </span>
                          ) : (
                            <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                              Admin created
                            </span>
                          )}
                          {job.is_featured ? (
                            <span className="rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-cyan-700">
                              Featured
                            </span>
                          ) : null}
                          {job.is_instagram ? (
                            <span className="rounded-full border border-pink-200 bg-pink-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-pink-800">
                              Instagram
                            </span>
                          ) : null}
                          {job.group_link ? (
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                              Group link
                            </span>
                          ) : null}
                          {job.apply_mode === 'internal' ? (
                            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold uppercase text-indigo-700">
                              On-platform apply
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-sm text-slate-600">
                          {job.company} / {job.location || 'Visakhapatnam'} / {job.category || 'No category'}
                        </p>
                        <p className="mt-2 text-xs text-slate-500">Slug: {job.slug}</p>
                        <p className="mt-1 text-xs text-slate-500">Posted: {formatDateTime(job.posted_at)}</p>
                        {job.expires_at ? (
                          <p className={`mt-0.5 text-xs ${isExpired ? 'font-semibold text-rose-600' : 'text-slate-500'}`}>
                            Expires: {formatDateTime(job.expires_at)} {isExpired ? '— Expired (hidden from public)' : ''}
                          </p>
                        ) : null}
                        {job.rejection_reason ? (
                          <p className="mt-2 text-xs text-rose-600">Rejection note: {job.rejection_reason}</p>
                        ) : null}
                        {job.apply_mode === 'internal' ||
                        resolveOnPlatformApplicationCount(job, applicationCounts) > 0 ? (
                          <p className="mt-2">
                            <button
                              type="button"
                              onClick={() => setModalJob(job)}
                              className="cursor-pointer text-sm font-semibold text-indigo-700 underline hover:text-indigo-900"
                              title="Click to preview applicant details"
                            >
                              {formatApplicationCountNoun(
                                resolveOnPlatformApplicationCount(job, applicationCounts),
                              )}
                            </button>
                          </p>
                        ) : null}
                        {jobApplyClickCount(job) > 0 ? (
                          <p className="mt-1 text-sm font-semibold text-cyan-800">
                            {formatUniqueApplyClickNoun(jobApplyClickCount(job))}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {job.status === 'published' ? (
                        <>
                          <CopyInstagramCaptionButton
                            job={job}
                            disabled={isBusy}
                            onInstagramMarked={() => {
                              setJobs((currentJobs) =>
                                upsertJob(currentJobs, { ...job, is_instagram: true }),
                              );
                            }}
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setPosterJob(job)}
                            className="rounded-2xl border border-cyan-200 bg-cyan-50 px-3.5 py-2 text-xs font-semibold text-cyan-900 transition hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-60"
                            title="Generate and download WhatsApp / Instagram job poster"
                          >
                            🖼️ Poster
                          </button>
                        </>
                      ) : null}
                      {job.apply_mode === 'internal' ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/jobs/${job.id}/applications`)}
                          className="rounded-2xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                        >
                          Applications ({resolveOnPlatformApplicationCount(job, applicationCounts)})
                        </button>
                      ) : null}
                      {job.apply_mode === 'internal' ||
                      resolveOnPlatformApplicationCount(job, applicationCounts) > 0 ||
                      jobApplyClickCount(job) > 0 ? (
                        <button
                          type="button"
                          disabled={isBusy || copyLoadingJobId === job.id}
                          onClick={() => handleOpenCopyApplicants(job)}
                          className="rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
                          title="Copy all applicants of this job to another job as Suitable Profiles"
                        >
                          {copyLoadingJobId === job.id ? 'Loading…' : '🌟 Copy Applicants'}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/jobs/${job.id}/edit`)}
                        className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
                      >
                        Edit
                      </button>
                      {isExpired ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleExtendExpiry(job)}
                            className="rounded-2xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
                            title="Extend expiry by 30 days so it immediately displays to the public"
                          >
                            Extend (+30d)
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleClearExpiry(job)}
                            className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                            title="Remove expiry date so it follows default display window"
                          >
                            Clear expiry
                          </button>
                        </>
                      ) : null}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setLinkingJob(job)}
                        className="rounded-2xl border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-700 transition hover:bg-violet-100 hover:border-violet-300 disabled:cursor-not-allowed disabled:opacity-60"
                        title="Link this job with a registered company employer"
                      >
                        🔗 Link Company
                      </button>
                      {isPending && !isAdminScope ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleApprove(job.id)}
                            className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-60"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setRejectingJob(job);
                              setRejectReason('');
                            }}
                            className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                          >
                            Reject
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStatusChange(job.id, job.status === 'published' ? 'draft' : 'published')}
                          className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {job.status === 'published' ? 'Unpublish' : 'Publish'}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleFeaturedToggle(job)}
                        className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {job.is_featured ? 'Unfeature' : 'Feature'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleGroupLink(job)}
                        className={`rounded-2xl px-3.5 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                          job.group_link
                            ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800'
                        }`}
                        title="WhatsApp/Instagram group shown after students apply on-platform"
                      >
                        {job.group_link ? 'Edit group link' : 'Add group link'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleInstagramToggle(job)}
                        className={`rounded-2xl px-3.5 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                          job.is_instagram
                            ? 'border border-pink-300 bg-pink-50 text-pink-800 hover:bg-pink-100'
                            : 'border border-slate-200 bg-white text-slate-700 hover:border-pink-200 hover:bg-pink-50 hover:text-pink-800'
                        }`}
                        title={`Show this job on the Instagram bio page (${INSTAGRAM_BIO_JOBS_PATH})`}
                      >
                        {job.is_instagram ? 'Remove Insta' : 'Insta'}
                      </button>
                      {!isPending || isAdminScope ? (
                        <button
                          type="button"
                          disabled={isBusy || job.status === 'archived'}
                          onClick={() => handleStatusChange(job.id, 'archived')}
                          className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Archive
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {rejectingJob ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4">
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-950">Reject submission</h3>
            <p className="mt-2 text-sm text-slate-600">{rejectingJob.title}</p>
            <label className="mt-4 block">
              <span className="text-sm font-semibold text-slate-700">Reason (optional)</span>
              <textarea
                value={rejectReason}
                onChange={(event) => setRejectReason(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-base outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100"
                rows={3}
                placeholder="Tell the employer why this was not approved."
              />
            </label>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busyJobId === rejectingJob.id}
                onClick={handleReject}
                className="min-h-11 rounded-2xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                Confirm reject
              </button>
              <button
                type="button"
                onClick={() => {
                  setRejectingJob(null);
                  setRejectReason('');
                }}
                className="min-h-11 rounded-2xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {modalJob ? (
        <JobApplicantsModal
          jobId={modalJob.id}
          jobTitle={modalJob.title}
          companyName={modalJob.company}
          isOpen={Boolean(modalJob)}
          onClose={() => setModalJob(null)}
          onCopied={({ jobId: targetJobId, jobTitle: targetJobTitle, message }) => {
            setNotice(message);
            setCopiedTargetLink({ jobId: targetJobId, jobTitle: targetJobTitle });
          }}
        />
      ) : null}

      {copySourceState ? (
        <AssignCandidatesDialog
          open={Boolean(copySourceState)}
          onClose={() => setCopySourceState(null)}
          sourceJob={{
            id: copySourceState.job.id,
            title: copySourceState.job.title,
            company: copySourceState.job.company,
          }}
          excludeJobId={copySourceState.job.id}
          candidates={copySourceState.candidates}
          suitablePool={copySourceState.suitablePool}
          skippedSummary={copySourceState.skippedSummary}
          onAssigned={({ count, jobId: targetJobId, jobTitle: targetJobTitle, company }) => {
            setNotice(
              buildCopyApplicantsNotice({
                count,
                sourceJobTitle: copySourceState.job.title,
                targetJobTitle,
                targetCompany: company,
              }),
            );
            setCopiedTargetLink({ jobId: targetJobId, jobTitle: targetJobTitle });
          }}
        />
      ) : null}

      {posterJob ? (
        <JobPosterModal
          job={posterJob}
          isOpen={Boolean(posterJob)}
          onClose={() => setPosterJob(null)}
        />
      ) : null}

      {linkingJob ? (
        <LinkCompanyModal
          job={linkingJob}
          employers={employers}
          applicationCount={resolveOnPlatformApplicationCount(linkingJob, applicationCounts)}
          isOpen={Boolean(linkingJob)}
          onClose={() => setLinkingJob(null)}
          onLinked={(updatedJob, message) => {
            setJobs((currentJobs) => upsertJob(currentJobs, updatedJob));
            if (message) {
              setNotice(message);
            }
          }}
        />
      ) : null}

      <DeleteOldJobsModal
        isOpen={isDeleteOldJobsOpen}
        onClose={() => setIsDeleteOldJobsOpen(false)}
        pageScope={isAdminScope ? 'admin' : 'employer'}
        onDeleted={async ({ deletedCount, olderThanDays, scope: deletedScope, cutoffAt }) => {
          const cutoffMs = cutoffAt ? new Date(cutoffAt).getTime() + olderThanDays * 24 * 60 * 60 * 1000 : Date.now();
          setJobs((currentJobs) =>
            currentJobs.filter(
              (job) => !(matchesAdminOldJobsScope(job, deletedScope) && isJobOlderThanDays(job, olderThanDays, cutoffMs)),
            ),
          );
          setSelectedJobIds(new Set());
          setCopiedTargetLink(null);
          setLoadError('');
          setNotice(
            deletedCount > 0
              ? `Deleted ${deletedCount.toLocaleString()} old job${deletedCount === 1 ? '' : 's'} posted more than ${olderThanDays} days ago.`
              : `No jobs posted more than ${olderThanDays} days ago were found.`,
          );
          try {
            const refreshed = isAdminScope ? await fetchAdminCreatedJobs() : await fetchEmployerSubmittedJobs();
            setJobs(sortJobs(refreshed));
          } catch {
            // Keep optimistic filtered state if background refresh fails.
          }
        }}
      />
    </AdminShell>
  );
}
