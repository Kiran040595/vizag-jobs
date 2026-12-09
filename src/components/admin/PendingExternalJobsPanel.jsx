import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getJobDetailPath } from '../../lib/jobRoutes';
import {
  filterPendingLinkedInJobs,
  getLinkedInJobChannel,
  summarizePendingLinkedInJobs,
} from '../../lib/pendingLinkedInJobs';

const PAGE_SIZE = 20;

const formatDateTime = (value) => {
  if (!value) return 'Not set';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
};

const safeExternalUrl = (job) => {
  const raw = String(job?.apply_link || job?.source_url || '').trim();
  if (!raw || /^(null|undefined|none)$/i.test(raw)) return null;
  if (/^https?:\/\//i.test(raw) || /^mailto:/i.test(raw)) return raw;
  return null;
};

export default function PendingExternalJobsPanel({
  jobs = [],
  loading = false,
  onApprove,
  onArchive,
  onBulkApprove,
  onBulkArchive,
}) {
  const searchInputId = useId();
  const [channelFilter, setChannelFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [busyJobId, setBusyJobId] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [panelError, setPanelError] = useState('');
  const [panelNotice, setPanelNotice] = useState('');

  const counts = useMemo(() => summarizePendingLinkedInJobs(jobs), [jobs]);
  const filteredJobs = useMemo(
    () => filterPendingLinkedInJobs(jobs, { channel: channelFilter, search: searchTerm }),
    [jobs, channelFilter, searchTerm],
  );

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageJobs = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredJobs.slice(start, start + PAGE_SIZE);
  }, [filteredJobs, safePage]);

  const pageIds = useMemo(() => pageJobs.map((job) => job.id).filter(Boolean), [pageJobs]);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const selectedIdsOnFiltered = useMemo(() => {
    const allowed = new Set(filteredJobs.map((job) => job.id));
    return [...selectedIds].filter((id) => allowed.has(id));
  }, [filteredJobs, selectedIds]);

  const handleChannelChange = (nextChannel) => {
    setChannelFilter(nextChannel);
    setPage(1);
  };

  const handleSearchChange = (event) => {
    setSearchTerm(event.target.value);
    setPage(1);
  };

  const toggleSelectJob = (jobId) => {
    if (!jobId) return;
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(jobId)) next.delete(jobId);
      else next.add(jobId);
      return next;
    });
  };

  const toggleSelectPage = () => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (allPageSelected) {
        for (const id of pageIds) next.delete(id);
      } else {
        for (const id of pageIds) next.add(id);
      }
      return next;
    });
  };

  const handleApproveOne = async (job) => {
    if (!onApprove || !job?.id) return;
    setBusyJobId(job.id);
    setPanelError('');
    setPanelNotice('');
    try {
      await onApprove(job);
      setSelectedIds((current) => {
        const next = new Set(current);
        next.delete(job.id);
        return next;
      });
      setPanelNotice(`Approved and published "${job.title}". Public visitors can now see this job.`);
    } catch (error) {
      setPanelError(error instanceof Error ? error.message : 'Could not approve job.');
    } finally {
      setBusyJobId('');
    }
  };

  const handleArchiveOne = async (job) => {
    if (!onArchive || !job?.id) return;
    setBusyJobId(job.id);
    setPanelError('');
    setPanelNotice('');
    try {
      await onArchive(job);
      setSelectedIds((current) => {
        const next = new Set(current);
        next.delete(job.id);
        return next;
      });
      setPanelNotice(`Archived "${job.title}". It remains hidden from public visitors.`);
    } catch (error) {
      setPanelError(error instanceof Error ? error.message : 'Could not archive job.');
    } finally {
      setBusyJobId('');
    }
  };

  const handleBulkAction = async (mode) => {
    const ids = selectedIdsOnFiltered;
    if (ids.length === 0) return;
    if (mode === 'archive') {
      const ok = window.confirm(
        `Archive ${ids.length} selected LinkedIn job${ids.length === 1 ? '' : 's'}? They will be removed from this queue and stay hidden from public visitors.`,
      );
      if (!ok) return;
    }

    setBulkBusy(true);
    setPanelError('');
    setPanelNotice('');
    try {
      if (mode === 'approve' && onBulkApprove) {
        await onBulkApprove(ids);
        setPanelNotice(
          `Approved and published ${ids.length} LinkedIn listing${ids.length === 1 ? '' : 's'}. Public visitors can now see them.`,
        );
      } else if (mode === 'archive' && onBulkArchive) {
        await onBulkArchive(ids);
        setPanelNotice(`Archived ${ids.length} LinkedIn listing${ids.length === 1 ? '' : 's'}.`);
      }
      setSelectedIds((current) => {
        const next = new Set(current);
        for (const id of ids) next.delete(id);
        return next;
      });
    } catch (error) {
      setPanelError(error instanceof Error ? error.message : 'Bulk action failed.');
    } finally {
      setBulkBusy(false);
    }
  };

  if (loading && counts.total === 0) {
    return null;
  }

  return (
    <section
      id="pending-linkedin"
      className="mb-8 rounded-3xl border border-blue-200 bg-white p-4 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-black text-slate-950">Pending LinkedIn approval</h2>
            <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-0.5 text-xs font-bold text-blue-800">
              {counts.total} awaiting review
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            LinkedIn Jobs and LinkedIn Posts are hidden from public visitors until you approve them.
            Review details below or open Preview, then click <strong>Approve &amp; publish</strong> to make a job live.
          </p>
        </div>
      </div>

      {counts.total === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-600">
          No pending LinkedIn jobs or posts right now. New items fetched by LinkedIn automation will appear here for your approval.
        </p>
      ) : (
        <>
          <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter pending LinkedIn items by source">
              {[
                { id: 'all', label: `All LinkedIn (${counts.total})` },
                { id: 'linkedin_jobs', label: `LinkedIn Jobs (${counts.linkedinJobs})` },
                { id: 'linkedin_posts', label: `LinkedIn Posts (${counts.linkedinPosts})` },
              ].map((tab) => {
                const active = channelFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleChannelChange(tab.id)}
                    className={`min-h-11 rounded-2xl border px-3.5 py-2 text-xs font-semibold transition ${
                      active
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="w-full lg:max-w-sm">
              <label htmlFor={searchInputId} className="block text-xs font-semibold text-slate-700">
                Search pending LinkedIn listings
              </label>
              <input
                id={searchInputId}
                type="search"
                value={searchTerm}
                onChange={handleSearchChange}
                placeholder="Filter by title, company, location, slug..."
                className="mt-1 h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-base text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 sm:text-sm"
              />
            </div>
          </div>

          {filteredJobs.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-xs font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={allPageSelected}
                  onChange={toggleSelectPage}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                Select this page ({selectedIdsOnFiltered.length} selected)
              </label>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={bulkBusy || selectedIdsOnFiltered.length === 0}
                  onClick={() => handleBulkAction('approve')}
                  className="min-h-11 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {bulkBusy ? 'Working…' : `Approve & publish (${selectedIdsOnFiltered.length})`}
                </button>
                <button
                  type="button"
                  disabled={bulkBusy || selectedIdsOnFiltered.length === 0}
                  onClick={() => handleBulkAction('archive')}
                  className="min-h-11 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Archive ({selectedIdsOnFiltered.length})
                </button>
              </div>
            </div>
          ) : null}

          {panelError ? (
            <p role="alert" className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {panelError}
            </p>
          ) : null}

          {panelNotice ? (
            <p role="status" aria-live="polite" className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              {panelNotice}
            </p>
          ) : null}

          {pageJobs.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-600">
              No pending LinkedIn listings match your current search or source filter.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {pageJobs.map((job) => {
                const channel = getLinkedInJobChannel(job);
                const isPost = channel === 'linkedin_posts';
                const isBusy = bulkBusy || busyJobId === job.id;
                const isSelected = selectedIds.has(job.id);
                const externalUrl = safeExternalUrl(job);
                const detailPath = getJobDetailPath(job);
                const checkboxId = `pending-linkedin-select-${job.id}`;

                return (
                  <li
                    key={job.id}
                    className={`rounded-2xl border p-4 transition ${
                      isSelected ? 'border-blue-300 bg-blue-50/40' : 'border-slate-200 bg-slate-50/60'
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 gap-3">
                        <div className="pt-0.5">
                          <label htmlFor={checkboxId} className="sr-only">
                            Select {job.title}
                          </label>
                          <input
                            id={checkboxId}
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectJob(job.id)}
                            className="h-5 w-5 rounded border-slate-300 text-blue-600"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="break-words text-base font-bold text-slate-950">
                              {job.title || 'Untitled job'}
                            </h3>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                isPost
                                  ? 'border-indigo-200 bg-indigo-50 text-indigo-800'
                                  : 'border-sky-200 bg-sky-50 text-sky-800'
                              }`}
                            >
                              {isPost ? 'LinkedIn Post' : 'LinkedIn Job'}
                            </span>
                            <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
                              Admin only (Pending)
                            </span>
                          </div>

                          <p className="mt-1 break-words text-sm text-slate-700">
                            <span className="font-semibold">{job.company || 'Unknown company'}</span>
                            {' · '}
                            {job.location || 'Visakhapatnam'}
                            {job.category ? ` · ${job.category}` : ''}
                            {job.experience ? ` · ${job.experience}` : ''}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            Saved: {formatDateTime(job.created_at || job.posted_at)}
                            {job.slug ? (
                              <>
                                {' · '}
                                <span className="break-all font-mono">{job.slug}</span>
                              </>
                            ) : null}
                          </p>

                          {job.short_description ? (
                            <p className="mt-2 break-words text-sm leading-6 text-slate-700">
                              {job.short_description}
                            </p>
                          ) : null}

                          <details className="mt-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                            <summary className="min-h-10 cursor-pointer list-none py-1 text-xs font-semibold text-slate-700">
                              Show full description &amp; links
                            </summary>
                            <div className="mt-2 space-y-2 border-t border-slate-100 pt-2 text-xs text-slate-700">
                              {job.apply_link ? (
                                <p className="break-all">
                                  <span className="font-semibold text-slate-900">Apply link: </span>
                                  <span className="font-mono">{job.apply_link}</span>
                                </p>
                              ) : null}
                              {job.source_url ? (
                                <p className="break-all">
                                  <span className="font-semibold text-slate-900">Source URL: </span>
                                  <span className="font-mono">{job.source_url}</span>
                                </p>
                              ) : null}
                              {Array.isArray(job.skills) && job.skills.length > 0 ? (
                                <p className="break-words">
                                  <span className="font-semibold text-slate-900">Skills: </span>
                                  {job.skills.join(', ')}
                                </p>
                              ) : null}
                              {job.description ? (
                                <div className="max-h-56 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-2.5 leading-5 text-slate-800">
                                  {job.description}
                                </div>
                              ) : null}
                            </div>
                          </details>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 sm:shrink-0 sm:justify-end">
                        {detailPath ? (
                          <Link
                            to={detailPath}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Preview ${job.title || 'job'} in new tab`}
                            className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                          >
                            Preview
                          </Link>
                        ) : null}
                        <Link
                          to={`/admin/jobs/${job.id}/edit`}
                          aria-label={`Edit ${job.title || 'job'}`}
                          className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                        >
                          Edit
                        </Link>
                        {externalUrl ? (
                          <a
                            href={externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open LinkedIn source link for ${job.title || 'job'}`}
                            className="inline-flex min-h-11 items-center rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 transition hover:bg-sky-100"
                          >
                            Source link
                          </a>
                        ) : null}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleArchiveOne(job)}
                          aria-label={`Archive ${job.title || 'job'}`}
                          className="min-h-11 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Archive
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApproveOne(job)}
                          aria-label={`Approve & publish ${job.title || 'job'}`}
                          className="min-h-11 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {busyJobId === job.id ? 'Approving…' : 'Approve & publish'}
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {totalPages > 1 ? (
            <nav
              aria-label="Pending LinkedIn pagination"
              className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-xs font-semibold text-slate-700"
            >
              <span>
                Page {safePage} of {totalPages} ({filteredJobs.length} listing{filteredJobs.length === 1 ? '' : 's'})
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                  className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </nav>
          ) : null}
        </>
      )}
    </section>
  );
}
