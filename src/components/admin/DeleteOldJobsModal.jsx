import { useEffect, useId, useRef, useState } from 'react';
import { ADMIN_DELETE_OLD_JOBS_AFTER_DAYS } from '../../lib/jobRetention';
import { deleteOldJobs, previewOldJobsDelete } from '../../services/adminJobs';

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
 * Confirmation modal for permanently deleting externally fetched jobs posted more than 90 days ago.
 * Admin-posted and employer-posted jobs are always excluded and protected.
 */
export default function DeleteOldJobsModal({
  isOpen,
  onClose,
  onDeleted,
  olderThanDays = ADMIN_DELETE_OLD_JOBS_AFTER_DAYS,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [preview, setPreview] = useState(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');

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

    previewOldJobsDelete({ olderThanDays, scope: 'external' })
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
  }, [isOpen, olderThanDays]);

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
      const result = await deleteOldJobs({ olderThanDays, scope: 'external' });
      onDeleted?.(result);
      onClose?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete old jobs.');
    } finally {
      setIsDeleting(false);
    }
  };

  const totalCount = preview?.totalCount ?? 0;
  const protectedCount = preview?.protectedCount ?? 0;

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
              External jobs cleanup
            </p>
            <h1 id={titleId} className="mt-1 text-lg font-black text-slate-950 sm:text-xl">
              Delete old external jobs ({olderThanDays}+ days)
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
          Permanently deletes externally fetched jobs (Naukri, LinkedIn, Indeed) posted more than{' '}
          {olderThanDays} days ago
          {preview?.cutoffAt ? ` (before ${formatCutoffDate(preview.cutoffAt)})` : ''}.
        </p>

        <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
          Protected: Jobs posted by Admin or Employers (and their student applications) are excluded
          and will NOT be deleted
          {preview ? ` (${protectedCount.toLocaleString()} kept safe: ${preview.adminCount.toLocaleString()} admin/company, ${preview.employerCount.toLocaleString()} employer).` : '.'}
        </div>

        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          {isLoadingPreview ? (
            <p className="text-sm font-medium text-slate-600">
              Counting external jobs posted more than {olderThanDays} days ago…
            </p>
          ) : preview ? (
            <div className="space-y-2.5 text-sm">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold text-slate-700">External old jobs to delete</span>
                <span className="text-2xl font-black text-rose-700 tabular-nums">
                  {totalCount.toLocaleString()}
                </span>
              </div>

              {totalCount > 0 ? (
                <>
                  <p className="text-xs text-slate-600">
                    Status breakdown: {preview.archivedCount.toLocaleString()} archived ·{' '}
                    {preview.publishedCount.toLocaleString()} published ·{' '}
                    {preview.draftPendingCount.toLocaleString()} draft/pending.
                  </p>

                  {preview.applicationsCount > 0 || preview.questionsCount > 0 ? (
                    <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                      Cascade notice: {preview.applicationsCount.toLocaleString()} linked
                      application(s) and {preview.questionsCount.toLocaleString()} Q&amp;A item(s)
                      on these external jobs will also be removed.
                    </p>
                  ) : null}
                </>
              ) : (
                <p className="text-xs text-emerald-700">
                  No external jobs posted more than {olderThanDays} days ago were found.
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
              ? 'Deleting old external jobs…'
              : totalCount > 0
                ? `Delete ${totalCount.toLocaleString()} external job${totalCount === 1 ? '' : 's'}`
                : 'No old external jobs to delete'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
