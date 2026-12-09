import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { EDUCATION_STATUSES } from '../../lib/candidateEligibility';
import {
  getMissingQuickProfileFields,
  validateQuickProfilePatch,
} from '../../lib/quickProfilePrompt';
import { updateStudentQuickDetails } from '../../services/studentJobs';
import { useStudentAuth } from '../../hooks/useStudentAuth';
import { pushToast } from '../../lib/toast';
import GenderRadioGroup from './GenderRadioGroup';

const INPUT_CLASS =
  'mt-1.5 min-h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100';

/**
 * Native <dialog> prompt shown when an existing student tries to apply while
 * missing gender (or current city / education status).
 */
export default function QuickMissingProfileModal({
  open = true,
  onComplete,
  onDismiss,
}) {
  const { profile, refreshStudentAccess, user } = useStudentAuth();
  const dialogRef = useRef(null);
  const titleId = useId();
  const missing = useMemo(() => getMissingQuickProfileFields(profile), [profile]);

  const [values, setValues] = useState({
    gender: profile?.gender || '',
    current_city: profile?.current_city || '',
    education_status: profile?.education_status || '',
  });
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }

    return () => {
      if (dialog.open) dialog.close();
    };
  }, [open]);

  if (!open || !missing.needsPrompt) {
    return null;
  }

  const onlyGenderMissing =
    missing.needsGender && !missing.needsCurrentCity && !missing.needsEducationStatus;

  const handleBackdropClick = (event) => {
    if (event.target === dialogRef.current) {
      onDismiss?.();
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    let patch;
    try {
      patch = validateQuickProfilePatch(values, missing);
    } catch (validationError) {
      setError(validationError instanceof Error ? validationError.message : 'Please complete the required details.');
      return;
    }

    setIsSaving(true);
    try {
      await updateStudentQuickDetails(patch);
      if (user?.id) {
        await refreshStudentAccess(user.id);
      }
      pushToast({ message: 'Profile updated.', type: 'success' });
      onComplete?.();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save your details.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!isSaving) onDismiss?.();
      }}
      onClick={handleBackdropClick}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-xs sm:p-6"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Quick Profile Step
            </p>
            <h2 id={titleId} className="mt-1 text-lg font-black text-slate-950 sm:text-xl">
              {onlyGenderMissing
                ? 'Please let us know your gender'
                : 'Complete a quick detail before applying'}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => !isSaving && onDismiss?.()}
            aria-label="Close popup"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-indigo-600"
          >
            ✕
          </button>
        </div>

        <p className="text-sm leading-relaxed text-slate-600">
          {onlyGenderMissing
            ? 'Please let us know your gender to suggest suitable jobs for your profile.'
            : 'Please share these quick details to suggest suitable jobs for your profile.'}
        </p>

        {missing.needsGender ? (
          <GenderRadioGroup
            value={values.gender}
            onChange={(event) => {
              setValues((prev) => ({ ...prev, gender: event.target.value }));
              if (error) setError('');
            }}
            required
            idPrefix="quick-missing-gender"
            helperText="Visible to you and authorized admins. Not shared in candidate exports."
          />
        ) : null}

        {missing.needsCurrentCity ? (
          <label className="block text-sm font-semibold text-slate-700">
            Current city *
            <input
              type="text"
              name="current_city"
              required
              maxLength={64}
              value={values.current_city}
              onChange={(event) => {
                setValues((prev) => ({ ...prev, current_city: event.target.value }));
                if (error) setError('');
              }}
              placeholder="e.g. Visakhapatnam"
              className={INPUT_CLASS}
            />
          </label>
        ) : null}

        {missing.needsEducationStatus ? (
          <label className="block text-sm font-semibold text-slate-700">
            Education status *
            <select
              name="education_status"
              required
              value={values.education_status}
              onChange={(event) => {
                setValues((prev) => ({ ...prev, education_status: event.target.value }));
                if (error) setError('');
              }}
              className={INPUT_CLASS}
            >
              <option value="">Select status</option>
              {EDUCATION_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status === 'studying' ? 'Currently studying' : 'Completed'}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => onDismiss?.()}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            Not now
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60"
          >
            {isSaving ? 'Saving…' : 'Save & Continue'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
