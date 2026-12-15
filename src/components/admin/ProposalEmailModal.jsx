import { useEffect, useMemo, useRef, useState } from 'react';
import { formatPhoneTelHref } from '../../lib/linkedinLeadExtractor';
import {
  buildProposalMailUrls,
  buildWhatsAppComposeUrl,
  DEFAULT_FOLLOWUP_BODY,
  DEFAULT_FOLLOWUP_SUBJECT,
  DEFAULT_PROPOSAL_BODY,
  DEFAULT_PROPOSAL_SUBJECT,
  DEFAULT_WHATSAPP_BODY,
  renderProposalTemplate,
} from '../../lib/linkedinProposalTemplate';

export default function ProposalEmailModal({
  open,
  mode = 'whitelist_and_send', // 'whitelist_and_send' | 'manual'
  initialEmail = '',
  initialCompany = '',
  initialPhone = '',
  initialWhatsapp = '',
  jobTitle = '',
  authorName = '',
  sourceUrl = '',
  settings = null,
  sending = false,
  error = '',
  onClose,
  onSubmit,
  onGmailSend,
  onWhatsAppSend,
  onCallSend,
}) {
  const dialogRef = useRef(null);
  const [toEmail, setToEmail] = useState(initialEmail);
  const [companyName, setCompanyName] = useState(initialCompany);
  const [hrName, setHrName] = useState(authorName);
  const [phoneNumber, setPhoneNumber] = useState(initialPhone);
  const [whatsappNumber, setWhatsappNumber] = useState(initialWhatsapp);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [whatsappMessage, setWhatsappMessage] = useState('');
  const [templateVariant, setTemplateVariant] = useState('initial'); // 'initial' | 'followup'
  const [copied, setCopied] = useState(false);

  const templateVars = useMemo(
    () => ({
      company_name: companyName || initialCompany,
      job_title: jobTitle,
      author_name: hrName || authorName,
      source_url: sourceUrl,
    }),
    [companyName, initialCompany, jobTitle, hrName, authorName, sourceUrl],
  );

  const applyTemplateVariant = (variant, vars = templateVars) => {
    setTemplateVariant(variant);
    const rawSub =
      variant === 'followup'
        ? settings?.followup_subject || DEFAULT_FOLLOWUP_SUBJECT
        : settings?.default_subject || DEFAULT_PROPOSAL_SUBJECT;
    const rawBody =
      variant === 'followup'
        ? settings?.followup_body || DEFAULT_FOLLOWUP_BODY
        : settings?.default_body || DEFAULT_PROPOSAL_BODY;
    setSubject(renderProposalTemplate(rawSub, vars));
    setBody(renderProposalTemplate(rawBody, vars));
  };

  const { mailtoUrl, gmailWebUrl } = useMemo(
    () => buildProposalMailUrls({ toEmail, subject, bodyText: body }),
    [toEmail, subject, body],
  );

  const whatsappUrl = useMemo(
    () =>
      buildWhatsAppComposeUrl({
        phone: whatsappNumber || phoneNumber,
        messageText: whatsappMessage,
      }),
    [whatsappNumber, phoneNumber, whatsappMessage],
  );

  const telUrl = useMemo(
    () => formatPhoneTelHref(phoneNumber || whatsappNumber),
    [phoneNumber, whatsappNumber],
  );

  useEffect(() => {
    if (!open) return;
    setToEmail(initialEmail || '');
    setCompanyName(initialCompany || '');
    setHrName(authorName || '');
    setPhoneNumber(initialPhone || '');
    setWhatsappNumber(initialWhatsapp || '');

    const defaultVariant = mode === 'manual' ? 'followup' : 'initial';
    setTemplateVariant(defaultVariant);

    const rawSub =
      defaultVariant === 'followup'
        ? settings?.followup_subject || DEFAULT_FOLLOWUP_SUBJECT
        : settings?.default_subject || DEFAULT_PROPOSAL_SUBJECT;
    const rawBody =
      defaultVariant === 'followup'
        ? settings?.followup_body || DEFAULT_FOLLOWUP_BODY
        : settings?.default_body || DEFAULT_PROPOSAL_BODY;
    const rawWa = settings?.whatsapp_body || DEFAULT_WHATSAPP_BODY;

    const vars = {
      company_name: initialCompany,
      job_title: jobTitle,
      author_name: authorName,
      source_url: sourceUrl,
    };
    setSubject(renderProposalTemplate(rawSub, vars));
    setBody(renderProposalTemplate(rawBody, vars));
    setWhatsappMessage(renderProposalTemplate(rawWa, vars));
  }, [
    open,
    mode,
    initialEmail,
    initialCompany,
    initialPhone,
    initialWhatsapp,
    jobTitle,
    authorName,
    sourceUrl,
    settings,
  ]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit?.({
      toEmail: toEmail.trim(),
      companyName: companyName.trim(),
      hrName: hrName.trim(),
      phoneNumber: phoneNumber.trim(),
      whatsappNumber: whatsappNumber.trim(),
      subject: subject.trim(),
      body: body.trim(),
    });
  };

  const handleCopyContent = async () => {
    try {
      await navigator.clipboard.writeText(`To: ${toEmail}\nSubject: ${subject}\n\n${body}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  };

  const handleGmailClick = (channel) => {
    if (!toEmail.trim()) return;
    onGmailSend?.({
      toEmail: toEmail.trim(),
      companyName: companyName.trim(),
      hrName: hrName.trim(),
      phoneNumber: phoneNumber.trim(),
      whatsappNumber: whatsappNumber.trim(),
      subject: subject.trim(),
      body: body.trim(),
      channel,
    });
  };

  const handleWhatsAppClick = () => {
    const targetPhone = whatsappNumber.trim() || phoneNumber.trim();
    if (!targetPhone || !whatsappUrl) return;
    onWhatsAppSend?.({
      toPhone: targetPhone,
      email: toEmail.trim(),
      companyName: companyName.trim(),
      hrName: hrName.trim(),
      phoneNumber: phoneNumber.trim(),
      whatsappNumber: whatsappNumber.trim(),
      messageText: whatsappMessage.trim(),
    });
  };

  const handleCallClick = () => {
    const targetPhone = phoneNumber.trim() || whatsappNumber.trim();
    if (!targetPhone || !telUrl) return;
    onCallSend?.({
      toPhone: targetPhone,
      email: toEmail.trim(),
      companyName: companyName.trim(),
      hrName: hrName.trim(),
      phoneNumber: phoneNumber.trim(),
      whatsappNumber: whatsappNumber.trim(),
    });
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        if (!sending) onClose?.();
      }}
      className="m-0 mt-auto w-full max-w-2xl rounded-t-3xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/60 sm:m-auto sm:w-[calc(100%-1.5rem)] sm:rounded-3xl"
    >
      <form onSubmit={handleSubmit} className="flex max-h-[92dvh] flex-col">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-black text-slate-950">Send Proposal Mail</h2>
            <p className="mt-0.5 break-words text-xs text-slate-600">
              From: <span className="font-semibold text-cyan-800">kiran@jobsinvizag.in</span> (via Resend) · Reply-To:{' '}
              <span className="font-semibold">kiran@jobsinvizag.in</span>
            </p>
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={onClose}
            className="min-h-11 shrink-0 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            Close
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
          {error ? (
            <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              {error}
            </p>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700" htmlFor="proposal-to-email">
                Recipient Mail ID *
              </label>
              <input
                id="proposal-to-email"
                type="email"
                required
                value={toEmail}
                onChange={(e) => setToEmail(e.target.value)}
                placeholder="hr@company.com"
                className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100 sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700" htmlFor="proposal-company">
                Company Name *
              </label>
              <input
                id="proposal-company"
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Company Name"
                className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100 sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700" htmlFor="proposal-hr-name">
                HR / Contact Name
              </label>
              <input
                id="proposal-hr-name"
                type="text"
                value={hrName}
                onChange={(e) => setHrName(e.target.value)}
                placeholder="HR Name"
                className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100 sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700" htmlFor="proposal-phone">
                  Phone
                </label>
                <input
                  id="proposal-phone"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+91..."
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100 sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700" htmlFor="proposal-whatsapp">
                  WhatsApp
                </label>
                <input
                  id="proposal-whatsapp"
                  type="tel"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="+91..."
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100 sm:text-sm"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2">
            <span className="text-xs font-semibold text-slate-700">Email Template</span>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'initial', label: 'First-Time Proposal' },
                { id: 'followup', label: 'Follow-up Template' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applyTemplateVariant(opt.id)}
                  className={`min-h-11 rounded-lg border px-3 py-1.5 text-xs font-semibold transition sm:min-h-9 sm:px-2.5 sm:py-1 ${
                    templateVariant === opt.id
                      ? 'border-cyan-600 bg-cyan-600 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700" htmlFor="proposal-subject">
              Email Subject *
            </label>
            <input
              id="proposal-subject"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100 sm:text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700" htmlFor="proposal-body">
              Proposal Message *
            </label>
            <textarea
              id="proposal-body"
              rows={7}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-base leading-6 text-slate-900 outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100 sm:text-sm"
            />
          </div>

          {whatsappNumber.trim() || phoneNumber.trim() ? (
            <div>
              <label className="block text-xs font-semibold text-emerald-800" htmlFor="proposal-whatsapp-body">
                WhatsApp Message (opens in WhatsApp for {whatsappNumber.trim() || phoneNumber.trim()})
              </label>
              <textarea
                id="proposal-whatsapp-body"
                rows={4}
                value={whatsappMessage}
                onChange={(e) => setWhatsappMessage(e.target.value)}
                className="mt-1 w-full rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 text-base leading-6 text-slate-900 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 sm:text-sm"
              />
            </div>
          ) : null}

          <p className="rounded-xl border border-cyan-100 bg-cyan-50 px-3 py-2 text-xs text-cyan-900">
            Sending saves <strong>{companyName || 'this company'}</strong> &amp; contact details to your Saved HR
            Contacts directory. Future new jobs are tracked without auto-emailing until you click{' '}
            <strong>Send Mail</strong>.
          </p>
        </div>

        <div className="flex flex-col gap-2 border-t border-slate-200 px-4 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5 sm:py-3.5">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {mailtoUrl ? (
              <a
                href={mailtoUrl}
                onClick={() => handleGmailClick('gmail_app')}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-rose-600 px-3.5 py-2 text-center text-xs font-bold text-white transition hover:bg-rose-700"
              >
                Open Gmail App ↗
              </a>
            ) : null}
            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleWhatsAppClick}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#25D366] px-3.5 py-2 text-center text-xs font-bold text-slate-950 transition hover:bg-[#1ebe5d]"
              >
                Open WhatsApp ↗
              </a>
            ) : null}
            {telUrl ? (
              <a
                href={telUrl}
                onClick={handleCallClick}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-indigo-600 px-3.5 py-2 text-center text-xs font-bold text-white transition hover:bg-indigo-700"
              >
                Call HR ↗
              </a>
            ) : null}
            {gmailWebUrl ? (
              <a
                href={gmailWebUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleGmailClick('gmail_web')}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-center text-xs font-bold text-rose-800 transition hover:bg-rose-100"
              >
                Gmail Web ↗
              </a>
            ) : null}
            <button
              type="button"
              onClick={handleCopyContent}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {copied ? 'Copied ✓' : 'Copy Mail'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <button
              type="button"
              disabled={sending}
              onClick={onClose}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending || !toEmail.trim()}
              className="min-h-11 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sending ? 'Sending…' : 'Send via Server'}
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
