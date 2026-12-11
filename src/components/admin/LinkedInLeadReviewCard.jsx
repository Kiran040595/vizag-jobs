import { useEffect, useState } from 'react';

const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
};

export default function LinkedInLeadReviewCard({
  lead,
  busy = false,
  onSaveEdits,
  onOpenProposalModal,
  onWhitelistOnly,
  onPublishToSite,
  onIgnore,
  onBlock,
}) {
  const [emailInput, setEmailInput] = useState(lead.primary_email || '');
  const [companyInput, setCompanyInput] = useState(lead.company_name || '');
  const [titleInput, setTitleInput] = useState(lead.job_title || '');
  const [showFullDesc, setShowFullDesc] = useState(false);

  useEffect(() => {
    setEmailInput(lead.primary_email || '');
    setCompanyInput(lead.company_name || '');
    setTitleInput(lead.job_title || '');
  }, [lead.id, lead.primary_email, lead.company_name, lead.job_title]);

  const isDirty =
    emailInput.trim() !== String(lead.primary_email || '').trim() ||
    companyInput.trim() !== String(lead.company_name || '').trim() ||
    titleInput.trim() !== String(lead.job_title || '').trim();

  const extractedEmails = Array.isArray(lead.extracted_emails) ? lead.extracted_emails : [];
  const extractedPhones = Array.isArray(lead.extracted_phones) ? lead.extracted_phones : [];
  const isPost = lead.source_kind === 'linkedin_post';

  const currentEdits = {
    primary_email: emailInput.trim(),
    company_name: companyInput.trim(),
    job_title: titleInput.trim(),
    job_description: lead.job_description || '',
  };

  return (
    <li className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
              isPost
                ? 'border-indigo-200 bg-indigo-50 text-indigo-800'
                : 'border-sky-200 bg-sky-50 text-sky-800'
            }`}
          >
            {isPost ? 'LinkedIn Post' : 'LinkedIn Job'}
          </span>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
              emailInput.trim()
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            {emailInput.trim() ? 'Email extracted' : 'No email found'}
          </span>
          {lead.author_name ? (
            <span className="text-xs text-slate-600">
              Posted by:{' '}
              {lead.author_linkedin_url ? (
                <a
                  href={lead.author_linkedin_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-cyan-700 hover:underline"
                >
                  {lead.author_name}
                </a>
              ) : (
                <span className="font-semibold text-slate-800">{lead.author_name}</span>
              )}
            </span>
          ) : null}
        </div>
        <span className="text-xs text-slate-500">Fetched: {formatDate(lead.fetched_at || lead.created_at)}</span>
      </div>

      {/* Separated Fields Grid: Mail, Company Name, Job Title */}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
          <label
            htmlFor={`lead-email-${lead.id}`}
            className="block text-[11px] font-bold uppercase tracking-wider text-slate-500"
          >
            Extracted Mail(s)
          </label>
          <input
            id={`lead-email-${lead.id}`}
            type="email"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="Enter recruiter email..."
            className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
          />
          {extractedEmails.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {extractedEmails.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setEmailInput(em)}
                  className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium transition ${
                    emailInput.trim().toLowerCase() === em.toLowerCase()
                      ? 'border-cyan-500 bg-cyan-50 text-cyan-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          ) : null}
          {extractedPhones.length > 0 ? (
            <p className="mt-1.5 text-[11px] text-slate-600">Phone/WA: {extractedPhones.join(', ')}</p>
          ) : null}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
          <label
            htmlFor={`lead-company-${lead.id}`}
            className="block text-[11px] font-bold uppercase tracking-wider text-slate-500"
          >
            Company Name
          </label>
          <input
            id={`lead-company-${lead.id}`}
            type="text"
            value={companyInput}
            onChange={(e) => setCompanyInput(e.target.value)}
            placeholder="Company name..."
            className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
          />
          <p className="mt-1.5 text-[11px] text-slate-600">
            {lead.location || 'Visakhapatnam'}
            {lead.experience ? ` · ${lead.experience}` : ''}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
          <label
            htmlFor={`lead-title-${lead.id}`}
            className="block text-[11px] font-bold uppercase tracking-wider text-slate-500"
          >
            Job Role / Title
          </label>
          <input
            id={`lead-title-${lead.id}`}
            type="text"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            placeholder="Job title..."
            className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
          />
          {lead.salary ? <p className="mt-1.5 text-[11px] text-emerald-700">Salary: {lead.salary}</p> : null}
        </div>
      </div>

      {/* Separated Job Description */}
      <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Job Description / LinkedIn Post Content
          </span>
          <div className="flex items-center gap-3">
            {lead.source_url ? (
              <a
                href={lead.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-cyan-700 hover:underline"
              >
                Open LinkedIn Post ↗
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => setShowFullDesc((v) => !v)}
              className="text-xs font-semibold text-slate-700 hover:text-slate-950"
            >
              {showFullDesc ? 'Collapse' : 'Read full'}
            </button>
          </div>
        </div>
        <p
          className={`mt-2 whitespace-pre-wrap break-words text-xs leading-6 text-slate-800 ${
            showFullDesc ? 'max-h-96 overflow-y-auto' : 'line-clamp-4'
          }`}
        >
          {lead.job_description || 'No description text extracted.'}
        </p>
      </div>

      {/* Action Buttons */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {isDirty ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onSaveEdits?.(lead.id, currentEdits)}
              className="min-h-11 rounded-xl border border-cyan-300 bg-cyan-50 px-3.5 py-2 text-xs font-bold text-cyan-900 hover:bg-cyan-100 disabled:opacity-50"
            >
              Save Edits
            </button>
          ) : null}

          <button
            type="button"
            disabled={busy}
            onClick={() => onOpenProposalModal?.({ ...lead, ...currentEdits })}
            className="min-h-11 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            Whitelist &amp; Send Proposal
          </button>

          <button
            type="button"
            disabled={busy || !emailInput.trim()}
            onClick={() => onWhitelistOnly?.({ ...lead, ...currentEdits })}
            className="min-h-11 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Whitelist Only
          </button>

          <button
            type="button"
            disabled={busy || Boolean(lead.published_job_id)}
            onClick={() => onPublishToSite?.({ ...lead, ...currentEdits })}
            className="min-h-11 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-900 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {lead.published_job_id ? 'Published on Site ✓' : 'Publish Job to Site'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => onIgnore?.({ ...lead, ...currentEdits })}
            className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            Ignore Post
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onBlock?.({ ...lead, ...currentEdits })}
            className="min-h-11 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
          >
            Block Company
          </button>
        </div>
      </div>
    </li>
  );
}
