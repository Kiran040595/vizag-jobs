import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNativeModal } from '../../hooks/useNativeModal';
import { formatApplicationStatus } from '../../lib/applicationStatus';
import {
  BULK_WHATSAPP_TEMPLATES,
  buildBulkWhatsAppItemUrl,
  buildDefaultContactPrefix,
  buildVCardContacts,
  buildVCardFilename,
  downloadVCardFile,
  extractOutreachCandidate,
  renderBulkWhatsAppMessage,
} from '../../lib/bulkWhatsAppOutreach';
import { getOutreachBadges, OUTREACH_TEMPLATE_META } from '../../lib/outreachTracking';
import { pushToast } from '../../lib/toast';

const CUSTOM_DEFAULT_TEXT =
  'Hello {name},\n\nRegarding your application for *{jobTitle}* at *{company}* on Vizag Jobs:\n\n';

export default function BulkWhatsAppDialog({
  open,
  initialMode = 'queue',
  onClose,
  applications = [],
  job = null,
  onRecordOutreach = null,
}) {
  const titleId = useId();
  const dialogRef = useNativeModal(open);
  const pressedOutsideRef = useRef(false);

  const [mode, setMode] = useState(initialMode === 'group' ? 'group' : 'queue');
  const [templateId, setTemplateId] = useState('group_invite');
  const [groupLink, setGroupLink] = useState('');
  const [customText, setCustomText] = useState(CUSTOM_DEFAULT_TEXT);
  const [batchInterview, setBatchInterview] = useState({
    date: '',
    time: '',
    mode: 'in_person',
    location: '',
    instructions: '',
  });
  const [contactPrefix, setContactPrefix] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sentIds, setSentIds] = useState(() => new Set());
  const [skippedIds, setSkippedIds] = useState(() => new Set());
  const [vcfDownloaded, setVcfDownloaded] = useState(false);
  const [error, setError] = useState('');

  const applicationById = useMemo(() => {
    const map = new Map();
    for (const app of applications || []) {
      const candidate = extractOutreachCandidate(app, job);
      map.set(candidate.id, app);
    }
    return map;
  }, [applications, job]);

  const candidates = useMemo(
    () => (applications || []).map((app) => extractOutreachCandidate(app, job)),
    [applications, job],
  );

  const reachableCandidates = useMemo(
    () => candidates.filter((c) => c.hasValidPhone),
    [candidates],
  );

  const missingPhoneCandidates = useMemo(
    () => candidates.filter((c) => !c.hasValidPhone),
    [candidates],
  );

  // Reset session state each time the dialog opens
  useEffect(() => {
    if (!open) return;
    setMode(initialMode === 'group' ? 'group' : 'queue');
    setGroupLink(String(job?.groupLink || job?.group_link || '').trim());
    setContactPrefix(buildDefaultContactPrefix(job));
    setCurrentIndex(0);
    setSentIds(new Set());
    setSkippedIds(new Set());
    setVcfDownloaded(false);
    setError('');
  }, [open, initialMode, job]);

  // Progressive light-dismiss fallback for browsers without <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog || 'closedBy' in HTMLDialogElement.prototype) {
      return undefined;
    }

    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const handlePointerDown = (e) => {
      pressedOutsideRef.current = isOutside(e);
    };

    const handlePointerUp = (e) => {
      if (pressedOutsideRef.current && isOutside(e)) {
        dialog.close();
      }
      pressedOutsideRef.current = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [open, dialogRef]);

  const handleDialogClose = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = '';
    }
    onClose?.();
  }, [dialogRef, onClose]);

  const handleDialogCancel = useCallback(
    (event) => {
      event.preventDefault();
      onClose?.();
    },
    [onClose],
  );

  const vcardSummary = useMemo(
    () => buildVCardContacts(applications, { job, prefix: contactPrefix }),
    [applications, job, contactPrefix],
  );

  const safeIndex =
    reachableCandidates.length > 0
      ? Math.min(currentIndex, reachableCandidates.length - 1)
      : 0;
  const currentCandidate = reachableCandidates[safeIndex] || null;

  const currentMessage = useMemo(() => {
    if (!currentCandidate) return '';
    return renderBulkWhatsAppMessage(templateId, {
      candidate: currentCandidate,
      job,
      groupLink,
      customText,
      batchInterview,
    });
  }, [currentCandidate, templateId, job, groupLink, customText, batchInterview]);

  const currentWhatsAppUrl = useMemo(() => {
    if (!currentCandidate) return null;
    return buildBulkWhatsAppItemUrl(templateId, {
      candidate: currentCandidate,
      job,
      groupLink,
      customText,
      batchInterview,
    });
  }, [currentCandidate, templateId, job, groupLink, customText, batchInterview]);

  const processedCount = useMemo(() => {
    let count = 0;
    for (const c of reachableCandidates) {
      if (sentIds.has(c.id) || skippedIds.has(c.id)) {
        count += 1;
      }
    }
    return count;
  }, [reachableCandidates, sentIds, skippedIds]);

  const allCompleted =
    reachableCandidates.length > 0 && processedCount >= reachableCandidates.length;

  const advanceToNextPending = (justHandledId) => {
    if (reachableCandidates.length <= 1) return;
    for (let offset = 1; offset < reachableCandidates.length; offset += 1) {
      const idx = (safeIndex + offset) % reachableCandidates.length;
      const candidate = reachableCandidates[idx];
      if (
        candidate.id !== justHandledId &&
        !sentIds.has(candidate.id) &&
        !skippedIds.has(candidate.id)
      ) {
        setCurrentIndex(idx);
        return;
      }
    }
    if (safeIndex + 1 < reachableCandidates.length) {
      setCurrentIndex(safeIndex + 1);
    }
  };

  const handleSendAndAdvance = () => {
    if (!currentCandidate) return;
    setError('');
    setSentIds((prev) => new Set(prev).add(currentCandidate.id));
    setSkippedIds((prev) => {
      if (!prev.has(currentCandidate.id)) return prev;
      const next = new Set(prev);
      next.delete(currentCandidate.id);
      return next;
    });

    const rawApp = applicationById.get(currentCandidate.id);
    if (onRecordOutreach && rawApp) {
      Promise.resolve(
        onRecordOutreach({
          applications: [rawApp],
          type: 'whatsapp',
          templateId,
        }),
      ).catch((outreachErr) => {
        console.warn('Could not save WhatsApp outreach badge:', outreachErr);
      });
    }

    advanceToNextPending(currentCandidate.id);
  };

  const handleSkipCurrent = () => {
    if (!currentCandidate) return;
    setSkippedIds((prev) => new Set(prev).add(currentCandidate.id));
    advanceToNextPending(currentCandidate.id);
  };

  const handleCopyCurrentMessage = async () => {
    if (!currentMessage) return;
    try {
      await navigator.clipboard.writeText(currentMessage);
      pushToast({ message: `Copied message for ${currentCandidate?.name || 'candidate'}.`, type: 'success' });
    } catch {
      setError('Could not copy to clipboard automatically. Please select and copy the text.');
    }
  };

  const handleResetQueue = () => {
    setSentIds(new Set());
    setSkippedIds(new Set());
    setCurrentIndex(0);
  };

  const handleDownloadVCard = () => {
    try {
      setError('');
      const filename = buildVCardFilename(job);
      downloadVCardFile(vcardSummary.vcardText, filename);
      setVcfDownloaded(true);
      const exportedApps = reachableCandidates
        .map((c) => applicationById.get(c.id))
        .filter(Boolean);
      if (onRecordOutreach && exportedApps.length > 0) {
        Promise.resolve(
          onRecordOutreach({
            applications: exportedApps,
            type: 'vcf',
          }),
        ).catch((outreachErr) => {
          console.warn('Could not save VCF download outreach badge:', outreachErr);
        });
      }
      pushToast({
        message: `Downloaded ${vcardSummary.exportedCount} contacts (.vcf) for WhatsApp Group import.`,
        type: 'success',
      });
    } catch (downloadErr) {
      setError(downloadErr instanceof Error ? downloadErr.message : 'Could not download contacts.');
    }
  };

  const insertPlaceholder = (token) => {
    setCustomText((prev) => `${prev}${prev && !prev.endsWith(' ') && !prev.endsWith('\n') ? ' ' : ''}${token}`);
  };

  if (!open) {
    return null;
  }

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={titleId}
      onClose={handleDialogClose}
      onCancel={handleDialogCancel}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-3xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-0 shadow-2xl"
    >
      <div className="min-w-0 p-4 [overflow-wrap:anywhere] sm:p-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Bulk WhatsApp &amp; Group Outreach
            </p>
            <h1 id={titleId} className="mt-1 text-xl font-black text-slate-950 sm:text-2xl">
              Reach {candidates.length} selected student{candidates.length === 1 ? '' : 's'}
            </h1>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              {reachableCandidates.length} with valid WhatsApp number
              {missingPhoneCandidates.length > 0
                ? ` · ${missingPhoneCandidates.length} missing phone`
                : ''}
              {job?.title ? ` · ${job.title}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2" role="tablist" aria-label="Outreach mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'queue'}
            onClick={() => {
              setError('');
              setMode('queue');
            }}
            className={`min-h-11 rounded-2xl border px-4 py-2.5 text-left transition ${
              mode === 'queue'
                ? 'border-emerald-500 bg-emerald-50 text-emerald-950 shadow-2xs'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <div className="text-sm font-bold">💬 Rapid WhatsApp Queue</div>
            <div className="text-xs text-slate-600">
              Step through 10–20 students in ~1 min with pre-filled messages
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'group'}
            onClick={() => {
              setError('');
              setMode('group');
            }}
            className={`min-h-11 rounded-2xl border px-4 py-2.5 text-left transition ${
              mode === 'group'
                ? 'border-cyan-500 bg-cyan-50 text-cyan-950 shadow-2xs'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <div className="text-sm font-bold">📇 Add to WhatsApp Group (.vcf)</div>
            <div className="text-xs text-slate-600">
              Save all numbers in 1 tap &amp; add them together to a group
            </div>
          </button>
        </div>

        {error ? (
          <p className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </p>
        ) : null}

        {/* TAB 1: RAPID WHATSAPP QUEUE */}
        {mode === 'queue' ? (
          <div className="mt-5 space-y-5">
            {reachableCandidates.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                <p className="text-base font-bold text-slate-900">
                  No valid mobile numbers in the current selection
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  Select applicants with a 10-digit Indian or international mobile number to open them in WhatsApp.
                </p>
              </div>
            ) : (
              <>
                {/* Template Selector */}
                <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-slate-900">1. Choose message template</h2>
                    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-900">
                      Saves &ldquo;{OUTREACH_TEMPLATE_META[templateId]?.badgeLabel || 'WhatsApp Sent'}&rdquo; badge · Keeps status intact
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {BULK_WHATSAPP_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setTemplateId(tpl.id)}
                        className={`min-h-11 rounded-xl border px-3 py-2 text-left transition ${
                          templateId === tpl.id
                            ? 'border-emerald-600 bg-white ring-2 ring-emerald-200 text-emerald-950'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div className="text-xs font-bold">{tpl.label}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">{tpl.description}</div>
                      </button>
                    ))}
                  </div>

                  {(templateId === 'group_invite' || templateId === 'shortlisted' || templateId === 'custom') ? (
                    <div className="mt-3">
                      <label htmlFor="bulk-wa-group-link" className="block text-xs font-bold text-slate-700">
                        WhatsApp Group Invite Link {templateId === 'group_invite' ? '(recommended)' : '(optional)'}
                      </label>
                      <input
                        id="bulk-wa-group-link"
                        type="url"
                        value={groupLink}
                        onChange={(e) => setGroupLink(e.target.value)}
                        placeholder="https://chat.whatsapp.com/..."
                        className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 sm:text-sm"
                      />
                    </div>
                  ) : null}

                  {templateId === 'interview_pass' ? (
                    <div className="mt-3 rounded-xl border border-indigo-200 bg-white p-3">
                      <p className="text-xs font-bold text-indigo-950">
                        Batch Interview Fallback (used for students who don&apos;t have an individual slot scheduled yet)
                      </p>
                      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <input
                          type="text"
                          value={batchInterview.date}
                          onChange={(e) => setBatchInterview((prev) => ({ ...prev, date: e.target.value }))}
                          placeholder="Date (e.g. Tomorrow, 5 Dec)"
                          aria-label="Batch interview date"
                          className="min-h-11 rounded-xl border border-slate-200 px-3 py-2 text-base text-slate-900 sm:text-xs"
                        />
                        <input
                          type="text"
                          value={batchInterview.time}
                          onChange={(e) => setBatchInterview((prev) => ({ ...prev, time: e.target.value }))}
                          placeholder="Time (e.g. 10:30 AM)"
                          aria-label="Batch interview time"
                          className="min-h-11 rounded-xl border border-slate-200 px-3 py-2 text-base text-slate-900 sm:text-xs"
                        />
                        <select
                          value={batchInterview.mode}
                          onChange={(e) => setBatchInterview((prev) => ({ ...prev, mode: e.target.value }))}
                          aria-label="Batch interview mode"
                          className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 sm:text-xs"
                        >
                          <option value="in_person">In-Person / Office</option>
                          <option value="telephonic">Telephonic</option>
                          <option value="virtual">Online / Video</option>
                        </select>
                      </div>
                      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={batchInterview.location}
                          onChange={(e) => setBatchInterview((prev) => ({ ...prev, location: e.target.value }))}
                          placeholder="Venue address or Google Meet link"
                          aria-label="Batch interview venue or link"
                          className="min-h-11 rounded-xl border border-slate-200 px-3 py-2 text-base text-slate-900 sm:text-xs"
                        />
                        <input
                          type="text"
                          value={batchInterview.instructions}
                          onChange={(e) => setBatchInterview((prev) => ({ ...prev, instructions: e.target.value }))}
                          placeholder="Instructions (e.g. Bring 2 copies of CV)"
                          aria-label="Batch interview instructions"
                          className="min-h-11 rounded-xl border border-slate-200 px-3 py-2 text-base text-slate-900 sm:text-xs"
                        />
                      </div>
                    </div>
                  ) : null}

                  {templateId === 'custom' ? (
                    <div className="mt-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label htmlFor="bulk-wa-custom-text" className="text-xs font-bold text-slate-700">
                          Custom Message Template
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {['{name}', '{jobTitle}', '{company}', '{groupLink}'].map((token) => (
                            <button
                              key={token}
                              type="button"
                              onClick={() => insertPlaceholder(token)}
                              className="min-h-8 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                            >
                              + {token}
                            </button>
                          ))}
                        </div>
                      </div>
                      <textarea
                        id="bulk-wa-custom-text"
                        rows={4}
                        value={customText}
                        onChange={(e) => setCustomText(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-base text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 sm:text-sm"
                      />
                    </div>
                  ) : null}
                </section>

                {/* Progress + Active Queue Card */}
                <section className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        2. Send one by one ({sentIds.size} opened · {processedCount}/{reachableCandidates.length} done)
                      </h2>
                    </div>
                    {processedCount > 0 ? (
                      <button
                        type="button"
                        onClick={handleResetQueue}
                        className="min-h-9 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Reset Queue
                      </button>
                    ) : null}
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all"
                      style={{
                        width: `${Math.round((processedCount / reachableCandidates.length) * 100)}%`,
                      }}
                    />
                  </div>

                  {allCompleted ? (
                    <div className="mt-4 rounded-2xl border border-emerald-300 bg-white p-4 text-center">
                      <p className="text-base font-black text-emerald-900">
                        Queue finished! Opened WhatsApp for {sentIds.size} of {reachableCandidates.length} student{reachableCandidates.length === 1 ? '' : 's'}.
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        You can click any student below to message them again, switch to the .vcf Group Export tab, or close.
                      </p>
                    </div>
                  ) : null}

                  {currentCandidate ? (
                    <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                            Student {safeIndex + 1} of {reachableCandidates.length}
                          </span>
                          <h3 className="mt-1.5 text-lg font-black text-slate-950">
                            {currentCandidate.name}
                          </h3>
                          <p className="text-xs font-semibold text-slate-600">
                            {currentCandidate.e164Phone} · {formatApplicationStatus(currentCandidate.status)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setCurrentIndex(
                                (safeIndex - 1 + reachableCandidates.length) % reachableCandidates.length,
                              )
                            }
                            className="min-h-11 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            ← Prev
                          </button>
                          <button
                            type="button"
                            onClick={handleSkipCurrent}
                            className="min-h-11 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Skip →
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Personalized Preview
                          </span>
                          <button
                            type="button"
                            onClick={handleCopyCurrentMessage}
                            className="min-h-8 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                          >
                            Copy Text
                          </button>
                        </div>
                        <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-800">
                          {currentMessage}
                        </pre>
                      </div>

                      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        {currentWhatsAppUrl ? (
                          <a
                            href={currentWhatsAppUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={handleSendAndAdvance}
                            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-emerald-700"
                          >
                            <span>Open in WhatsApp &amp; Next →</span>
                          </a>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {/* Queue Roster */}
                  <div className="mt-4">
                    <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                      Queue list ({reachableCandidates.length})
                    </p>
                    <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                      {reachableCandidates.map((candidate, idx) => {
                        const isCurrent = idx === safeIndex;
                        const isSent = sentIds.has(candidate.id);
                        const isSkipped = skippedIds.has(candidate.id);
                        const rawApp = applicationById.get(candidate.id);
                        const existingBadges = rawApp ? getOutreachBadges(rawApp) : [];
                        return (
                          <button
                            key={candidate.id}
                            type="button"
                            onClick={() => setCurrentIndex(idx)}
                            className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                              isCurrent
                                ? 'border-emerald-500 bg-white font-bold text-slate-950 ring-2 ring-emerald-100'
                                : 'border-slate-200 bg-white/80 text-slate-700 hover:bg-white'
                            }`}
                          >
                            <span className="truncate">
                              {idx + 1}. {candidate.name}{' '}
                              <span className="text-slate-500">({candidate.e164Phone})</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-1">
                              {existingBadges.slice(0, 2).map((badge) => (
                                <span
                                  key={badge.key}
                                  className={`hidden sm:inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[10px] font-bold ${badge.className}`}
                                >
                                  {badge.icon} {badge.label}
                                </span>
                              ))}
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  isSent
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : isSkipped
                                      ? 'bg-amber-100 text-amber-800'
                                      : isCurrent
                                        ? 'bg-cyan-100 text-cyan-800'
                                        : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {isSent ? 'Opened ✓' : isSkipped ? 'Skipped' : isCurrent ? 'Current' : 'Pending'}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>
              </>
            )}
          </div>
        ) : (
          /* TAB 2: ADD TO WHATSAPP GROUP (.VCF) */
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border border-cyan-200 bg-cyan-50/60 p-4">
              <h2 className="text-sm font-black text-cyan-950">
                Save {vcardSummary.exportedCount} student contact{vcardSummary.exportedCount === 1 ? '' : 's'} at once for WhatsApp Group
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-700">
                WhatsApp requires numbers to be saved in your contacts before adding them to a group. Download one{' '}
                <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px]">.vcf</code> file to import all selected students together, tagged with a searchable prefix.
              </p>

              <div className="mt-4">
                <label htmlFor="vcf-contact-prefix" className="block text-xs font-bold text-slate-800">
                  Contact Name Prefix (makes searching in WhatsApp instant)
                </label>
                <input
                  id="vcf-contact-prefix"
                  type="text"
                  value={contactPrefix}
                  onChange={(e) => setContactPrefix(e.target.value)}
                  placeholder="VJ - JobName - "
                  className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 sm:text-sm"
                />
                {reachableCandidates.length > 0 ? (
                  <p className="mt-1.5 text-xs text-slate-600">
                    Preview:{' '}
                    <span className="font-semibold text-slate-900">
                      {`${contactPrefix}${reachableCandidates[0].name}`.trim()}
                    </span>
                    {reachableCandidates[1] ? (
                      <>
                        ,{' '}
                        <span className="font-semibold text-slate-900">
                          {`${contactPrefix}${reachableCandidates[1].name}`.trim()}
                        </span>
                      </>
                    ) : null}
                  </p>
                ) : null}
              </div>

              {vcardSummary.skippedNoPhoneCount > 0 || vcardSummary.duplicatePhoneCount > 0 ? (
                <p className="mt-2 text-xs text-amber-800">
                  {vcardSummary.skippedNoPhoneCount > 0
                    ? `${vcardSummary.skippedNoPhoneCount} skipped (missing/invalid phone). `
                    : ''}
                  {vcardSummary.duplicatePhoneCount > 0
                    ? `${vcardSummary.duplicatePhoneCount} duplicate phone number${vcardSummary.duplicatePhoneCount === 1 ? '' : 's'} merged.`
                    : ''}
                </p>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleDownloadVCard}
                  disabled={vcardSummary.exportedCount === 0}
                  className="min-h-12 flex-1 rounded-2xl bg-cyan-700 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-cyan-800 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
                >
                  📇 Download {vcardSummary.exportedCount} Contact{vcardSummary.exportedCount === 1 ? '' : 's'} (.vcf)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTemplateId('group_invite');
                    setMode('queue');
                  }}
                  className="min-h-12 flex-1 rounded-2xl border border-emerald-300 bg-white px-4 py-3 text-sm font-bold text-emerald-800 transition hover:bg-emerald-50 sm:flex-none"
                >
                  Or Send Group Invite Link →
                </button>
              </div>
            </div>

            {vcfDownloaded ? (
              <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
                ✓ Downloaded! Open the <code className="font-mono">.vcf</code> file on your phone (or import into Google Contacts on PC) to save all {vcardSummary.exportedCount} contacts in one tap.
              </div>
            ) : null}

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-bold text-slate-900">
                How to add all {vcardSummary.exportedCount} students to your WhatsApp Group in ~15 seconds
              </h3>
              <ol className="mt-2.5 list-decimal space-y-2 pl-5 text-xs leading-relaxed text-slate-700 sm:text-sm">
                <li>
                  <strong>Import contacts once:</strong> Tap the downloaded <code className="font-mono text-xs">.vcf</code> file on Android/iPhone, or on PC upload it at{' '}
                  <span className="font-semibold text-slate-900">contacts.google.com → Import</span> (it syncs automatically to your phone).
                </li>
                <li>
                  <strong>Open WhatsApp:</strong> Tap <strong>New Group</strong> (or open an existing group → <strong>Add members</strong>).
                </li>
                <li>
                  <strong>Search your prefix:</strong> Type{' '}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-bold text-slate-900">
                    {contactPrefix.trim() || 'VJ -'}
                  </code>{' '}
                  — all {vcardSummary.exportedCount} students appear together. Tap to select all and add!
                </li>
              </ol>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
