import { EDUCATION_STATUSES, listValues } from '../../lib/candidateEligibility';
import GenderRadioGroup from './GenderRadioGroup';

const INPUT_CLASS = 'mt-1.5 min-h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100';

export default function CandidateDetailsFields({
  form,
  onChange,
  section = 'all',
  roles = [],
  requireMatchingDetails = false,
  errors = {},
}) {
  const changeField = (name, value) => onChange({ target: { name, value } });
  const show = (name) => section === 'all' || section === name;

  return (
    <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
      {show('personal') && <>
        <label className="block text-sm font-semibold text-slate-700">
          Current city{requireMatchingDetails ? ' *' : ''}
          <input
            className={`${INPUT_CLASS} ${errors.current_city ? 'border-rose-300 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-100' : ''}`}
            name="current_city"
            maxLength={64}
            required={requireMatchingDetails}
            aria-invalid={errors.current_city ? 'true' : undefined}
            value={form.current_city || ''}
            onChange={onChange}
            placeholder="Where you currently live"
          />
          {errors.current_city ? (
            <span role="alert" className="mt-1.5 block text-xs font-medium text-rose-600">
              {errors.current_city}
            </span>
          ) : null}
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Current area / locality
          <input
            className={INPUT_CLASS}
            name="current_area"
            maxLength={64}
            value={form.current_area || ''}
            onChange={onChange}
            placeholder="e.g. Gajuwaka"
          />
        </label>
        <GenderRadioGroup
          className="sm:col-span-2"
          value={form.gender || ''}
          onChange={onChange}
          required={requireMatchingDetails}
          error={errors.gender || ''}
          helperText="Visible to you and authorized admins. Not shared in candidate exports."
        />
      </>}
      {show('education') && (
        <label className="block text-sm font-semibold text-slate-700">
          Education status{requireMatchingDetails ? ' *' : ''}
          <select aria-label={requireMatchingDetails ? 'Education status *' : 'Education status'} className={INPUT_CLASS} name="education_status" required={requireMatchingDetails}
            value={form.education_status || ''} onChange={onChange}>
            <option value="">Select status</option>
            {EDUCATION_STATUSES.map(value => (
              <option key={value} value={value}>{value === 'studying' ? 'Currently studying' : 'Completed'}</option>
            ))}
          </select>
        </label>
      )}
      {show('career') && <>
        <label className="block text-sm font-semibold text-slate-700">
          Willing to relocate?
          <select aria-label="Willing to relocate?" className={INPUT_CLASS}
            value={form.willing_to_relocate == null ? '' : String(form.willing_to_relocate)}
            onChange={event => changeField('willing_to_relocate', event.target.value === '' ? null : event.target.value === 'true')}>
            <option value="">Not specified</option>
            <option value="true">Yes</option>
            <option value="false">No</option>
          </select>
        </label>
        <div className="sm:col-span-2">
          <label className="block text-sm font-semibold text-slate-700">
            Interested job roles (one per line, up to 16)
            <textarea aria-label="Interested job roles" className={INPUT_CLASS}
              value={Array.isArray(form.interested_roles) ? form.interested_roles.join('\n') : form.interested_roles || ''}
              onChange={event => changeField('interested_roles', event.target.value)}
              placeholder={'Software Developer\nQA Tester'} />
          </label>
          <small className="block text-slate-500">Specific roles, separate from your sectors. Your primary target role is also used for matching.</small>
          <div className="mt-2 flex flex-wrap gap-2">
            {roles.slice(0, 12).map(role => {
              const label = role.role || role.label;
              const selected = listValues(form.interested_roles).includes(label);
              return (
                <button key={label} type="button" aria-pressed={selected}
                  className={`min-h-11 max-w-full rounded-full border px-3 py-2 text-sm [overflow-wrap:anywhere] ${selected ? 'border-indigo-500 bg-indigo-50' : ''}`}
                  onClick={() => changeField('interested_roles', selected
                    ? listValues(form.interested_roles).filter(value => value !== label)
                    : [...listValues(form.interested_roles), label].slice(0, 16))}>
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </>}
    </div>
  );
}
