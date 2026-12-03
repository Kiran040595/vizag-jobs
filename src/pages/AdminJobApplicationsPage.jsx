import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import SEO from '../components/SEO';
import LoadingSpinner from '../components/LoadingSpinner';
import AdminShell from '../components/admin/AdminShell';
import AssignCandidatesDialog from '../components/admin/AssignCandidatesDialog';
import ApplicationExportDialog from '../components/jobApplications/ApplicationExportDialog';
import BulkWhatsAppDialog from '../components/jobApplications/BulkWhatsAppDialog';
import AdminCandidatePaymentModal from '../components/admin/AdminCandidatePaymentModal';
import ApplicationFilters from '../components/jobApplications/ApplicationFilters';
import JobApplicationCard from '../components/jobApplications/JobApplicationCard';
import { useAdminAuth } from '../hooks/useAdminAuth';
import {
  ALL_APPLICATION_STATUSES,
  filterApplications,
  extractApplicationFilterOptions,
} from '../lib/applicationFilters';
import { summarizeApplicationStatuses } from '../lib/applicationExport';
import { mergeApplicationsWithApplyClicks } from '../lib/applyClickExport';
import { extractOutreachCandidate } from '../lib/bulkWhatsAppOutreach';
import {
  getApplicationOutreach,
  mergeVcfOutreach,
  mergeWhatsappOutreach,
  summarizeOutreachCounts,
} from '../lib/outreachTracking';
import {
  buildCopyApplicantsNotice,
  mergeStudentProfilesIntoCandidates,
  normalizeApplicantsForAssignment,
} from '../lib/copyJobApplicants';
import { fetchAdminJobById, getAdminJobsListPath } from '../services/adminJobs';
import {
  fetchJobCandidates,
  formatApplicationStatus,
  recordApplicationsOutreach,
  updateApplicationStatus,
} from '../services/jobApplications';
import {
  fetchJobSuitableProfiles,
  updateSuitableProfileStage,
} from '../services/jobSuitableProfiles';
import {
  fetchJobApplyClicks,
  fetchStudentProfileRowsByUserIds,
} from '../services/jobApplyClicks';

export default function AdminJobApplicationsPage() {
  const { jobId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get('tab');
  useAdminAuth();
  const [activeTab, setActiveTab] = useState(urlTab === 'suitable' ? 'suitable' : 'applicants');
  const [job, setJob] = useState(null);
  const [applications, setApplications] = useState([]);
  const [suitableProfiles, setSuitableProfiles] = useState([]);
  const [applyClicks, setApplyClicks] = useState([]);
  const [profileMap, setProfileMap] = useState(() => new Map());
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState(ALL_APPLICATION_STATUSES);
  const [qualificationFilter, setQualificationFilter] = useState('all');
  const [passoutYearFilter, setPassoutYearFilter] = useState('all');
  const [skillFilter, setSkillFilter] = useState('all');
  const [outreachFilter, setOutreachFilter] = useState('all');
  const [isStarredOnly, setIsStarredOnly] = useState(false);
  const [sortBy, setSortBy] = useState('newest');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyNotice, setCopyNotice] = useState(null);
  const [paymentCandidate, setPaymentCandidate] = useState(null);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkWhatsAppState, setBulkWhatsAppState] = useState({ open: false, mode: 'queue' });
  const selectAllRef = useRef(null);

  useEffect(() => {
    if (urlTab === 'suitable' && activeTab !== 'suitable') {
      setActiveTab('suitable');
      setStatusFilter(ALL_APPLICATION_STATUSES);
    } else if (urlTab === 'applicants' && activeTab !== 'applicants') {
      setActiveTab('applicants');
      setStatusFilter(ALL_APPLICATION_STATUSES);
    }
  }, [urlTab, activeTab]);

  useEffect(() => {
    let ignore = false;

    const load = async () => {
      try {
        const [jobRow, rows, suitableRows, clicks] = await Promise.all([
          fetchAdminJobById(jobId),
          fetchJobCandidates(jobId),
          fetchJobSuitableProfiles(jobId).catch(() => []),
          fetchJobApplyClicks(jobId).catch(() => []),
        ]);

        const allUserIds = Array.from(
          new Set([
            ...(rows || []).map((r) => r.studentUserId),
            ...(suitableRows || []).map((r) => r.studentUserId),
            ...(clicks || []).map((click) => click.user_id),
          ].filter(Boolean)),
        );

        const profiles = await fetchStudentProfileRowsByUserIds(allUserIds);

        if (profiles.size > 0) {
          const enrichPayment = (list) => {
            (list || []).forEach((r) => {
              if (r.studentUserId && profiles.has(r.studentUserId)) {
                const p = profiles.get(r.studentUserId);
                r.isPaid = Boolean(p.is_paid);
                r.paymentAmount = p.payment_amount != null ? Number(p.payment_amount) : null;
                r.paymentDate = p.payment_date || null;
                r.placedCompany = p.placed_company || '';
                r.paymentNotes = p.payment_notes || '';
              }
            });
          };
          enrichPayment(rows);
          enrichPayment(suitableRows);
        }

        if (!ignore) {
          setJob(jobRow);
          setApplications(rows);
          setSuitableProfiles(suitableRows || []);
          setApplyClicks(clicks || []);
          setProfileMap(profiles);
          setError('');
          if (rows.length === 0 && (suitableRows || []).length > 0 && !searchParams.has('tab')) {
            setActiveTab('suitable');
          }
        }
      } catch (loadError) {
        if (!ignore) {
          setError(loadError instanceof Error ? loadError.message : 'Could not load applications.');
        }
      } finally {
        if (!ignore) {
          setIsLoading(false);
        }
      }
    };

    load();
    return () => {
      ignore = true;
    };
  }, [jobId, searchParams]);

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    setSelectedIds(new Set());
    setStatusFilter(ALL_APPLICATION_STATUSES);
    setQualificationFilter('all');
    setPassoutYearFilter('all');
    setSkillFilter('all');
    setOutreachFilter('all');
    setIsStarredOnly(false);
    setSearchQuery('');
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextTab === 'suitable') {
          next.set('tab', 'suitable');
        } else {
          next.delete('tab');
        }
        return next;
      },
      { replace: true },
    );
  };

  const activeList = activeTab === 'suitable' ? suitableProfiles : applications;

  const filterOptions = useMemo(
    () => extractApplicationFilterOptions(activeList),
    [activeList],
  );

  const filteredApplications = useMemo(
    () =>
      filterApplications(activeList, {
        search: searchQuery,
        status: statusFilter,
        qualification: qualificationFilter,
        passoutYear: passoutYearFilter,
        skill: skillFilter,
        outreach: outreachFilter,
        isStarredOnly,
        sortBy,
      }),
    [
      activeList,
      searchQuery,
      statusFilter,
      qualificationFilter,
      passoutYearFilter,
      skillFilter,
      outreachFilter,
      isStarredOnly,
      sortBy,
    ],
  );

  const isAnyFilterActive =
    Boolean(searchQuery.trim()) ||
    statusFilter !== ALL_APPLICATION_STATUSES ||
    qualificationFilter !== 'all' ||
    passoutYearFilter !== 'all' ||
    skillFilter !== 'all' ||
    outreachFilter !== 'all' ||
    isStarredOnly;

  const exportApplications = useMemo(() => {
    if (activeTab === 'suitable') {
      return isAnyFilterActive ? filteredApplications : suitableProfiles;
    }
    if (isAnyFilterActive) {
      return filteredApplications;
    }
    return mergeApplicationsWithApplyClicks(applications, applyClicks, profileMap);
  }, [
    activeTab,
    isAnyFilterActive,
    filteredApplications,
    suitableProfiles,
    applications,
    applyClicks,
    profileMap,
  ]);

  const clickOnlyCount = useMemo(
    () =>
      activeTab === 'suitable'
        ? 0
        : Math.max(0, exportApplications.length - applications.length),
    [activeTab, exportApplications.length, applications.length],
  );

  const statusCounts = useMemo(
    () => summarizeApplicationStatuses(activeList),
    [activeList],
  );

  const outreachCounts = useMemo(
    () => summarizeOutreachCounts(activeList),
    [activeList],
  );

  const copySourceData = useMemo(() => {
    const primaryNorm = normalizeApplicantsForAssignment(activeList);
    const enrichedPrimary = mergeStudentProfilesIntoCandidates(
      primaryNorm.candidates,
      profileMap,
    );

    const filteredNorm = isAnyFilterActive
      ? normalizeApplicantsForAssignment(filteredApplications)
      : null;
    const enrichedFiltered = filteredNorm
      ? mergeStudentProfilesIntoCandidates(filteredNorm.candidates, profileMap)
      : null;

    const secondaryRows = activeTab === 'suitable' ? applications : suitableProfiles;
    const secondaryNorm = normalizeApplicantsForAssignment(secondaryRows, {
      includeExternalClicks: activeTab === 'suitable',
      includeWithdrawn: activeTab !== 'suitable',
    });
    const enrichedSecondary = mergeStudentProfilesIntoCandidates(
      secondaryNorm.candidates,
      profileMap,
    );

    return {
      candidates: enrichedPrimary,
      stats: primaryNorm.stats,
      filteredCandidates: enrichedFiltered,
      suitablePool:
        activeTab === 'applicants' && enrichedSecondary.length > 0
          ? { candidates: enrichedSecondary, stats: secondaryNorm.stats }
          : null,
    };
  }, [activeList, filteredApplications, isAnyFilterActive, activeTab, applications, suitableProfiles, profileMap]);

  const handleClearFilters = () => {
    setSearchQuery('');
    setStatusFilter(ALL_APPLICATION_STATUSES);
    setQualificationFilter('all');
    setPassoutYearFilter('all');
    setSkillFilter('all');
    setOutreachFilter('all');
    setIsStarredOnly(false);
    setSortBy('newest');
  };

  const handleRecordOutreach = async ({ applications: targetApps = [], type, templateId = 'custom' }) => {
    if (!Array.isArray(targetApps) || targetApps.length === 0) {
      return;
    }

    const timestamp = new Date().toISOString();
    const targetIds = new Set(targetApps.map((item) => item?.id).filter(Boolean));
    const applyOptimistic = (rows) =>
      rows.map((row) => {
        if (!targetIds.has(row.id)) return row;
        const currentOutreach = getApplicationOutreach(row);
        const nextOutreach =
          type === 'vcf'
            ? mergeVcfOutreach(currentOutreach, timestamp)
            : mergeWhatsappOutreach(currentOutreach, templateId, timestamp);
        return {
          ...row,
          outreach: nextOutreach,
          profileSnapshot: {
            ...(row.profileSnapshot || {}),
            outreach: nextOutreach,
          },
        };
      });

    if (activeTab === 'suitable') {
      setSuitableProfiles((current) => applyOptimistic(current));
    } else {
      setApplications((current) => applyOptimistic(current));
    }

    try {
      await recordApplicationsOutreach({
        items: targetApps,
        type,
        templateId,
        timestamp,
      });
    } catch (err) {
      console.warn('Could not persist outreach tracking:', err);
    }
  };

  useEffect(() => {
    setSelectedIds(new Set());
  }, [jobId]);

  const selectedApplications = useMemo(
    () => activeList.filter((app) => selectedIds.has(app.id)),
    [activeList, selectedIds],
  );

  const selectedReachableCount = useMemo(
    () =>
      selectedApplications.filter((app) => extractOutreachCandidate(app, job).hasValidPhone)
        .length,
    [selectedApplications, job],
  );

  const visibleAllSelected =
    filteredApplications.length > 0 &&
    filteredApplications.every((app) => selectedIds.has(app.id));

  const visibleSomeSelected =
    filteredApplications.some((app) => selectedIds.has(app.id)) && !visibleAllSelected;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = visibleSomeSelected;
    }
  }, [visibleSomeSelected]);

  const handleToggleSelect = (applicationId) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(applicationId)) {
        next.delete(applicationId);
      } else {
        next.add(applicationId);
      }
      return next;
    });
  };

  const handleToggleSelectAllVisible = () => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (visibleAllSelected) {
        for (const app of filteredApplications) {
          next.delete(app.id);
        }
      } else {
        for (const app of filteredApplications) {
          next.add(app.id);
        }
      }
      return next;
    });
  };

  const handleSelectTopBatch = (limit = 20) => {
    const picked = new Set();
    for (const app of filteredApplications) {
      if (picked.size >= limit) break;
      if (extractOutreachCandidate(app, job).hasValidPhone) {
        picked.add(app.id);
      }
    }
    if (picked.size === 0) {
      for (const app of filteredApplications.slice(0, limit)) {
        picked.add(app.id);
      }
    }
    setSelectedIds(picked);
  };

  const handleStatusChange = async (applicationId, status, meta = {}) => {
    const isSuitable = meta.isSuitableProfile || activeTab === 'suitable';
    if (isSuitable) {
      const updated = await updateSuitableProfileStage({
        profileId: applicationId,
        status,
        jobId: meta.jobId || jobId,
        studentUserId: meta.studentUserId,
        viewType: meta.viewType,
        forceNotify: meta.forceNotify,
      });
      setSuitableProfiles((current) =>
        current.map((row) =>
          row.id === updated.id ? { ...row, ...updated, isSuitableProfile: true } : row,
        ),
      );
      return;
    }

    const updated = await updateApplicationStatus({
      applicationId,
      status,
      jobId: meta.jobId || jobId,
      studentUserId: meta.studentUserId,
      viewType: meta.viewType,
      forceNotify: meta.forceNotify,
    });
    setApplications((current) =>
      current.map((row) => (row.id === updated.id ? updated : row)),
    );
  };

  const handleApplicationUpdate = (updated) => {
    if (!updated) return;
    if (updated.isSuitableProfile || activeTab === 'suitable') {
      setSuitableProfiles((current) =>
        current.map((row) => {
          if (row.id !== updated.id) return row;
          return {
            ...row,
            ...updated,
            isSuitableProfile: true,
            profileSnapshot: {
              ...(row.profileSnapshot || {}),
              ...(updated.profileSnapshot || {}),
            },
          };
        }),
      );
      return;
    }

    setApplications((current) =>
      current.map((row) => {
        if (row.id !== updated.id) return row;
        return {
          ...row,
          ...updated,
          profileSnapshot: {
            ...(row.profileSnapshot || {}),
            ...(updated.profileSnapshot || {}),
          },
        };
      }),
    );
  };

  const hasAnyCopyableSource =
    applications.length > 0 || suitableProfiles.length > 0;

  return (
    <AdminShell
      title="Job applications"
      description={job ? `${job.title} · ${job.company}` : 'Review applicants for this job.'}
    >
      <SEO title="Job applications | Vizag Jobs Admin" canonical={`/admin/jobs/${jobId}/applications`} />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-4">
          <Link to={getAdminJobsListPath(job)} className="inline-flex min-h-11 items-center text-sm font-semibold text-blue-700 hover:text-blue-800">
            ← Back to jobs
          </Link>
          {job ? (
            <Link
              to={`/admin/jobs/${job.id}/edit`}
              className="inline-flex min-h-11 items-center text-sm font-semibold text-slate-600 hover:text-slate-800"
            >
              Edit job
            </Link>
          ) : null}
        </div>
        {!isLoading && (exportApplications.length > 0 || hasAnyCopyableSource) ? (
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {hasAnyCopyableSource ? (
              <button
                type="button"
                onClick={() => setCopyOpen(true)}
                className="min-h-11 flex-1 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-950 shadow-2xs transition hover:bg-amber-100 sm:flex-none"
                title="Copy applicants from this job to another job as Suitable Profiles"
              >
                🌟 Copy Applicants to Job ({copySourceData.candidates.length})
              </button>
            ) : null}
            {exportApplications.length > 0 ? (
              <button
                type="button"
                onClick={() => setExportOpen(true)}
                className="min-h-11 flex-1 rounded-2xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 sm:flex-none"
              >
                Download Excel
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {copyNotice ? (
        <div
          role="status"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          <span>{copyNotice.message}</span>
          {copyNotice.targetJobId ? (
            <Link
              to={`/admin/jobs/${copyNotice.targetJobId}/applications?tab=suitable`}
              className="inline-flex min-h-9 items-center rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
            >
              View on {copyNotice.targetJobTitle || 'target job'} →
            </Link>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
      ) : null}

      {isLoading ? <LoadingSpinner message="Loading applications..." /> : null}

      {!isLoading && (applications.length > 0 || suitableProfiles.length > 0) ? (
        <div className="mb-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleTabChange('applicants')}
            aria-pressed={activeTab === 'applicants'}
            className={`min-h-11 rounded-2xl px-4 py-2 text-sm font-bold transition ${
              activeTab === 'applicants'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Direct Applicants ({applications.length})
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('suitable')}
            aria-pressed={activeTab === 'suitable'}
            className={`min-h-11 rounded-2xl px-4 py-2 text-sm font-bold transition ${
              activeTab === 'suitable'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'border border-amber-200 bg-amber-50/70 text-amber-950 hover:bg-amber-100'
            }`}
          >
            🌟 Suitable Profiles ({suitableProfiles.length})
          </button>
        </div>
      ) : null}

      {!isLoading ? (
        <div className="mb-6 rounded-3xl border border-indigo-100 bg-indigo-50/60 px-5 py-4">
          <p className="break-words text-2xl font-black text-slate-950">
            {filteredApplications.length}{' '}
            {activeTab === 'suitable'
              ? `suitable profile${filteredApplications.length === 1 ? '' : 's'}`
              : `application${filteredApplications.length === 1 ? '' : 's'}`}
            {filteredApplications.length !== activeList.length ? (
              <span className="ml-2 text-base font-semibold text-slate-600">
                of {activeList.length}
              </span>
            ) : null}
          </p>
          {activeList.length > 0 ? (
            <div className="mt-3 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5" aria-label="Filter by hiring status">
                <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Status:
                </span>
                {Object.entries(statusCounts).map(([status, count]) => {
                  const isActive = statusFilter === status;
                  const label =
                    status === 'screened' ? 'Screened / Shortlisted' : formatApplicationStatus(status);
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() =>
                        setStatusFilter((current) =>
                          current === status ? ALL_APPLICATION_STATUSES : status,
                        )
                      }
                      aria-pressed={isActive}
                      className={`inline-flex min-h-9 items-center rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                        isActive
                          ? 'border-indigo-600 bg-indigo-600 text-white shadow-2xs'
                          : 'border-white/80 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/70'
                      }`}
                    >
                      {label}: {count}
                    </button>
                  );
                })}
                {statusFilter === ALL_APPLICATION_STATUSES && clickOnlyCount > 0 ? (
                  <span className="rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-1 text-xs font-semibold text-cyan-800">
                    Unique apply clicks in Excel: {clickOnlyCount}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-1.5" aria-label="Filter by WhatsApp or VCF outreach">
                <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Outreach:
                </span>
                {[
                  { id: 'not_contacted_outreach', label: '🆕 Needs Outreach', count: outreachCounts.needsOutreach },
                  { id: 'whatsapp_group_invite', label: '💬 Group Invite Sent', count: outreachCounts.groupInviteSent },
                  { id: 'whatsapp_shortlisted', label: '💬 Shortlist Msg Sent', count: outreachCounts.shortlistedSent },
                  { id: 'whatsapp_interview_pass', label: '💬 Interview Pass Sent', count: outreachCounts.interviewPassSent },
                  { id: 'whatsapp_custom', label: '💬 Custom Msg Sent', count: outreachCounts.customSent },
                  { id: 'vcf_downloaded', label: '📇 VCF Downloaded', count: outreachCounts.vcfDownloaded },
                ].map((chip) => {
                  const isActive = outreachFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() =>
                        setOutreachFilter((current) => (current === chip.id ? 'all' : chip.id))
                      }
                      aria-pressed={isActive}
                      className={`inline-flex min-h-9 items-center rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                        isActive
                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-2xs'
                          : 'border-emerald-200/80 bg-white text-slate-700 hover:border-emerald-400 hover:bg-emerald-50/60'
                      }`}
                    >
                      {chip.label}: {chip.count}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : clickOnlyCount > 0 ? (
            <p className="mt-2 text-sm text-slate-700">
              No on-platform applications yet.{' '}
              <span className="font-semibold text-cyan-800">
                {clickOnlyCount} unique apply-click profile{clickOnlyCount === 1 ? '' : 's'}
              </span>{' '}
              will be included in the Excel download.
            </p>
          ) : (
            <p className="mt-1 text-sm text-slate-600">
              {activeTab === 'suitable'
                ? 'Candidates assigned or copied by Admin as Suitable Profiles appear here and in the employer dashboard.'
                : 'Students who apply on-platform will show here. Unique Apply-click profiles can still be downloaded as Excel when people click Apply on an external listing.'}
            </p>
          )}
        </div>
      ) : null}

      {!isLoading && activeList.length > 0 ? (
        <ApplicationFilters
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          status={statusFilter}
          onStatusChange={setStatusFilter}
          qualification={qualificationFilter}
          onQualificationChange={setQualificationFilter}
          passoutYear={passoutYearFilter}
          onPassoutYearChange={setPassoutYearFilter}
          skill={skillFilter}
          onSkillChange={setSkillFilter}
          outreach={outreachFilter}
          onOutreachChange={setOutreachFilter}
          showOutreachFilter={true}
          isStarredOnly={isStarredOnly}
          onStarredToggle={setIsStarredOnly}
          sortBy={sortBy}
          onSortChange={setSortBy}
          filteredCount={filteredApplications.length}
          totalCount={activeList.length}
          onClear={handleClearFilters}
          availableYears={filterOptions.availableYears}
          availableDegrees={filterOptions.availableDegrees}
          topSkills={filterOptions.topSkills}
          starredCount={filterOptions.starredCount}
        />
      ) : null}

      {!isLoading && activeList.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center">
          <h3 className="text-lg font-bold text-slate-900">
            {activeTab === 'suitable' ? 'No suitable profiles assigned yet' : 'No applications yet'}
          </h3>
          <p className="mt-2 text-sm text-slate-600">
            {activeTab === 'suitable'
              ? 'Use "Assign to Job" in Student registrations or "Copy Applicants to Job" on another job to add Suitable Profiles here.'
              : 'Students will appear here after applying to this job.'}
          </p>
        </div>
      ) : null}

      {!isLoading && activeList.length > 0 && filteredApplications.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center">
          <h3 className="text-lg font-bold text-slate-900">No matching applicants</h3>
          <p className="mt-2 text-sm text-slate-600">
            {isStarredOnly
              ? 'You have the Starred filter active. If you just unstarred a candidate, reset filters to see all applicants.'
              : 'Try adjusting your search keywords or clear the filters.'}
          </p>
          <button
            type="button"
            onClick={handleClearFilters}
            className="mt-4 inline-flex min-h-11 items-center rounded-2xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-500"
          >
            Clear all filters
          </button>
        </div>
      ) : null}

      {!isLoading && filteredApplications.length > 0 ? (
        <>
          <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={visibleAllSelected}
                  onChange={handleToggleSelectAllVisible}
                  className="h-4 w-4 rounded border-slate-300 accent-emerald-600"
                />
                <span>
                  {visibleAllSelected
                    ? `Deselect all (${filteredApplications.length})`
                    : `Select all visible (${filteredApplications.length})`}
                </span>
              </label>

              {filteredApplications.length > 20 ? (
                <button
                  type="button"
                  onClick={() => handleSelectTopBatch(20)}
                  className="min-h-11 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900 transition hover:bg-emerald-100"
                >
                  Pick top 20 with phone
                </button>
              ) : null}

              {selectedApplications.length > 0 ? (
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
                    {selectedApplications.length} selected ({selectedReachableCount} with phone)
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedIds(new Set())}
                    className="min-h-11 rounded-xl border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Clear
                  </button>
                </div>
              ) : (
                <span className="text-xs text-slate-500">
                  Select students to message in bulk or save as WhatsApp Group contacts.
                </span>
              )}
            </div>

            {selectedApplications.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBulkWhatsAppState({ open: true, mode: 'queue' })}
                  className="min-h-11 flex-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-emerald-700 sm:flex-none"
                >
                  💬 Bulk WhatsApp ({selectedReachableCount})
                </button>
                <button
                  type="button"
                  onClick={() => setBulkWhatsAppState({ open: true, mode: 'group' })}
                  className="min-h-11 flex-1 rounded-xl border border-cyan-300 bg-cyan-50 px-3.5 py-2 text-xs font-bold text-cyan-950 shadow-2xs transition hover:bg-cyan-100 sm:flex-none"
                >
                  📇 Group Contacts .vcf ({selectedReachableCount})
                </button>
              </div>
            ) : null}
          </div>

          <div className="space-y-4">
            {filteredApplications.map((application) => (
              <JobApplicationCard
                key={application.id}
                application={application}
                onStatusChange={handleStatusChange}
                onApplicationUpdate={handleApplicationUpdate}
                isAdmin={true}
                job={job}
                selectable={true}
                isSelected={selectedIds.has(application.id)}
                onToggleSelect={handleToggleSelect}
              />
            ))}
          </div>

          {selectedApplications.length > 0 ? (
            <div className="sticky bottom-3 z-20 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-slate-950/95 px-4 py-3 text-white shadow-xl backdrop-blur">
              <div className="text-xs sm:text-sm">
                <span className="font-black">{selectedApplications.length} selected</span>
                <span className="ml-2 text-slate-300">
                  ({selectedReachableCount} with WhatsApp number)
                </span>
              </div>
              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <button
                  type="button"
                  onClick={() => setBulkWhatsAppState({ open: true, mode: 'queue' })}
                  className="min-h-11 flex-1 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 transition hover:bg-emerald-400 sm:flex-none"
                >
                  💬 Bulk WhatsApp ({selectedReachableCount})
                </button>
                <button
                  type="button"
                  onClick={() => setBulkWhatsAppState({ open: true, mode: 'group' })}
                  className="min-h-11 flex-1 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-black text-slate-950 transition hover:bg-cyan-300 sm:flex-none"
                >
                  📇 Group Contacts (.vcf)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="min-h-11 rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                >
                  Clear
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      {paymentCandidate && (
        <AdminCandidatePaymentModal
          open={Boolean(paymentCandidate)}
          onClose={() => setPaymentCandidate(null)}
          student={{
            userId: paymentCandidate.studentUserId,
            fullName: paymentCandidate.profileSnapshot?.fullName || 'Candidate',
            phone: paymentCandidate.profileSnapshot?.phone || '',
            contactEmail: paymentCandidate.profileSnapshot?.email || '',
            isPaid: paymentCandidate.isPaid,
            paymentAmount: paymentCandidate.paymentAmount,
            paymentDate: paymentCandidate.paymentDate,
            placedCompany: paymentCandidate.placedCompany || job?.company || '',
            paymentNotes: paymentCandidate.paymentNotes || (job ? `Hired for ${job.title}` : ''),
            activePlacement: { company: job?.company, jobTitle: job?.title },
          }}
          onSuccess={(updated) => {
            const applyPayment = (app) =>
              app.studentUserId === updated.userId
                ? {
                    ...app,
                    isPaid: updated.isPaid,
                    paymentAmount: updated.paymentAmount,
                    paymentDate: updated.paymentDate,
                    placedCompany: updated.placedCompany,
                    paymentNotes: updated.paymentNotes,
                  }
                : app;
            setApplications((current) => current.map(applyPayment));
            setSuitableProfiles((current) => current.map(applyPayment));
          }}
        />
      )}

      <ApplicationExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        applications={exportApplications}
        job={job}
      />

      <BulkWhatsAppDialog
        open={bulkWhatsAppState.open}
        initialMode={bulkWhatsAppState.mode}
        onClose={() => setBulkWhatsAppState((prev) => ({ ...prev, open: false }))}
        applications={selectedApplications}
        job={job}
        onRecordOutreach={handleRecordOutreach}
      />

      <AssignCandidatesDialog
        open={copyOpen}
        onClose={() => setCopyOpen(false)}
        sourceJob={job ? { id: job.id, title: job.title, company: job.company } : { id: jobId, title: 'Source job', company: '' }}
        excludeJobId={job?.id || jobId}
        candidates={copySourceData.candidates}
        filteredCandidates={copySourceData.filteredCandidates}
        suitablePool={copySourceData.suitablePool}
        skippedSummary={copySourceData.stats}
        onAssigned={({ count, jobId: targetJobId, jobTitle, company }) => {
          setCopyNotice({
            message: buildCopyApplicantsNotice({
              count,
              sourceJobTitle: job?.title || '',
              targetJobTitle: jobTitle,
              targetCompany: company,
            }),
            targetJobId,
            targetJobTitle: jobTitle,
          });
        }}
      />
    </AdminShell>
  );
}
