import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_FOLLOWUP_BODY,
  DEFAULT_FOLLOWUP_SUBJECT,
  DEFAULT_PROPOSAL_BODY,
  DEFAULT_PROPOSAL_SUBJECT,
  renderProposalTemplate,
} from '../../lib/linkedinProposalTemplate';

export default function ProposalEmailModal({
  open,
  mode = 'whitelist_and_send', // 'whitelist_and_send' | 'manual'
  initialEmail = '',
  initialCompany = '',
  jobTitle = '',
  authorName = '',
  sourceUrl = '',
  settings = null,
  sending = false,
  error = '',
  onClose,
  onSubmit,
}) {
  const dialogRef = useRef(null);
  const [toEmail, setToEmail] = useState(initialEmail);
  const [companyName, setCompanyName] = useState(initialCompany);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  useEffect(() => {
    if (!open) return;
    setToEmail(initialEmail || '');
    setCompanyName(initialCompany || '');

    const isFollowup = mode === 'manual';
    const rawSub = isFollowup
      ? settings?.followup_subject || DEFAULT_FOLLOWUP_SUBJECT
      : settings?.default_subject || DEFAULT_PROPOSAL_SUBJECT;
    const rawBody = isFollowup
      ? settings?.followup_body || DEFAULT_FOLLOWUP_BODY
      : settings?.default_body || DEFAULT_PROPOSAL_BODY;

    const vars = {
      company_name: initialCompany,
      job_title: jobTitle,
      author_name: authorName,
      source_url: sourceUrl,
    };
    setSubject(renderProposalTemplate(rawSub, vars));
    setBody(renderProposalTemplate(rawBody, vars));
  }, [open, mode, initialEmail, initialCompany, jobTitle, authorName, sourceUrl, settings]);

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
      subject: subject.trim(),
      body: body.trim(),
    });
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        if (!sending) onClose?.();
      }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-2xl rounded-3xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/60"
    >
      <form onSubmit={handleSubmit} className="flex max-h-[90vh] flex-col">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-black text-slate-950">
              {mode === 'manual' ? 'Send Follow-up Proposal' : 'Whitelist & Send Proposal Email'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              From: <span className="font-semibold text-cyan-800">kiran@jobsinvizag.in</span> (via Resend) · Reply-To:{' '}
              <span className="font-semibold">kiran@jobsinvizag.in</span>
            </p>
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={onClose}
            className="min-h-11 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            Close
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4">
          {error ? (
            <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              {error}
            </p>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700" htmlFor="proposal-to-email">
                Recipient Email *
              </label>
              <input
                id="proposal-to-email"
                type="email"
                required
                value={toEmail}
                onChange={(e) => setToEmail(e.target.value)}
                placeholder="hr@company.com"
                className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100"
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
                className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100"
              />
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
              className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700" htmlFor="proposal-body">
              Proposal Message *
            </label>
            <textarea
              id="proposal-body"
              rows={10}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm leading-6 text-slate-900 outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100"
            />
          </div>

          <p className="rounded-xl border border-cyan-100 bg-cyan-50 px-3 py-2 text-xs text-cyan-900">
            Future new LinkedIn jobs from <strong>{companyName || 'this company'}</strong> will be tracked
            automatically. Auto-follow-up emails respect your{' '}
            <strong>{settings?.cooldown_days ?? 7}-day cooldown</strong> so they are never spammed.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-5 py-3.5">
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
            disabled={sending}
            className="min-h-11 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {sending
              ? 'Sending…'
              : mode === 'manual'
                ? 'Send Follow-up Email'
                : 'Whitelist & Send Proposal'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
