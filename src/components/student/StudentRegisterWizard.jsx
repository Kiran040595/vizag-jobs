import CandidateDetailsFields from './CandidateDetailsFields';
import { GENDER_OPTIONS } from '../../lib/candidateEligibility';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  STUDENT_AVAILABILITY_OPTIONS,
  STUDENT_JOB_CATEGORY_OPTIONS,
  STUDENT_PREFERRED_LOCATION_OPTIONS,
  STUDENT_ROLE_EXPERIENCE_OPTIONS,
  resolveTargetJobCategoryToken,
} from '../../lib/studentCareerPreferences';
import {
  getBranchesForDegree,
  getSyncedBranchForDegree,
  STUDENT_DEGREE_OPTIONS,
  STUDENT_GRADUATION_YEAR_OPTIONS,
  STUDENT_SKILL_OPTIONS,
  formatSkillLabel,
  resolveSkillToken,
} from '../../lib/studentProfileOptions';
import { isValidStudentPhone, normalizeStudentPhone } from '../../lib/studentPhoneAuth';
import { fetchStudentRoleSuggestions } from '../../services/jobRoles';
import { roleKey } from '../../lib/studentRoles';
import StudentRegistrationConsent from './StudentRegistrationConsent';
import {
  POPULAR_CERTIFICATIONS,
  POPULAR_VIZAG_ROLES,
  filterSuggestions,
  loadSavedCustomCertifications,
  loadSavedCustomRoles,
  loadSavedCustomSectors,
  loadSavedCustomSkills,
  saveCustomCertification,
  saveCustomRole,
  saveCustomSector,
  saveCustomSkill,
} from '../../lib/studentRegistrationSuggestions';

const TOP_VIZAG_COLLEGES = [
  'Andhra University',
  'GITAM University',
  'Gayatri Vidya Parishad (GVP)',
  'ANITS',
  'Raghu Engineering College',
  'MVGR College of Engineering',
  'Vignan Institute of Information Technology',
  'Dr. L. Bullayya College',
];

const POPULAR_SKILL_SUGGESTIONS = [
  'java',
  'python',
  'javascript',
  'react',
  'sql',
  'html css',
  'ms excel',
  'communication',
  'sales',
  'customer support',
  'tally',
  'digital marketing',
];

export default function StudentRegisterWizard({
  form,
  password,
  onFormChange,
  onFresherChange,
  onPasswordChange,
  onToggleSkill,
  onAddSkill,
  onToggleTargetCategory,
  onAddTargetCategory,
  onTogglePreferredLocation,
  consents,
  onConsentsChange,
  onSubmit,
  isSubmitting,
  submitError,
  loginPath,
  resumeFile = null,
  resumeError = '',
  onResumeChange,
  onRemoveResume,
}) {
  const [currentStep, setCurrentStep] = useState(1);
  const [step1Errors, setStep1Errors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [customCategoryDraft, setCustomCategoryDraft] = useState('');
  const [customSkillDraft, setCustomSkillDraft] = useState('');
  const [liveRoles, setLiveRoles] = useState([]);

  // Persistence and autocomplete states
  const [savedCustomSectors, setSavedCustomSectors] = useState([]);
  const [sectorLimitWarning, setSectorLimitWarning] = useState('');

  const [savedCustomSkills, setSavedCustomSkills] = useState([]);
  const [showSkillSuggestions, setShowSkillSuggestions] = useState(false);

  const [savedCustomRoles, setSavedCustomRoles] = useState([]);
  const [showRoleSuggestions, setShowRoleSuggestions] = useState(false);

  const [savedCustomCerts, setSavedCustomCerts] = useState([]);
  const [showCertSuggestions, setShowCertSuggestions] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      fetchStudentRoleSuggestions(form.primary_target_role).then((roles) => {
        if (!cancelled) setLiveRoles(roles);
      });
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [form.primary_target_role]);

  useEffect(() => {
    setSavedCustomSectors(loadSavedCustomSectors());
    setSavedCustomSkills(loadSavedCustomSkills());
    setSavedCustomRoles(loadSavedCustomRoles());
    setSavedCustomCerts(loadSavedCustomCertifications());
  }, []);

  const validateStep1 = () => {
    const errors = {};
    if (!String(form.current_city || '').trim()) {
      errors.current_city = 'Please enter your current city.';
    }
    if (!GENDER_OPTIONS.includes(String(form.gender || '').trim())) {
      errors.gender = 'Please select your gender.';
    }
    if (!String(form.full_name || '').trim()) {
      errors.full_name = 'Please enter your full name.';
    }

    const cleanPhone = normalizeStudentPhone(form.phone);
    if (!cleanPhone || !isValidStudentPhone(cleanPhone)) {
      errors.phone = 'Please enter a valid 10-digit Indian mobile number.';
    }

    const email = String(form.contact_email || '').trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.contact_email = 'Please enter a valid email address.';
    }

    if (!password || password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }
    if (typeof form.is_fresher !== 'boolean') {
      errors.experience = 'Choose Fresher or Experienced so recruiters can find the right candidates.';
    }

    setStep1Errors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleStep1Continue = (e) => {
    e.preventDefault();
    if (validateStep1()) {
      setCurrentStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };


  const handleCollegePillClick = (collegeName) => {
    onFormChange({ target: { name: 'college', value: collegeName } });
  };

  const availableBranches = useMemo(() => getBranchesForDegree(form.degree), [form.degree]);

  const handleDegreeChange = (e) => {
    const nextDegree = e.target.value;
    onFormChange(e);
    const syncedBranch = getSyncedBranchForDegree(nextDegree, form.branch);
    if (syncedBranch !== form.branch) {
      onFormChange({ target: { name: 'branch', value: syncedBranch } });
    }
  };

  // --- SECTOR MANAGEMENT (MAX 3) ---
  const allSectorOptions = useMemo(() => {
    const list = [...STUDENT_JOB_CATEGORY_OPTIONS];
    for (const item of savedCustomSectors) {
      if (!list.some((o) => o.value === item.value)) {
        list.push(item);
      }
    }
    return list;
  }, [savedCustomSectors]);

  const handleToggleSector = (catValue) => {
    const isSelected = form.target_job_categories.includes(catValue);
    if (isSelected) {
      setSectorLimitWarning('');
      onToggleTargetCategory(catValue);
    } else {
      if (form.target_job_categories.length >= 3) {
        setSectorLimitWarning('You can select a maximum of 3 target sectors.');
        return;
      }
      setSectorLimitWarning('');
      onToggleTargetCategory(catValue);
    }
  };

  const handleAddCustomCategory = () => {
    const raw = customCategoryDraft.trim();
    if (!raw) return;
    const token = resolveTargetJobCategoryToken(raw, allSectorOptions);
    if (!token) return;

    // Save so future students see this chip
    const updated = saveCustomSector(raw);
    setSavedCustomSectors(updated);

    if (form.target_job_categories.includes(token)) {
      setCustomCategoryDraft('');
      return;
    }

    if (form.target_job_categories.length >= 3) {
      setSectorLimitWarning(`Added "${raw}" to sectors list! (Maximum 3 can be selected)`);
    } else {
      if (onAddTargetCategory) {
        onAddTargetCategory(token);
      } else {
        onToggleTargetCategory(token);
      }
      setSectorLimitWarning('');
    }
    setCustomCategoryDraft('');
  };

  // --- SKILLS MANAGEMENT & DYNAMIC AUTOCOMPLETE ---
  const allSkillPills = useMemo(() => {
    const list = [...POPULAR_SKILL_SUGGESTIONS];
    for (const s of savedCustomSkills) {
      if (!list.includes(s)) {
        list.push(s);
      }
    }
    return list;
  }, [savedCustomSkills]);

  const skillSuggestions = useMemo(() => {
    if (!customSkillDraft.trim()) return [];
    const candidates = [
      ...STUDENT_SKILL_OPTIONS.map((o) => o.label),
      ...savedCustomSkills.map((s) => formatSkillLabel(s)),
    ];
    return filterSuggestions(customSkillDraft, candidates, 6);
  }, [customSkillDraft, savedCustomSkills]);

  const handleSelectSkill = (skillText) => {
    const token = resolveSkillToken(skillText);
    if (token) {
      const updated = saveCustomSkill(skillText);
      setSavedCustomSkills(updated);
      if (onAddSkill) {
        onAddSkill(token);
      } else {
        onToggleSkill(token);
      }
      setCustomSkillDraft('');
      setShowSkillSuggestions(false);
    }
  };

  const handleAddCustomSkill = () => {
    handleSelectSkill(customSkillDraft);
  };

  // --- PRIMARY TARGET ROLE AUTOCOMPLETE ---
  const roleSuggestions = useMemo(() => {
    const val = form.primary_target_role;
    if (!val || val.length < 1) return [];
    const candidates = [
      ...liveRoles.map((r) => r.role),
      ...POPULAR_VIZAG_ROLES,
      ...savedCustomRoles,
    ];
    const uniqueRoles = new Map();
    for (const label of candidates) {
      if (!uniqueRoles.has(roleKey(label))) uniqueRoles.set(roleKey(label), label);
    }
    return filterSuggestions(val, [...uniqueRoles.values()], 6);
  }, [form.primary_target_role, liveRoles, savedCustomRoles]);

  const handleSelectRole = (roleText) => {
    onFormChange({ target: { name: 'primary_target_role', value: roleText } });
    const updated = saveCustomRole(roleText);
    setSavedCustomRoles(updated);
    setShowRoleSuggestions(false);
  };

  const isDeliveryRole = useMemo(() => {
    const role = (form.primary_target_role || '').toLowerCase();
    const categories = form.target_job_categories || [];
    return categories.includes('delivery_logistics') || /delivery|rider|courier/i.test(role);
  }, [form.primary_target_role, form.target_job_categories]);

  const isTelecallerRole = useMemo(() => {
    const role = (form.primary_target_role || '').toLowerCase();
    const categories = form.target_job_categories || [];
    return categories.includes('telecaller_bpo') || /telecaller|calling|bpo|voice/i.test(role);
  }, [form.primary_target_role, form.target_job_categories]);

  const isSalesRole = useMemo(() => {
    const role = (form.primary_target_role || '').toLowerCase();
    const categories = form.target_job_categories || [];
    return categories.includes('sales_marketing') || /sales|bde|business development/i.test(role);
  }, [form.primary_target_role, form.target_job_categories]);

  // --- CERTIFICATIONS CHIPS & AUTOCOMPLETE ---
  const popularCertChips = useMemo(() => {
    const list = [...POPULAR_CERTIFICATIONS];
    for (const c of savedCustomCerts) {
      if (!list.includes(c)) {
        list.push(c);
      }
    }
    return list.slice(0, 10);
  }, [savedCustomCerts]);

  const certSuggestions = useMemo(() => {
    const val = form.certifications === 'None' ? '' : form.certifications;
    if (!val || val.length < 1) return [];
    const candidates = [...POPULAR_CERTIFICATIONS, ...savedCustomCerts];
    return filterSuggestions(val, candidates, 6);
  }, [form.certifications, savedCustomCerts]);

  const handleToggleCertChip = (certName) => {
    const current = (form.certifications === 'None' ? '' : form.certifications || '').trim();
    const parts = current ? current.split(',').map((p) => p.trim()).filter(Boolean) : [];
    const exists = parts.some((p) => p.toLowerCase() === certName.toLowerCase());
    let next;
    if (exists) {
      next = parts.filter((p) => p.toLowerCase() !== certName.toLowerCase()).join(', ');
    } else {
      next = parts.length > 0 ? `${current}, ${certName}` : certName;
    }
    onFormChange({ target: { name: 'certifications', value: next } });
    const updated = saveCustomCertification(certName);
    setSavedCustomCerts(updated);
  };

  const handleSelectCertSuggestion = (certName) => {
    handleToggleCertChip(certName);
    setShowCertSuggestions(false);
  };

  // --- GRADUATION YEARS (2010–2030) ---
  const popularGraduationYears = useMemo(() => {
    return ['2027', '2026', '2025', '2024', '2023', '2022'];
  }, []);

  const handleFinalSubmit = (e) => {
    if (currentStep === 2) {
      e.preventDefault();
      setCurrentStep(3);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (form.primary_target_role) {
      saveCustomRole(form.primary_target_role);
    }
    if (form.certifications && form.certifications !== 'None') {
      saveCustomCertification(form.certifications);
    }
    onSubmit(e);
  };

  return (
    <div className="[&_fieldset]:min-w-0 [&_button]:max-w-full [&_input]:min-w-0 [&_input]:text-base [&_select]:max-w-full [&_select]:min-h-12 [&_select]:text-base [&_textarea]:text-base [&_button]:min-h-11">
      <div className="mb-6 grid grid-cols-3 gap-2" aria-label="Registration progress">
        {['Account', 'Education', 'Career'].map((label, index) => (
          <button
            key={label}
            type="button"
            disabled={index + 1 > currentStep}
            onClick={() => setCurrentStep(index + 1)}
            aria-current={currentStep === index + 1 ? 'step' : undefined}
            className={`min-w-0 rounded-xl border px-2 py-3 text-sm ${
              currentStep === index + 1 ? 'border-indigo-500 bg-indigo-50 font-bold' : ''
            }`}
          >
            {index + 1}. {label}
          </button>
        ))}
      </div>
      <p className="mb-4 text-sm text-slate-500">Step {currentStep} of 3</p>
      {/* STEP 1: ACCOUNT CREDENTIALS */}
      {currentStep === 1 ? (
        <form onSubmit={handleStep1Continue} className="space-y-5">
          <CandidateDetailsFields
            form={form}
            onChange={(e) => {
              onFormChange(e);
              const fieldName = e?.target?.name;
              if (fieldName && step1Errors[fieldName]) {
                setStep1Errors((prev) => ({ ...prev, [fieldName]: '' }));
              }
            }}
            section="personal"
            requireMatchingDetails
            errors={step1Errors}
          />
          <div>
            <label className="block text-sm font-semibold text-slate-700">
              Full Name *
            </label>
            <input
              type="text"
              aria-label="Full Name *" name="full_name"
              value={form.full_name}
              onChange={(e) => {
                onFormChange(e);
                if (step1Errors.full_name) setStep1Errors((prev) => ({ ...prev, full_name: '' }));
              }}
              placeholder="e.g. Ramesh Kumar"
              autoComplete="name"
              className={`mt-2 h-12 w-full rounded-2xl border px-4 text-sm text-slate-900 outline-none transition focus:ring-4 ${
                step1Errors.full_name
                  ? 'border-rose-300 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-100'
                  : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-100'
              }`}
            />
            {step1Errors.full_name ? (
              <p className="mt-1.5 text-xs text-rose-600">{step1Errors.full_name}</p>
            ) : null}
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700">
              Mobile Number *
            </label>
            <div className="relative mt-2">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                <span className="text-sm font-semibold text-slate-500">+91</span>
              </div>
              <input
                type="tel"
                aria-label="Mobile Number *" name="phone"
                value={form.phone}
                onChange={(e) => {
                  onFormChange(e);
                  if (step1Errors.phone) setStep1Errors((prev) => ({ ...prev, phone: '' }));
                }}
                inputMode="numeric"
                maxLength={10}
                placeholder="9876543210"
                autoComplete="tel"
                className={`h-12 w-full rounded-2xl border pl-14 pr-4 text-sm text-slate-900 outline-none transition focus:ring-4 ${
                  step1Errors.phone
                    ? 'border-rose-300 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-100'
                    : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-100'
                }`}
              />
            </div>
            {step1Errors.phone ? (
              <p className="mt-1.5 text-xs text-rose-600">{step1Errors.phone}</p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500">
                Employers in Vizag will contact you directly on this number.
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700">
              Email Address *
            </label>
            <input
              type="email"
              aria-label="Email Address *" name="contact_email"
              value={form.contact_email}
              onChange={(e) => {
                onFormChange(e);
                if (step1Errors.contact_email) {
                  setStep1Errors((prev) => ({ ...prev, contact_email: '' }));
                }
              }}
              placeholder="you@gmail.com"
              autoComplete="email"
              className={`mt-2 h-12 w-full rounded-2xl border px-4 text-sm text-slate-900 outline-none transition focus:ring-4 ${
                step1Errors.contact_email
                  ? 'border-rose-300 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-100'
                  : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-100'
              }`}
            />
            {step1Errors.contact_email ? (
              <p className="mt-1.5 text-xs text-rose-600">{step1Errors.contact_email}</p>
            ) : null}
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700">
              Password *
            </label>
            <div className="relative mt-2">
              <input
                aria-label="Password *" type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  onPasswordChange(e.target.value);
                  if (step1Errors.password) setStep1Errors((prev) => ({ ...prev, password: '' }));
                }}
                placeholder="Choose a secure password (min 6 characters)"
                autoComplete="new-password"
                className={`h-12 w-full rounded-2xl border px-4 pr-12 text-sm text-slate-900 outline-none transition focus:ring-4 ${
                  step1Errors.password
                    ? 'border-rose-300 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-100'
                    : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-100'
                }`}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 flex items-center pr-4 text-xs font-semibold text-slate-400 hover:text-slate-600"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            {step1Errors.password ? (
              <p className="mt-1.5 text-xs text-rose-600">{step1Errors.password}</p>
            ) : null}
          </div>

          <div>
            <span className="block text-sm font-semibold text-slate-700">
              Experience Level *
            </span>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onFresherChange('yes')}
                aria-pressed={form.is_fresher === true}
                className={`flex flex-col items-center justify-center rounded-2xl border p-3.5 text-center transition ${
                  form.is_fresher === true
                    ? 'border-indigo-500 bg-indigo-50/60 ring-2 ring-indigo-200'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <span className="text-xl">🎓</span>
                <span className="mt-1 text-sm font-bold text-slate-900">Fresher</span>
                <span className="text-xs text-slate-500">No work experience yet</span>
              </button>
              <button
                type="button"
                onClick={() => onFresherChange('no')}
                aria-pressed={form.is_fresher === false}
                className={`flex flex-col items-center justify-center rounded-2xl border p-3.5 text-center transition ${
                  form.is_fresher === false
                    ? 'border-indigo-500 bg-indigo-50/60 ring-2 ring-indigo-200'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <span className="text-xl">💼</span>
                <span className="mt-1 text-sm font-bold text-slate-900">Experienced</span>
                <span className="text-xs text-slate-500">Have work experience</span>
              </button>
            </div>
            {step1Errors.experience && <p role="alert" className="mt-2 text-sm text-rose-700">{step1Errors.experience}</p>}
          </div>

          <button
            type="submit"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100"
          >
            <span>Continue to Step 2: Education</span>
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </button>
        </form>
      ) : (
        /* STEP 2: EDUCATION & CAREER PROFILE */
        <form onSubmit={handleFinalSubmit} className="space-y-6">
          {/* Top Back Button */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <button
              type="button"
              onClick={() => setCurrentStep(currentStep === 3 ? 2 : 1)}
              className="inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-700"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
              </svg>
              {currentStep === 3 ? "Back to Education" : "Back to Account Info"}
            </button>
            <span className="text-xs font-semibold text-slate-500">
              Account email: <strong className="text-slate-800">{form.contact_email}</strong>
            </span>
          </div>

          <fieldset disabled={currentStep !== 2} className={currentStep === 2 ? "space-y-6" : "hidden"}>
          <CandidateDetailsFields form={form} onChange={onFormChange} section="education" requireMatchingDetails />
          {/* College with Quick Vizag Badges */}
          <div>
            <label className="block text-sm font-semibold text-slate-700">
              School / College / Institution *
            </label>
            <p className="mt-0.5 text-xs text-slate-500">
              Click a Vizag college badge to auto-fill, or type your college name below:
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {TOP_VIZAG_COLLEGES.map((college) => {
                const isSelected = form.college === college;
                return (
                  <button
                    key={college}
                    type="button"
                    onClick={() => handleCollegePillClick(college)}
                    className={`min-h-11 rounded-full border px-3 py-2 text-sm font-medium transition ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-500 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-200 hover:bg-white'
                    }`}
                  >
                    {college}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              aria-label="College / Institute *" name="college"
              value={form.college}
              onChange={onFormChange}
              required
              placeholder="Or type your college / institute name"
              className="mt-2.5 h-12 w-full rounded-2xl border border-slate-200 px-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            />
          </div>

          {/* Degree & Branch (Includes ITI) */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Degree / Qualification *
              </label>
              <select
                aria-label="Degree / Qualification *" name="degree"
                value={form.degree}
                onChange={handleDegreeChange}
                required
                className="mt-2 h-12 w-full rounded-2xl border border-slate-200 px-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              >
                <option value="">Select Degree / Course</option>
                {STUDENT_DEGREE_OPTIONS.map((deg) => (
                  <option key={deg} value={deg}>
                    {deg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Branch / Stream / Trade *
              </label>
              <select
                aria-label="Branch / Stream / Trade *" name="branch"
                disabled={!form.degree || form.degree === '10th Pass'}
                value={form.branch}
                onChange={onFormChange}
                required
                className="mt-2 h-12 w-full rounded-2xl border border-slate-200 px-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              >
                <option value="">
                  {!form.degree ? 'Select Degree / Course first' : 'Select Branch / Trade'}
                </option>
                {availableBranches.map((br) => (
                  <option key={br} value={br}>
                    {br}
                  </option>
                ))}
              </select>
              {form.degree === '10th Pass' && (
                <p className="mt-1 text-xs text-slate-500">Not Applicable for 10th Pass.</p>
              )}
              {form.degree === 'ITI' && (
                <p className="mt-1 text-xs text-indigo-600 font-medium">Auto-selected ITI Trade / Technical.</p>
              )}
              {form.degree && form.degree !== '10th Pass' && form.degree !== 'ITI' && (
                <p className="mt-1 text-xs text-slate-500">Showing relevant branches for {form.degree}.</p>
              )}
            </div>
          </div>

          {/* Graduation Year (2010 to 2030) */}
          <div>
            <div className="flex flex-wrap gap-2 items-center justify-between">
              <label className="block text-sm font-semibold text-slate-700">
                Completion / Expected Completion Year *
              </label>
              <span className="text-xs font-medium text-slate-400">
                Class of 2010 to 2030
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {popularGraduationYears.map((yr) => {
                const isSelected = String(form.graduation_year) === yr;
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() =>
                      onFormChange({ target: { name: 'graduation_year', value: yr } })
                    }
                    className={`rounded-2xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {yr}
                  </button>
                );
              })}

              {/* Full range dropdown for 2010–2030 */}
              <select
                aria-label="Completion / Expected Completion Year *" name="graduation_year"
                value={form.graduation_year}
                onChange={onFormChange}
                required
                className="h-9 rounded-2xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none transition focus:border-indigo-500"
              >
                <option value="">Or select all years (2010 – 2030)</option>
                {STUDENT_GRADUATION_YEAR_OPTIONS.map((yr) => (
                  <option key={yr} value={yr}>
                    Class of {yr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          </fieldset>
          <fieldset disabled={currentStep !== 3} className={currentStep === 3 ? "space-y-6" : "hidden"}>
          {/* Target Job Categories (Max 3, saved for future students) */}
          <div>
            <div className="flex flex-wrap gap-2 items-center justify-between">
              <label className="block text-sm font-semibold text-slate-700">
                Which sectors are you targeting? *
              </label>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold transition ${
                  form.target_job_categories.length >= 3
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-indigo-50 text-indigo-700'
                }`}
              >
                {form.target_job_categories.length} / 3 selected
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Select up to 3 sectors to receive matching job alerts in Vizag:
            </p>

            {sectorLimitWarning ? (
              <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
                ⚠️ {sectorLimitWarning}
              </div>
            ) : null}

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {allSectorOptions.map((cat) => {
                const isSelected = form.target_job_categories.includes(cat.value);
                return (
                  <button
                    key={cat.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleToggleSector(cat.value)}
                    className={`min-h-11 rounded-full border px-3 py-2 text-sm font-semibold transition ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                aria-label="Add a custom sector"
                value={customCategoryDraft}
                onChange={(e) => setCustomCategoryDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomCategory();
                  }
                }}
                placeholder="Or type custom sector (e.g. Hotel Management, Marine Engineering)"
                className="h-12 min-w-0 flex-1 rounded-2xl border border-slate-200 px-3.5 text-xs text-slate-900 outline-none transition focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={handleAddCustomCategory}
                className="shrink-0 rounded-2xl border border-indigo-200 bg-indigo-50 px-3.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
              >
                + Add Sector
              </button>
            </div>
          </div>

          <CandidateDetailsFields form={form} onChange={onFormChange} section="career" roles={liveRoles} />
          {/* Primary Target Role with Live Suggestions */}
          <div className="relative">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <label className="block text-sm font-semibold text-slate-700">
                Primary Target Role *
              </label>
              <span className="text-xs text-slate-500 font-medium">
                Tap a popular role or type your own:
              </span>
            </div>
            {/* Quick 1-click popular role pills */}
            <div className="mt-1.5 mb-2.5 flex flex-wrap gap-1.5">
              {[
                { role: 'Delivery Boy / Delivery Executive', label: '🛵 Delivery Boy / Executive', category: 'delivery_logistics' },
                { role: 'Telecaller / BPO Executive', label: '📞 Telecaller / BPO', category: 'telecaller_bpo' },
                { role: 'Teacher', label: '👨‍🏫 Teacher', category: 'teaching_training' },
                { role: 'Java Developer', label: '💻 Java Developer', category: 'software_backend' },
                { role: 'Accountant', label: '🏢 Accountant', category: 'accounting_finance' },
              ].map((item) => {
                const isSelected = form.primary_target_role.toLowerCase() === item.role.toLowerCase();
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => {
                      handleSelectRole(item.role);
                      if (!form.target_job_categories.includes(item.category) && form.target_job_categories.length < 3) {
                        if (onAddTargetCategory) {
                          onAddTargetCategory(item.category);
                        } else {
                          onToggleTargetCategory(item.category);
                        }
                      }
                    }}
                    className={`min-h-9 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs font-bold'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              aria-label="Primary Target Role *" name="primary_target_role"
              maxLength={120}
              value={form.primary_target_role}
              onChange={(e) => {
                onFormChange(e);
                setShowRoleSuggestions(true);
              }}
              onFocus={() => setShowRoleSuggestions(true)}
              onBlur={() => {
                // Short timeout to allow clicking a suggestion
                setTimeout(() => setShowRoleSuggestions(false), 200);
              }}
              required
              placeholder="e.g. Delivery Boy / Executive, Telecaller, Java Developer, Accountant"
              autoComplete="off"
              className="mt-1 h-12 w-full rounded-2xl border border-slate-200 px-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            />
            {/* Delivery Partner Assets Card */}
            {isDeliveryRole && (
              <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-xl">🛵</span>
                  <div>
                    <p className="text-xs font-bold text-amber-950 uppercase tracking-wider">
                      Delivery Partner Assets (Key for Hiring in Vizag):
                    </p>
                    <p className="text-xs text-amber-800">
                      Companies in Vizag require candidates with bike and license. Tap to confirm your assets:
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onToggleSkill('two wheeler riding')}
                    className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
                      form.skills.includes('two wheeler riding')
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    <span>🛵</span>
                    <span>Own Two-Wheeler / Bike</span>
                    {form.skills.includes('two wheeler riding') ? ' ✓' : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleSkill('driving license');
                      handleToggleCertChip('Two-Wheeler Driving License (DL)');
                    }}
                    className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
                      form.skills.includes('driving license') || (form.certifications || '').includes('Driving License')
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    <span>🪪</span>
                    <span>Valid Driving License (DL)</span>
                    {form.skills.includes('driving license') || (form.certifications || '').includes('Driving License') ? ' ✓' : ''}
                  </button>
                </div>
              </div>
            )}
            {/* Telecaller Languages & Calling Card */}
            {isTelecallerRole && (
              <div className="mt-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-3.5 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-xl">📞</span>
                  <div>
                    <p className="text-xs font-bold text-blue-950 uppercase tracking-wider">
                      Calling Languages & Experience:
                    </p>
                    <p className="text-xs text-blue-800">
                      Select languages you are comfortable speaking with customers in Vizag:
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onToggleSkill('telugu fluency')}
                    className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
                      form.skills.includes('telugu fluency')
                        ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    <span>🗣️</span>
                    <span>Telugu Fluency</span>
                    {form.skills.includes('telugu fluency') ? ' ✓' : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSkill('english communication')}
                    className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
                      form.skills.includes('english communication')
                        ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    <span>🗣️</span>
                    <span>English Communication</span>
                    {form.skills.includes('english communication') ? ' ✓' : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSkill('hindi speaking')}
                    className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
                      form.skills.includes('hindi speaking')
                        ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    <span>🗣️</span>
                    <span>Hindi Speaking</span>
                    {form.skills.includes('hindi speaking') ? ' ✓' : ''}
                  </button>
                </div>
              </div>
            )}
            {/* Sales & Business Development Assets Card */}
            {isSalesRole && (
              <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-xl">💼</span>
                  <div>
                    <p className="text-xs font-bold text-emerald-950 uppercase tracking-wider">
                      Sales & Field Marketing Assets (Key for Hiring in Vizag):
                    </p>
                    <p className="text-xs text-emerald-800">
                      Companies in Vizag look for these key skills and assets for sales roles. Tap to add:
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onToggleSkill('sales')}
                    className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
                      form.skills.includes('sales')
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    <span>🎯</span>
                    <span>Direct / Field Sales</span>
                    {form.skills.includes('sales') ? ' ✓' : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSkill('client acquisition')}
                    className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
                      form.skills.includes('client acquisition')
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    <span>🤝</span>
                    <span>Client Acquisition</span>
                    {form.skills.includes('client acquisition') ? ' ✓' : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSkill('negotiation')}
                    className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
                      form.skills.includes('negotiation')
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    <span>💬</span>
                    <span>Negotiation</span>
                    {form.skills.includes('negotiation') ? ' ✓' : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSkill('two wheeler riding')}
                    className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
                      form.skills.includes('two wheeler riding')
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    <span>🛵</span>
                    <span>Own Two-Wheeler / Bike</span>
                    {form.skills.includes('two wheeler riding') ? ' ✓' : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleSkill('driving license');
                      handleToggleCertChip('Two-Wheeler Driving License (DL)');
                    }}
                    className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
                      form.skills.includes('driving license') || (form.certifications || '').includes('Driving License')
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    <span>🪪</span>
                    <span>Driving License (DL)</span>
                    {form.skills.includes('driving license') || (form.certifications || '').includes('Driving License') ? ' ✓' : ''}
                  </button>
                </div>
              </div>
            )}
            {showRoleSuggestions && form.primary_target_role.trim().length > 0 && roleSuggestions.length > 0 ? (
              <div className="absolute z-20 mt-1 max-h-52 w-full overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                <div className="flex items-center justify-between px-2 py-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Suggested Roles in Vizag
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowRoleSuggestions(false)}
                    className="text-[11px] text-slate-400 hover:text-slate-600"
                  >
                    ✕ Close
                  </button>
                </div>
                {roleSuggestions.map((roleText) => (
                  <button
                    key={roleText}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSelectRole(roleText)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-800 transition hover:bg-indigo-50 hover:text-indigo-700"
                  >
                    <span className="min-w-0 [overflow-wrap:anywhere]">{roleText}</span>
                    <span className="shrink-0 text-[10px] text-slate-400">Select ↵</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Skills with Chips and Typing Suggestions */}
          <div className="relative">
            <label className="block text-sm font-semibold text-slate-700">
              Your Top Skills *
            </label>
            <p className="mt-0.5 text-xs text-slate-500">
              Pick skills employers look for or add your own:
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {allSkillPills.map((skillKey) => {
                const isSelected = form.skills.includes(skillKey);
                return (
                  <button
                    key={skillKey}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onToggleSkill(skillKey)}
                    className={`min-h-11 rounded-full border px-3 py-2 text-sm font-semibold transition ${
                      isSelected
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-200'
                    }`}
                  >
                    {formatSkillLabel(skillKey)}
                  </button>
                );
              })}
            </div>

            <div className="relative mt-2.5 flex gap-2">
              <input
                type="text"
                aria-label="Add a custom skill"
                value={customSkillDraft}
                onChange={(e) => {
                  setCustomSkillDraft(e.target.value);
                  setShowSkillSuggestions(true);
                }}
                onFocus={() => setShowSkillSuggestions(true)}
                onBlur={() => {
                  setTimeout(() => setShowSkillSuggestions(false), 200);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomSkill();
                  }
                }}
                placeholder="Type skill to see suggestions or add custom (e.g. Docker, AutoCAD, Photoshop)"
                className="h-12 min-w-0 flex-1 rounded-2xl border border-slate-200 px-3.5 text-xs text-slate-900 outline-none transition focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={handleAddCustomSkill}
                className="shrink-0 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              >
                + Add Skill
              </button>
            </div>

            {showSkillSuggestions && customSkillDraft.trim().length > 0 && skillSuggestions.length > 0 ? (
              <div className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                <div className="flex items-center justify-between px-2 py-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Matching Skills ({skillSuggestions.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowSkillSuggestions(false)}
                    className="text-[11px] text-slate-400 hover:text-slate-600"
                  >
                    ✕ Close
                  </button>
                </div>
                {skillSuggestions.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSelectSkill(sug)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-left text-xs font-medium text-slate-800 transition hover:bg-emerald-50 hover:text-emerald-700"
                  >
                    <span>{sug}</span>
                    <span className="text-[10px] text-slate-400">+ Add</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Preferred Locations */}
          <div>
            <label className="block text-sm font-semibold text-slate-700">
              Preferred Work Locations *
            </label>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {STUDENT_PREFERRED_LOCATION_OPTIONS.map((loc) => {
                const isSelected = form.preferred_locations.includes(loc);
                return (
                  <button
                    key={loc}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onTogglePreferredLocation(loc)}
                    className={`min-h-11 rounded-full border px-3 py-2 text-sm font-medium transition ${
                      isSelected
                        ? 'border-cyan-600 bg-cyan-600 text-white shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-cyan-200'
                    }`}
                  >
                    {loc}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Experience level if not fresher */}
          {form.is_fresher === false ? (
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Experience in this role *
              </label>
              <select
                aria-label="Experience in this role *" name="role_experience_level"
                value={form.role_experience_level}
                onChange={onFormChange}
                required
                className="mt-2 h-12 w-full rounded-2xl border border-slate-200 px-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              >
                <option value="">Select experience in this role</option>
                {STUDENT_ROLE_EXPERIENCE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {/* Joining Availability */}
          <div>
            <label className="block text-sm font-semibold text-slate-700">
              Joining Availability *
            </label>
            <select
              aria-label="Joining Availability *" name="availability"
              value={form.availability}
              onChange={onFormChange}
              required
              className="mt-2 h-12 w-full rounded-2xl border border-slate-200 px-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            >
              <option value="">Select when you can join</option>
              {STUDENT_AVAILABILITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Certifications or Courses with Chips & Suggestions */}
          <div className="relative">
            <div className="flex flex-wrap gap-2 items-center justify-between">
              <label className="block text-sm font-semibold text-slate-700">
                Certifications or Courses
              </label>
              <span className="text-xs text-slate-400">Optional</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Click a popular certification badge or type your own:
            </p>

            {/* Popular certification chips */}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {popularCertChips.map((certName) => {
                const current = form.certifications === 'None' ? '' : form.certifications || '';
                const isSelected = current.toLowerCase().includes(certName.toLowerCase());
                return (
                  <button
                    key={certName}
                    type="button"
                    onClick={() => handleToggleCertChip(certName)}
                    className={`min-h-11 rounded-full border px-3 py-2 text-sm font-medium transition ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-200 hover:bg-white'
                    }`}
                  >
                    {certName}
                  </button>
                );
              })}
            </div>

            <div className="relative mt-2">
              <input
                type="text"
                aria-label="Certifications or Courses" name="certifications"
                value={form.certifications === 'None' ? '' : form.certifications}
                onChange={(e) => {
                  onFormChange(e);
                  setShowCertSuggestions(true);
                }}
                onFocus={() => setShowCertSuggestions(true)}
                onBlur={() => {
                  setTimeout(() => setShowCertSuggestions(false), 200);
                }}
                placeholder="e.g. AWS Certified, Full Stack Java, Digital Marketing, Tally Prime"
                autoComplete="off"
                className="h-12 w-full rounded-2xl border border-slate-200 px-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />

              {showCertSuggestions && form.certifications && form.certifications !== 'None' && certSuggestions.length > 0 ? (
                <div className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                  <div className="flex items-center justify-between px-2 py-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Suggested Certifications ({certSuggestions.length})
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowCertSuggestions(false)}
                      className="text-[11px] text-slate-400 hover:text-slate-600"
                    >
                      ✕ Close
                    </button>
                  </div>
                  {certSuggestions.map((cert) => (
                    <button
                      key={cert}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSelectCertSuggestion(cert)}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-left text-xs font-medium text-slate-800 transition hover:bg-indigo-50 hover:text-indigo-700"
                    >
                      <span>{cert}</span>
                      <span className="text-[10px] text-slate-400">+ Add</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {/* Expected Monthly Salary (Optional) */}
          <div>
            <div className="flex flex-wrap gap-2 items-center justify-between">
              <label className="block text-sm font-semibold text-slate-700">
                Expected Monthly Salary (₹)
              </label>
              <span className="text-xs text-slate-400">Optional</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Helps recruiters in Vizag match jobs within your salary expectations:
            </p>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500">Minimum (₹ / mo)</label>
                <input
                  type="number"
                  aria-label="Expected minimum monthly salary"
                  name="expected_salary_min"
                  min={0}
                  max={1000000}
                  step={1000}
                  value={form.expected_salary_min || ''}
                  onChange={onFormChange}
                  placeholder="e.g. 15000"
                  className="mt-1 h-12 w-full rounded-2xl border border-slate-200 px-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500">Maximum (₹ / mo)</label>
                <input
                  type="number"
                  aria-label="Expected maximum monthly salary"
                  name="expected_salary_max"
                  min={0}
                  max={1000000}
                  step={1000}
                  value={form.expected_salary_max || ''}
                  onChange={onFormChange}
                  placeholder="e.g. 25000"
                  className="mt-1 h-12 w-full rounded-2xl border border-slate-200 px-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                />
              </div>
            </div>
          </div>

          {/* Resume Upload (Optional) */}
          <div className="rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="student-resume-upload" className="block text-sm font-bold text-slate-800">
                📄 Resume / CV (Optional)
              </label>
              <span className="text-xs font-medium text-indigo-700 bg-indigo-100/80 px-2.5 py-0.5 rounded-full">
                Recommended for fast hiring
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Attach your latest resume (PDF or Word, max 5 MB). Verified employers and recruiters in Vizag will prioritize your profile.
            </p>

            {resumeFile ? (
              <div className="mt-3 flex items-center justify-between rounded-xl border border-indigo-200 bg-white p-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xl">📄</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{resumeFile.name}</p>
                    <p className="text-xs text-slate-500">{(resumeFile.size / (1024 * 1024)).toFixed(2)} MB</p>
                  </div>
                </div>
                {onRemoveResume && (
                  <button
                    type="button"
                    onClick={onRemoveResume}
                    className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    Remove
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-3">
                <input
                  id="student-resume-upload"
                  type="file"
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={onResumeChange}
                  className="block w-full text-xs text-slate-500 file:mr-3 file:rounded-xl file:border-0 file:bg-indigo-600 file:px-4 file:py-2.5 file:text-xs file:font-semibold file:text-white hover:file:bg-indigo-500 cursor-pointer"
                />
              </div>
            )}
            {resumeError && (
              <p role="alert" className="mt-2 text-xs font-semibold text-rose-600">
                {resumeError}
              </p>
            )}
          </div>

          {/* Consents Component */}
          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
            <StudentRegistrationConsent values={consents} onChange={onConsentsChange} />
          </div>

          </fieldset>
          {submitError ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <p className="font-semibold">Unable to register:</p>
              <p className="mt-1">{submitError}</p>
            </div>
          ) : null}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => setCurrentStep(currentStep === 3 ? 2 : 1)}
              className="h-12 rounded-2xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:w-auto"
            >
              ← Back
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:opacity-70"
            >
              {isSubmitting ? (
                <>
                  <svg className="h-4 w-4 animate-spin text-white" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  <span>Creating Account...</span>
                </>
              ) : (
                <span>{currentStep === 2 ? "Continue to Career Preferences →" : "Create free account →"}</span>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Footer Switch to Sign In */}
      <div className="mt-8 border-t border-slate-100 pt-6 text-center text-sm text-slate-500">
        Already have a student account?{' '}
        <Link to={loginPath} className="inline-flex min-h-11 items-center font-bold text-indigo-600 hover:underline">
          Sign in here
        </Link>
      </div>
    </div>
  );
}
