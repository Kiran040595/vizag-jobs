import { useEffect, useMemo, useState } from 'react';
import { formatWhatsAppHref, isValidEmailAddress } from '../../lib/linkedinLeadExtractor';
import {
  buildProposalMailUrls,
  buildWhatsAppComposeUrl,
  DEFAULT_PROPOSAL_BODY,
  DEFAULT_PROPOSAL_SUBJECT,
  DEFAULT_WHATSAPP_BODY,
  renderProposalTemplate,
} from '../../lib/linkedinProposalTemplate';

const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? String(value)
    : d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
};

export default function LinkedInLeadReviewCard({
  lead,
  settings = null,
  busy = false,
  onSaveEdits,
  onOpenProposalModal,
  onQuickGmail,
  onQuickWhatsApp,
  onSaveContactOnly,
  onPublishToSite,
  onIgnore,
  onBlock,
}) {
  const [emailInput, setEmailInput] = useState(lead.primary_email || '');
  const [phoneInput, setPhoneInput] = useState(lead.primary_phone || '');
  const [whatsappInput, setWhatsappInput] = useState(lead.whatsapp_number || '');
  const [hrNameInput, setHrNameInput] = useState(lead.author_name || '');
  const [companyInput, setCompanyInput] = useState(lead.company_name || '');
  const [titleInput, setTitleInput] = useState(lead.job_title || '');
  const [showFullDesc, setShowFullDesc] = useState(false);

  useEffect(() => {
    setEmailInput(lead.primary_email || '');
    setPhoneInput(lead.primary_phone || '');
    setWhatsappInput(lead.whatsapp_number || '');
    setHrNameInput(lead.author_name || '');
    setCompanyInput(lead.company_name || '');
    setTitleInput(lead.job_title || '');
  }, [
    lead.id,
    lead.primary_email,
    lead.primary_phone,
    lead.whatsapp_number,
    lead.author_name,
    lead.company_name,
    lead.job_title,
  ]);

  const isDirty =
    emailInput.trim() !== String(lead.primary_email || '').trim() ||
    phoneInput.trim() !== String(lead.primary_phone || '').trim() ||
    whatsappInput.trim() !== String(lead.whatsapp_number || '').trim() ||
    hrNameInput.trim() !== String(lead.author_name || '').trim() ||
    companyInput.trim() !== String(lead.company_name || '').trim() ||
    titleInput.trim() !== String(lead.job_title || '').trim();

  const extractedEmails = Array.isArray(lead.extracted_emails) ? lead.extracted_emails : [];
  const extractedPhones = Array.isArray(lead.extracted_phones) ? lead.extracted_phones : [];
  const isPost = lead.source_kind === 'linkedin_post';
  const waHref = formatWhatsAppHref(whatsappInput || phoneInput);

  const currentEdits = {
    primary_email: emailInput.trim(),
    primary_phone: phoneInput.trim(),
    whatsapp_number: whatsappInput.trim(),
    author_name: hrNameInput.trim(),
    company_name: companyInput.trim(),
    job_title: titleInput.trim(),
    job_description: lead.job_description || '',
  };

  const hasAnyContact = Boolean(emailInput.trim() || phoneInput.trim() || whatsappInput.trim());

  const { readySubject, readyBody, mailtoUrl, whatsappMessage, whatsappUrl } = useMemo(() => {
    const vars = {
      company_name: companyInput.trim() || lead.company_name,
      job_title: titleInput.trim() || lead.job_title,
      author_name: hrNameInput.trim() || lead.author_name,
      source_url: lead.source_url,
    };

    const validEmail = isValidEmailAddress(emailInput.trim());
    let sub = '';
    let body = '';
    let mailto = '';
    if (validEmail) {
      sub = renderProposalTemplate(settings?.default_subject || DEFAULT_PROPOSAL_SUBJECT, vars);
      body = renderProposalTemplate(settings?.default_body || DEFAULT_PROPOSAL_BODY, vars);
      mailto = buildProposalMailUrls({
        toEmail: emailInput.trim(),
        subject: sub,
        bodyText: body,
      }).mailtoUrl;
    }

    const targetPhone = whatsappInput.trim() || phoneInput.trim();
    const waText = targetPhone
      ? renderProposalTemplate(settings?.whatsapp_body || DEFAULT_WHATSAPP_BODY, vars)
      : '';
    const waUrl = targetPhone
      ? buildWhatsAppComposeUrl({ phone: targetPhone, messageText: waText })
      : '';

    return {
      readySubject: sub,
      readyBody: body,
      mailtoUrl: mailto,
      whatsappMessage: waText,
      whatsappUrl: waUrl,
    };
  }, [
    emailInput,
    phoneInput,
    whatsappInput,
    companyInput,
    titleInput,
    hrNameInput,
    lead.company_name,
    lead.job_title,
    lead.author_name,
    lead.source_url,
    settings,
  ]);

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
            {emailInput.trim() ? 'Mail ID found' : 'No Mail ID'}
          </span>
          {phoneInput.trim() || whatsappInput.trim() ? (
            <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
              Phone / WA found
            </span>
          ) : null}
          {lead.author_linkedin_url ? (
            <a
              href={lead.author_linkedin_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-cyan-700 hover:underline"
            >
              HR LinkedIn Profile ↗
            </a>
          ) : null}
        </div>
        <span className="text-xs text-slate-500">Fetched: {formatDate(lead.fetched_at || lead.created_at)}</span>
      </div>

      {/* Separated Contact & Job Fields */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
          <label
            htmlFor={`lead-email-${lead.id}`}
            className="block text-[11px] font-bold uppercase tracking-wider text-slate-500"
          >
            Mail ID(s)
          </label>
          <input
            id={`lead-email-${lead.id}`}
            type="email"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="hr@company.com"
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
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`lead-phone-${lead.id}`}
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-500"
              >
                Phone / Mobile
              </label>
              <input
                id={`lead-phone-${lead.id}`}
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+91..."
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              />
            </div>
            <div>
              <label
                htmlFor={`lead-wa-${lead.id}`}
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-500"
              >
                WhatsApp
              </label>
              <input
                id={`lead-wa-${lead.id}`}
                type="tel"
                value={whatsappInput}
                onChange={(e) => setWhatsappInput(e.target.value)}
                placeholder="+91..."
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              />
            </div>
          </div>
          {extractedPhones.length > 0 ? (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {extractedPhones.map((ph) => (
                <button
                  key={ph}
                  type="button"
                  onClick={() => {
                    setPhoneInput(ph);
                    if (!whatsappInput.trim()) setWhatsappInput(ph);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  {ph}
                </button>
              ))}
              {waHref ? (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-bold text-teal-700 hover:underline"
                >
                  WhatsApp ↗
                </a>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 sm:col-span-2 lg:col-span-1">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            <div>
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
                className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              />
            </div>
            <div>
              <label
                htmlFor={`lead-hr-${lead.id}`}
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-500"
              >
                HR / Contact Name
              </label>
              <input
                id={`lead-hr-${lead.id}`}
                type="text"
                value={hrNameInput}
                onChange={(e) => setHrNameInput(e.target.value)}
                placeholder="HR Name (for greeting)..."
                className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Role + Location + Description */}
      <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <label htmlFor={`lead-title-${lead.id}`} className="sr-only">
              Job Role / Title
            </label>
            <input
              id={`lead-title-${lead.id}`}
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Job title..."
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-950 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span>
              {lead.location || 'Visakhapatnam'}
              {lead.experience ? ` · ${lead.experience}` : ''}
              {lead.salary ? ` · ${lead.salary}` : ''}
            </span>
            {lead.source_url ? (
              <a
                href={lead.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-cyan-700 hover:underline"
              >
                Open LinkedIn Post ↗
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => setShowFullDesc((v) => !v)}
              className="font-semibold text-slate-700 hover:text-slate-950"
            >
              {showFullDesc ? 'Collapse' : 'Read full'}
            </button>
          </div>
        </div>

        <p
          className={`mt-2.5 whitespace-pre-wrap break-words text-xs leading-6 text-slate-800 ${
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

          {mailtoUrl ? (
            <a
              href={mailtoUrl}
              onClick={() =>
                onQuickGmail?.({
                  lead: { ...lead, ...currentEdits },
                  toEmail: emailInput.trim(),
                  companyName: companyInput.trim(),
                  hrName: hrNameInput.trim(),
                  phoneNumber: phoneInput.trim(),
                  whatsappNumber: whatsappInput.trim(),
                  subject: readySubject,
                  body: readyBody,
                  channel: 'gmail_app',
                })
              }
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-700"
            >
              Send in Gmail ↗
            </a>
          ) : null}

          {whatsappUrl ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                onQuickWhatsApp?.({
                  lead: { ...lead, ...currentEdits },
                  toPhone: whatsappInput.trim() || phoneInput.trim(),
                  email: emailInput.trim(),
                  companyName: companyInput.trim(),
                  hrName: hrNameInput.trim(),
                  phoneNumber: phoneInput.trim(),
                  whatsappNumber: whatsappInput.trim(),
                  messageText: whatsappMessage,
                })
              }
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#25D366] px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-[#1ebe5d]"
            >
              Send WhatsApp ↗
            </a>
          ) : null}

          <button
            type="button"
            disabled={busy}
            onClick={() => onOpenProposalModal?.({ ...lead, ...currentEdits })}
            className="min-h-11 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            Preview / Edit Mail
          </button>

          <button
            type="button"
            disabled={busy || !hasAnyContact}
            onClick={() => onSaveContactOnly?.({ ...lead, ...currentEdits })}
            className="min-h-11 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Save Contact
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
