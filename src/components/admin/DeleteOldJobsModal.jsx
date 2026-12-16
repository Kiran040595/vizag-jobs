import { useEffect, useId, useRef, useState } from 'react';
import { ADMIN_DELETE_OLD_JOBS_AFTER_DAYS } from '../../lib/jobRetention';
import { deleteOldJobs, previewOldJobsDelete } from '../../services/adminJobs';

const SCOPE_LABELS = {
  all: 'All jobs across portal',
  admin: 'Admin & company career jobs only',
  employer: 'Employer submissions only',
  external: 'External fetch jobs (Naukri / LinkedIn / Indeed) only',
};

const formatCutoffDate = (iso) => {
  if (!iso) return `${ADMIN_DELETE_OLD_JOBS_AFTER_DAYS}+ days ago`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

/**
 * Confirmation modal for permanently deleting jobs posted more than 90 days ago.
 * Uses native <dialog> with showModal() and loads live preview counts before deleting.
 */
export default function DeleteOldJobsModal({
  isOpen,
  onClose,
  onDeleted,
  pageScope = null,
  olderThanDays = ADMIN_DELETE_OLD_JOBS_AFTER_DAYS,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [selectedScope, setSelectedScope] = useState('all');
  const [preview, setPreview] = useState(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedScope('all');
      setError('');
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;

    let ignore = false;
    setIsLoadingPreview(true);
    setError('');

    previewOldJobsDelete({ olderThanDays, scope: selectedScope })
      .then((data) => {
        if (!ignore) {
          setPreview(data);
        }
      })
      .catch((err) => {
        if (!ignore) {
          setPreview(null);
          setError(err instanceof Error ? err.message : 'Could not load old jobs count.');
        }
      })
      .finally(() => {
        if (!ignore) {
          setIsLoadingPreview(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [isOpen, olderThanDays, selectedScope]);

  const handleClose = () => {
    if (isDeleting) return;
    onClose?.();
  };

  const handleConfirmDelete = async () => {
    if (isDeleting || isLoadingPreview || !preview || preview.totalCount === 0) {
      return;
    }

    setIsDeleting(true);
    setError('');

    try {
      const result = await deleteOldJobs({ olderThanDays, scope: selectedScope });
      onDeleted?.(result);
      onClose?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete old jobs.');
    } finally {
      setIsDeleting(false);
    }
  };

  const scopeOptions = ['all'];
  if (pageScope && SCOPE_LABELS[pageScope] && pageScope !== 'all') {
    scopeOptions.push(pageScope);
  }

  const totalCount = preview?.totalCount ?? 0;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (isDeleting) {
          event.preventDefault();
          return;
        }
        event.preventDefault();
        handleClose();
      }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">
              Permanent cleanup
            </p>
            <h1 id={titleId} className="mt-1 text-lg font-black text-slate-950 sm:text-xl">
              Delete jobs older than {olderThanDays} days
            </h1>
          </div>
          <button
            type="button"
            disabled={isDeleting}
            onClick={handleClose}
            aria-label="Close dialog"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        <p className="mt-2 text-sm text-slate-600">
          Permanently deletes jobs posted more than {olderThanDays} days ago
          {preview?.cutoffAt ? ` (before ${formatCutoffDate(preview.cutoffAt)})` : ''}. This action
          cannot be undone.
        </p>

        {scopeOptions.length > 1 ? (
          <fieldset className="mt-4 space-y-2">
            <legend className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Cleanup scope
            </legend>
            {scopeOptions.map((option) => (
              <label
                key={option}
                className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-sm font-medium transition ${
                  selectedScope === option
                    ? 'border-rose-300 bg-rose-50/70 text-slate-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="old-jobs-cleanup-scope"
                  value={option}
                  checked={selectedScope === option}
                  disabled={isDeleting}
                  onChange={() => setSelectedScope(option)}
                  className="h-4 w-4 text-rose-600 focus:ring-rose-500"
                />
                <span>{SCOPE_LABELS[option]}</span>
              </label>
            ))}
          </fieldset>
        ) : null}

        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          {isLoadingPreview ? (
            <p className="text-sm font-medium text-slate-600">
              Counting jobs posted more than {olderThanDays} days ago…
            </p>
          ) : preview ? (
            <div className="space-y-2.5 text-sm">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold text-slate-700">Jobs to be deleted</span>
                <span className="text-2xl font-black text-rose-700 tabular-nums">
                  {totalCount.toLocaleString()}
                </span>
              </div>

              {totalCount > 0 ? (
                <>
                  {selectedScope === 'all' ? (
                    <div className="grid grid-cols-1 gap-1.5 border-t border-slate-200 pt-2.5 text-xs text-slate-600 sm:grid-cols-3">
                      <div className="rounded-xl bg-white px-2.5 py-2">
                        <span className="block text-slate-500">Admin &amp; Company</span>
                        <span className="font-bold text-slate-900">
                          {preview.adminCount.toLocaleString()}
                        </span>
                      </div>
                      <div className="rounded-xl bg-white px-2.5 py-2">
                        <span className="block text-slate-500">Employer</span>
                        <span className="font-bold text-slate-900">
                          {preview.employerCount.toLocaleString()}
                        </span>
                      </div>
                      <div className="rounded-xl bg-white px-2.5 py-2">
                        <span className="block text-slate-500">External fetch</span>
                        <span className="font-bold text-slate-900">
                          {preview.externalCount.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  ) : null}

                  <p className="text-xs text-slate-600">
                    Status breakdown: {preview.archivedCount.toLocaleString()} archived ·{' '}
                    {preview.publishedCount.toLocaleString()} published ·{' '}
                    {preview.draftPendingCount.toLocaleString()} draft/pending.
                  </p>

                  {preview.applicationsCount > 0 || preview.questionsCount > 0 ? (
                    <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                      Cascade notice: {preview.applicationsCount.toLocaleString()} linked student
                      application(s) and {preview.questionsCount.toLocaleString()} Q&amp;A item(s)
                      on these old jobs will also be removed.
                    </p>
                  ) : null}
                </>
              ) : (
                <p className="text-xs text-emerald-700">
                  No jobs posted more than {olderThanDays} days ago match this scope.
                </p>
              )}
            </div>
          ) : null}
        </div>

        {error ? (
          <p className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            autoFocus
            disabled={isDeleting}
            onClick={handleClose}
            className="min-h-11 rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting || isLoadingPreview || totalCount === 0}
            onClick={handleConfirmDelete}
            className="min-h-11 rounded-2xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isDeleting
              ? 'Deleting old jobs…'
              : totalCount > 0
                ? `Delete ${totalCount.toLocaleString()} old job${totalCount === 1 ? '' : 's'}`
                : 'No old jobs to delete'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
