import { useId } from 'react';
import { GENDER_FIELD_OPTIONS } from '../../lib/candidateEligibility';

/**
 * Accessible radio group for selecting candidate gender using canonical database values.
 */
export default function GenderRadioGroup({
  value = '',
  onChange,
  name = 'gender',
  required = false,
  error = '',
  helperText = '',
  className = '',
  idPrefix,
}) {
  const generatedId = useId();
  const baseId = idPrefix || generatedId;
  const helperId = helperText ? `${baseId}-helper` : undefined;
  const errorId = error ? `${baseId}-error` : undefined;
  const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

  return (
    <fieldset
      className={`min-w-0 ${className}`.trim()}
      aria-invalid={error ? 'true' : undefined}
      aria-describedby={describedBy}
    >
      <legend className="text-sm font-semibold text-slate-700">
        {required ? 'Gender *' : 'Gender (optional)'}
      </legend>

      <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {GENDER_FIELD_OPTIONS.map((option) => {
          const checked = value === option.value;
          const inputId = `${baseId}-${option.value}`;
          return (
            <label
              key={option.value}
              htmlFor={inputId}
              className={`inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-sm font-semibold transition focus-within:ring-4 ${
                checked
                  ? 'border-indigo-500 bg-indigo-50/70 text-indigo-950 ring-2 ring-indigo-200 focus-within:ring-indigo-200'
                  : error
                    ? 'border-rose-300 bg-rose-50/40 text-slate-800 hover:border-rose-400 focus-within:ring-rose-100'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 focus-within:border-indigo-500 focus-within:ring-indigo-100'
              }`}
            >
              <input
                id={inputId}
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                onChange={onChange}
                required={required}
                className="h-4 w-4 shrink-0 accent-indigo-600"
              />
              <span className="leading-snug">{option.label}</span>
            </label>
          );
        })}
      </div>

      {error ? (
        <p id={errorId} role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : null}
      {helperText ? (
        <p id={helperId} className="mt-1.5 text-xs text-slate-500">
          {helperText}
        </p>
      ) : null}
    </fieldset>
  );
}
