import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AdminShell from '../components/admin/AdminShell';
import LinkedInLeadReviewCard from '../components/admin/LinkedInLeadReviewCard';
import ProposalEmailModal from '../components/admin/ProposalEmailModal';
import LoadingSpinner from '../components/LoadingSpinner';
import SEO from '../components/SEO';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { formatWhatsAppHref, isFollowupDue, isWithinCooldown } from '../lib/linkedinLeadExtractor';
import { LINKEDIN_POST_PRESET_OPTIONS } from '../lib/linkedinPostPresets';
import {
  buildProposalMailUrls,
  buildWhatsAppComposeUrl,
  DEFAULT_FOLLOWUP_BODY,
  DEFAULT_FOLLOWUP_SUBJECT,
  DEFAULT_PROPOSAL_BODY,
  DEFAULT_PROPOSAL_SUBJECT,
  DEFAULT_WHATSAPP_BODY,
  renderProposalTemplate,
} from '../lib/linkedinProposalTemplate';
import {
  bulkIgnoreLeads,
  bulkPublishLeadsToSite,
  fetchLinkedInLeads,
  fetchOutreachEmails,
  fetchOutreachSettings,
  fetchWhitelistEntries,
  ignoreOrBlockLead,
  publishLeadToSite,
  recordManualGmailOutreach,
  recordManualWhatsAppOutreach,
  reextractPendingLeadsContacts,
  saveFetchedLinkedInJobsAsLeads,
  saveOutreachSettings,
  sendLinkedInProposal,
  updateLinkedInLeadFields,
  updateWhitelistEntry,
  whitelistLeadDirectly,
} from '../services/adminLinkedInOutreach';
import { fetchExternalJobsBySource } from '../services/externalJobFetch';

const PAGE_SIZE = 15;

const REPLY_STATUS_OPTIONS = [
  { value: 'awaiting_reply', label: 'Awaiting Reply', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
  { value: 'replied', label: 'Replied', badge: 'bg-sky-100 text-sky-900 border-sky-200' },
  { value: 'onboarded', label: 'Onboarded Employer', badge: 'bg-emerald-100 text-emerald-900 border-emerald-200' },
  { value: 'declined', label: 'Declined', badge: 'bg-rose-100 text-rose-800 border-rose-200' },
];

const FOLLOWUP_REASON_LABEL = {
  never_contacted: 'Never contacted',
  new_job_since_last_mail: 'New job since last mail',
  cooldown_elapsed: 'Follow-up due',
};

const hasPhoneOrWhatsapp = (lead) =>
  Boolean(
    lead?.primary_phone ||
      lead?.whatsapp_number ||
      (Array.isArray(lead?.extracted_phones) && lead.extracted_phones.length > 0),
  );

const hasAnyLeadContact = (lead) => Boolean(lead?.primary_email) || hasPhoneOrWhatsapp(lead);

const formatDateTime = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? String(value)
    : d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
};

export default function AdminLinkedInOutreachPage() {
  const { session } = useAdminAuth();
  const [activeTab, setActiveTab] = useState('review'); // 'review' | 'whitelist' | 'emails'
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const [leads, setLeads] = useState([]);
  const [whitelist, setWhitelist] = useState([]);
  const [emailLogs, setEmailLogs] = useState([]);
  const [settings, setSettings] = useState(null);

  // Review Tab Filters & Bulk Selection
  const [reviewFilter, setReviewFilter] = useState('has_contact'); // 'has_contact' | 'has_email' | 'has_phone' | 'all' | 'no_contact' | 'no_email' | 'linkedin_posts' | 'linkedin_jobs' | 'ignored' | 'published_to_site'
  const hasResolvedInitialFilterRef = useRef(false);
  const [reviewSearch, setReviewSearch] = useState('');
  const [reviewPage, setReviewPage] = useState(1);
  const [busyLeadId, setBusyLeadId] = useState('');
  const [selectedLeadIds, setSelectedLeadIds] = useState([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [reextracting, setReextracting] = useState(false);

  // Whitelist Tab Filters & Inline Edit
  const [whitelistStatusFilter, setWhitelistStatusFilter] = useState('whitelisted'); // 'whitelisted' | 'paused' | 'blocked' | 'all'
  const [whitelistReplyFilter, setWhitelistReplyFilter] = useState('all'); // 'all' | 'followup_due' | 'awaiting_reply' | 'replied' | 'onboarded' | 'declined'
  const [whitelistSearch, setWhitelistSearch] = useState('');
  const [expandedWhitelistId, setExpandedWhitelistId] = useState('');
  const [editingWhitelistId, setEditingWhitelistId] = useState('');
  const [whitelistEditForm, setWhitelistEditForm] = useState({
    company_name: '',
    hr_name: '',
    email: '',
    phone_number: '',
    whatsapp_number: '',
    notes: '',
  });
  const [busyWhitelistId, setBusyWhitelistId] = useState('');

  // Email Logs Filter
  const [emailChannelFilter, setEmailChannelFilter] = useState('all'); // 'all' | 'resend' | 'gmail' | 'whatsapp'

  // Fetch Now State
  const [fetchingChannel, setFetchingChannel] = useState('');
  const [linkedInPostPreset, setLinkedInPostPreset] = useState('general');
  const [linkedInCustomSearchUrl, setLinkedInCustomSearchUrl] = useState('');

  // Proposal Modal State
  const [proposalModal, setProposalModal] = useState({
    open: false,
    mode: 'whitelist_and_send',
    lead: null,
    whitelistEntry: null,
    email: '',
    phone: '',
    whatsapp: '',
    companyName: '',
    jobTitle: '',
    authorName: '',
    sourceUrl: '',
  });
  const [proposalSending, setProposalSending] = useState(false);
  const [proposalModalError, setProposalModalError] = useState('');

  // Settings Form State
  const [templateForm, setTemplateForm] = useState({
    auto_send_proposals: false,
    cooldown_days: 7,
    default_subject: DEFAULT_PROPOSAL_SUBJECT,
    default_body: DEFAULT_PROPOSAL_BODY,
    whatsapp_body: DEFAULT_WHATSAPP_BODY,
    followup_subject: DEFAULT_FOLLOWUP_SUBJECT,
    followup_body: DEFAULT_FOLLOWUP_BODY,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [leadsRows, whitelistRows, emailRows, settingsRow] = await Promise.all([
        fetchLinkedInLeads(),
        fetchWhitelistEntries(),
        fetchOutreachEmails(),
        fetchOutreachSettings(),
      ]);
      setLeads(leadsRows);
      setWhitelist(whitelistRows);
      setEmailLogs(emailRows);
      setSettings(settingsRow);

      if (!hasResolvedInitialFilterRef.current) {
        hasResolvedInitialFilterRef.current = true;
        const pendingRows = leadsRows.filter((l) => l.review_status === 'pending_review');
        const contactableRows = pendingRows.filter(hasAnyLeadContact);
        if (contactableRows.length === 0 && pendingRows.length > 0) {
          setReviewFilter('all');
        }
      }

      if (settingsRow) {
        setTemplateForm({
          auto_send_proposals: Boolean(settingsRow.auto_send_proposals),
          cooldown_days: Number(settingsRow.cooldown_days ?? 7),
          default_subject: settingsRow.default_subject || DEFAULT_PROPOSAL_SUBJECT,
          default_body: settingsRow.default_body || DEFAULT_PROPOSAL_BODY,
          whatsapp_body: settingsRow.whatsapp_body || DEFAULT_WHATSAPP_BODY,
          followup_subject: settingsRow.followup_subject || DEFAULT_FOLLOWUP_SUBJECT,
          followup_body: settingsRow.followup_body || DEFAULT_FOLLOWUP_BODY,
        });
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load LinkedIn outreach data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const cooldownDays = Number(settings?.cooldown_days ?? 7);

  const followupDueMap = useMemo(() => {
    const map = new Map();
    for (const entry of whitelist) {
      map.set(entry.id, isFollowupDue(entry, cooldownDays));
    }
    return map;
  }, [whitelist, cooldownDays]);

  const stats = useMemo(() => {
    const pendingLeads = leads.filter((l) => l.review_status === 'pending_review');
    const pendingWithEmail = pendingLeads.filter((l) => Boolean(l.primary_email));
    const pendingWithPhone = pendingLeads.filter(hasPhoneOrWhatsapp);
    const pendingWithContact = pendingLeads.filter(hasAnyLeadContact);
    const pendingNoContact = pendingLeads.filter((l) => !hasAnyLeadContact(l));
    const whitelistedActive = whitelist.filter((w) => w.status === 'whitelisted');
    const followupDueCount = whitelistedActive.filter((w) => followupDueMap.get(w.id)?.due).length;
    const sentEmails = emailLogs.filter((e) => e.send_status === 'sent');
    const trackedJobs = whitelistedActive.reduce((sum, w) => sum + Number(w.jobs_detected_count || 0), 0);
    return {
      pendingTotal: pendingLeads.length,
      pendingWithEmail: pendingWithEmail.length,
      pendingWithPhone: pendingWithPhone.length,
      pendingWithContact: pendingWithContact.length,
      pendingNoContact: pendingNoContact.length,
      whitelistedCount: whitelistedActive.length,
      followupDueCount,
      sentCount: sentEmails.length,
      trackedJobs,
    };
  }, [leads, whitelist, emailLogs, followupDueMap]);

  const filteredLeads = useMemo(() => {
    const term = reviewSearch.trim().toLowerCase();
    return leads.filter((lead) => {
      if (reviewFilter === 'ignored') {
        if (lead.review_status !== 'ignored') return false;
      } else if (reviewFilter === 'published_to_site') {
        if (lead.review_status !== 'published_to_site') return false;
      } else {
        if (lead.review_status !== 'pending_review') return false;
        if (reviewFilter === 'has_contact' && !hasAnyLeadContact(lead)) return false;
        if (reviewFilter === 'has_email' && !lead.primary_email) return false;
        if (reviewFilter === 'has_phone' && !hasPhoneOrWhatsapp(lead)) return false;
        if (reviewFilter === 'no_contact' && hasAnyLeadContact(lead)) return false;
        if (reviewFilter === 'no_email' && Boolean(lead.primary_email)) return false;
        if (reviewFilter === 'linkedin_posts' && lead.source_kind !== 'linkedin_post') return false;
        if (reviewFilter === 'linkedin_jobs' && lead.source_kind !== 'linkedin_job') return false;
      }

      if (!term) return true;
      const haystack = [
        lead.primary_email,
        lead.primary_phone,
        lead.whatsapp_number,
        ...(Array.isArray(lead.extracted_emails) ? lead.extracted_emails : []),
        ...(Array.isArray(lead.extracted_phones) ? lead.extracted_phones : []),
        lead.company_name,
        lead.job_title,
        lead.author_name,
        lead.location,
        lead.job_description,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    });
  }, [leads, reviewFilter, reviewSearch]);

  const totalReviewPages = Math.max(1, Math.ceil(filteredLeads.length / PAGE_SIZE));
  const safeReviewPage = Math.min(reviewPage, totalReviewPages);
  const pageLeads = useMemo(() => {
    const start = (safeReviewPage - 1) * PAGE_SIZE;
    return filteredLeads.slice(start, start + PAGE_SIZE);
  }, [filteredLeads, safeReviewPage]);

  const selectedLeadSet = useMemo(() => new Set(selectedLeadIds), [selectedLeadIds]);

  const filteredWhitelist = useMemo(() => {
    const term = whitelistSearch.trim().toLowerCase();
    return whitelist.filter((entry) => {
      if (whitelistStatusFilter !== 'all' && entry.status !== whitelistStatusFilter) return false;
      if (whitelistReplyFilter === 'followup_due') {
        if (!followupDueMap.get(entry.id)?.due) return false;
      } else if (whitelistReplyFilter !== 'all') {
        if ((entry.reply_status || 'awaiting_reply') !== whitelistReplyFilter) return false;
      }
      if (!term) return true;
      return `${entry.company_name} ${entry.hr_name || ''} ${entry.email || ''} ${entry.phone_number || ''} ${entry.whatsapp_number || ''} ${entry.reply_status} ${entry.notes || ''}`
        .toLowerCase()
        .includes(term);
    });
  }, [whitelist, whitelistStatusFilter, whitelistReplyFilter, whitelistSearch, followupDueMap]);

  const filteredEmailLogs = useMemo(() => {
    if (emailChannelFilter === 'all') return emailLogs;
    return emailLogs.filter((log) => {
      if (emailChannelFilter === 'whatsapp') return log.channel === 'whatsapp';
      if (emailChannelFilter === 'gmail') {
        return log.channel !== 'whatsapp' && (log.resend_email_id === 'gmail_app' || log.resend_email_id === 'gmail_web');
      }
      if (emailChannelFilter === 'resend') {
        return log.channel !== 'whatsapp' && log.resend_email_id !== 'gmail_app' && log.resend_email_id !== 'gmail_web';
      }
      return true;
    });
  }, [emailLogs, emailChannelFilter]);

  const leadsByWhitelistId = useMemo(() => {
    const map = new Map();
    for (const lead of leads) {
      if (!lead.whitelist_id) continue;
      if (!map.has(lead.whitelist_id)) map.set(lead.whitelist_id, []);
      map.get(lead.whitelist_id).push(lead);
    }
    return map;
  }, [leads]);

  const emailsByWhitelistId = useMemo(() => {
    const map = new Map();
    for (const row of emailLogs) {
      if (!row.whitelist_id) continue;
      if (!map.has(row.whitelist_id)) map.set(row.whitelist_id, []);
      map.get(row.whitelist_id).push(row);
    }
    return map;
  }, [emailLogs]);

  const handleFetchLinkedInLeads = async (channel) => {
    if (!session?.access_token) {
      setActionError('Admin session required to fetch LinkedIn leads.');
      return;
    }
    if (channel === 'linkedin_posts' && linkedInPostPreset === 'custom' && !linkedInCustomSearchUrl.trim()) {
      setActionError('Paste a LinkedIn content search URL (past 24h) or choose another preset.');
      return;
    }
    setFetchingChannel(channel);
    setNotice('');
    setActionError('');
    try {
      const fetchOptions =
        channel === 'linkedin_posts'
          ? { preset: linkedInPostPreset, customSearchUrl: linkedInCustomSearchUrl.trim() }
          : undefined;
      const data = await fetchExternalJobsBySource(session.access_token, channel, fetchOptions);
      const fetchedJobs = Array.isArray(data?.jobs) ? data.jobs : [];
      const res = await saveFetchedLinkedInJobsAsLeads(fetchedJobs, session.access_token);

      const channelLabel = channel === 'linkedin_posts' ? 'LinkedIn Posts' : 'LinkedIn Jobs';
      const warningParts = [
        data?.linkedin_fetch_warning,
        data?.filters_applied?.apify_posts_error,
        data?.filters_applied?.apify_jobs_error,
      ].filter(Boolean);
      const errorNote = res.insertErrors > 0 ? ` (${res.insertErrors} failed to save)` : '';
      const summaryMsg = `${channelLabel}: fetched ${res.fetched}, saved ${res.savedPendingReview} for first-time review, matched ${res.matchedWhitelisted} whitelisted (${res.proposalsSent} emailed), skipped ${res.skippedDuplicates} duplicates${errorNote}.`;
      setNotice(warningParts.length > 0 ? `${summaryMsg} Note: ${warningParts.join(' | ')}` : summaryMsg);
      await loadAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not fetch LinkedIn leads.');
    } finally {
      setFetchingChannel('');
    }
  };

  const handleReextractContacts = async () => {
    const pendingLeads = leads.filter((l) => l.review_status === 'pending_review');
    if (pendingLeads.length === 0) return;
    setReextracting(true);
    setNotice('');
    setActionError('');
    try {
      const res = await reextractPendingLeadsContacts(pendingLeads);
      setNotice(
        `Scanned ${res.scanned} pending leads: updated ${res.updatedCount} leads (${res.newContactsFound} new email/phone contacts found).`,
      );
      await loadAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not re-extract contacts.');
    } finally {
      setReextracting(false);
    }
  };

  const toggleSelectLead = (leadId) => {
    setSelectedLeadIds((curr) => (curr.includes(leadId) ? curr.filter((id) => id !== leadId) : [...curr, leadId]));
  };

  const handleSelectPageLeads = () => {
    const pageIds = pageLeads.map((l) => l.id);
    setSelectedLeadIds((curr) => [...new Set([...curr, ...pageIds])]);
  };

  const handleSelectNoContactLeads = () => {
    const noContactIds = filteredLeads.filter((l) => !hasAnyLeadContact(l)).map((l) => l.id);
    setSelectedLeadIds(noContactIds);
  };

  const handleBulkIgnoreSelected = async () => {
    if (selectedLeadIds.length === 0) return;
    if (!window.confirm(`Ignore ${selectedLeadIds.length} selected lead(s) and move them out of First-Time Review?`)) {
      return;
    }
    setBulkBusy(true);
    setNotice('');
    setActionError('');
    try {
      const res = await bulkIgnoreLeads(selectedLeadIds);
      setSelectedLeadIds([]);
      setNotice(`Ignored ${res.updatedCount} lead(s).`);
      await loadAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not bulk-ignore leads.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkPublishSelected = async () => {
    const targetLeads = leads.filter((l) => selectedLeadSet.has(l.id) && !l.published_job_id);
    if (targetLeads.length === 0) return;
    if (
      !window.confirm(
        `Publish ${targetLeads.length} selected lead(s) to JobsInVizag.in? Each lead will run SEO optimization before publishing.`,
      )
    ) {
      return;
    }
    setBulkBusy(true);
    setNotice('');
    setActionError('');
    try {
      const res = await bulkPublishLeadsToSite(session?.access_token, targetLeads, {
        status: 'published',
        runSeo: true,
      });
      setSelectedLeadIds([]);
      setNotice(
        `Published ${res.published} lead(s) to JobsInVizag.in${res.failed > 0 ? ` (${res.failed} failed)` : ''}.`,
      );
      if (res.errors.length > 0) {
        setActionError(res.errors.slice(0, 3).join(' | '));
      }
      await loadAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not bulk-publish leads.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleSaveLeadEdits = async (leadId, fields) => {
    setBusyLeadId(leadId);
    setNotice('');
    setActionError('');
    try {
      const updated = await updateLinkedInLeadFields(leadId, fields);
      setLeads((curr) => curr.map((l) => (l.id === updated.id ? updated : l)));
      setNotice(`Saved edits for "${updated.job_title}" (${updated.company_name}).`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save edits.');
    } finally {
      setBusyLeadId('');
    }
  };

  const openProposalModalForLead = (lead) => {
    setProposalModalError('');
    setProposalModal({
      open: true,
      mode: 'whitelist_and_send',
      lead,
      whitelistEntry: null,
      email: lead.primary_email || '',
      phone: lead.primary_phone || '',
      whatsapp: lead.whatsapp_number || '',
      companyName: lead.company_name || '',
      jobTitle: lead.job_title || '',
      authorName: lead.author_name || '',
      sourceUrl: lead.source_url || '',
    });
  };

  const openFollowupModalForWhitelist = (entry) => {
    const tracked = leadsByWhitelistId.get(entry.id) || [];
    const latestLead = tracked[0] || null;
    setProposalModalError('');
    setProposalModal({
      open: true,
      mode: 'manual',
      lead: latestLead,
      whitelistEntry: entry,
      email: entry.email || '',
      phone: entry.phone_number || latestLead?.primary_phone || '',
      whatsapp: entry.whatsapp_number || latestLead?.whatsapp_number || '',
      companyName: entry.company_name || '',
      jobTitle: latestLead?.job_title || 'your latest hiring update',
      authorName: entry.hr_name || latestLead?.author_name || '',
      sourceUrl: latestLead?.source_url || '',
    });
  };

  const handleSendProposalSubmit = async ({
    toEmail,
    companyName,
    hrName,
    phoneNumber,
    whatsappNumber,
    subject,
    body,
  }) => {
    setProposalSending(true);
    setProposalModalError('');
    setNotice('');
    setActionError('');
    try {
      const res = await sendLinkedInProposal(session?.access_token, {
        action: proposalModal.mode === 'manual' ? 'manual' : 'whitelist_and_send',
        lead_id: proposalModal.lead?.id || null,
        whitelist_id: proposalModal.whitelistEntry?.id || null,
        to_email: toEmail,
        company_name: companyName,
        job_title: proposalModal.jobTitle,
        author_name: hrName || proposalModal.authorName,
        phone_number: phoneNumber || proposalModal.phone || null,
        whatsapp_number: whatsappNumber || proposalModal.whatsapp || null,
        source_url: proposalModal.sourceUrl,
        custom_subject: subject,
        custom_body: body,
        bypass_cooldown: true,
      });
      setProposalModal((prev) => ({ ...prev, open: false }));
      setNotice(
        res?.skipped_cooldown
          ? `Saved ${companyName}, skipped email due to cooldown.`
          : `Mail sent from kiran@jobsinvizag.in to ${toEmail} (${companyName})!`,
      );
      await loadAll();
    } catch (err) {
      setProposalModalError(err instanceof Error ? err.message : 'Could not send proposal email.');
    } finally {
      setProposalSending(false);
    }
  };

  const handleGmailOutreachLog = async ({
    lead,
    whitelistEntry = null,
    toEmail,
    companyName,
    hrName,
    phoneNumber,
    whatsappNumber,
    subject,
    body,
    channel,
  }) => {
    try {
      await recordManualGmailOutreach({
        lead,
        whitelistEntry,
        toEmail,
        companyName,
        hrName,
        phoneNumber,
        whatsappNumber,
        subject,
        body,
        channel,
      });
      setProposalModal((prev) => ({ ...prev, open: false }));
      setNotice(`Opened Gmail for ${toEmail} (${companyName}) and saved contact to your tracker.`);
      window.setTimeout(() => {
        void loadAll();
      }, 350);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Opened Gmail, but failed logging contact.');
    }
  };

  const handleWhatsAppOutreachLog = async ({
    lead,
    whitelistEntry = null,
    toPhone,
    email = '',
    companyName,
    hrName,
    phoneNumber,
    whatsappNumber,
    messageText,
  }) => {
    try {
      await recordManualWhatsAppOutreach({
        lead,
        whitelistEntry,
        toPhone,
        email,
        companyName,
        hrName,
        phoneNumber,
        whatsappNumber,
        messageText,
      });
      setProposalModal((prev) => ({ ...prev, open: false }));
      setNotice(`Opened WhatsApp for ${toPhone} (${companyName}) and logged outreach in your tracker.`);
      window.setTimeout(() => {
        void loadAll();
      }, 350);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Opened WhatsApp, but failed logging outreach.');
    }
  };

  const handleSaveContactOnly = async (lead) => {
    setBusyLeadId(lead.id);
    setNotice('');
    setActionError('');
    try {
      await whitelistLeadDirectly(lead, {
        email: lead.primary_email,
        companyName: lead.company_name,
        hrName: lead.author_name,
        phone: lead.primary_phone,
        whatsappNumber: lead.whatsapp_number,
      });
      setNotice(
        `Saved contact: ${lead.company_name}${lead.author_name ? ` (${lead.author_name})` : ''} for future reference.`,
      );
      await loadAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save contact.');
    } finally {
      setBusyLeadId('');
    }
  };

  const handleExportContactsCsv = () => {
    const csvEscape = (v) => {
      const s = String(v ?? '');
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const headers = [
      'Company Name',
      'HR Name',
      'Mail ID',
      'Phone Number',
      'WhatsApp Number',
      'Status',
      'Reply Status',
      'Jobs Tracked',
      'Proposals Sent',
      'Last Job Detected',
    ];
    const rows = filteredWhitelist.map((w) =>
      [
        w.company_name,
        w.hr_name || '',
        w.email || '',
        w.phone_number || '',
        w.whatsapp_number || '',
        w.status,
        w.reply_status,
        w.jobs_detected_count || 0,
        w.proposals_sent_count || 0,
        w.last_job_detected_at || '',
      ]
        .map(csvEscape)
        .join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `linkedin-hr-contacts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePublishLeadToSite = async (lead) => {
    setBusyLeadId(lead.id);
    setNotice('');
    setActionError('');
    try {
      const { savedJob } = await publishLeadToSite(session?.access_token, lead, {
        status: 'published',
        runSeo: true,
      });
      setNotice(`Published "${savedJob.title}" to JobsInVizag.in (slug: ${savedJob.slug}).`);
      await loadAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not publish lead to site.');
    } finally {
      setBusyLeadId('');
    }
  };

  const handleIgnoreOrBlock = async (lead, block) => {
    if (block) {
      const ok = window.confirm(
        `Block "${lead.company_name}"${lead.primary_email ? ` (${lead.primary_email})` : ''}? Future LinkedIn jobs from them will be auto-ignored.`,
      );
      if (!ok) return;
    }
    setBusyLeadId(lead.id);
    setNotice('');
    setActionError('');
    try {
      await ignoreOrBlockLead(lead, {
        block,
        email: lead.primary_email,
        companyName: lead.company_name,
      });
      setNotice(block ? `Blocked ${lead.company_name} from outreach.` : `Ignored post "${lead.job_title}".`);
      await loadAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update lead.');
    } finally {
      setBusyLeadId('');
    }
  };

  const handleWhitelistPatch = async (entryId, patch, successMsg) => {
    setBusyWhitelistId(entryId);
    setNotice('');
    setActionError('');
    try {
      const updated = await updateWhitelistEntry(entryId, patch);
      setWhitelist((curr) => curr.map((w) => (w.id === updated.id ? updated : w)));
      if (successMsg) setNotice(successMsg);
      return updated;
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update company.');
      return null;
    } finally {
      setBusyWhitelistId('');
    }
  };

  const openEditWhitelist = (entry) => {
    if (editingWhitelistId === entry.id) {
      setEditingWhitelistId('');
      return;
    }
    setEditingWhitelistId(entry.id);
    setWhitelistEditForm({
      company_name: entry.company_name || '',
      hr_name: entry.hr_name || '',
      email: entry.email || '',
      phone_number: entry.phone_number || '',
      whatsapp_number: entry.whatsapp_number || '',
      notes: entry.notes || '',
    });
  };

  const handleSaveWhitelistEdit = async (event, entry) => {
    event.preventDefault();
    const updated = await handleWhitelistPatch(
      entry.id,
      {
        company_name: whitelistEditForm.company_name,
        hr_name: whitelistEditForm.hr_name,
        email: whitelistEditForm.email,
        phone_number: whitelistEditForm.phone_number,
        whatsapp_number: whitelistEditForm.whatsapp_number,
        notes: whitelistEditForm.notes,
      },
      `Saved contact details & notes for ${whitelistEditForm.company_name || entry.company_name}.`,
    );
    if (updated) {
      setEditingWhitelistId('');
    }
  };

  const handleSaveSettings = async (event) => {
    event.preventDefault();
    setSavingSettings(true);
    setNotice('');
    setActionError('');
    try {
      const updated = await saveOutreachSettings(templateForm);
      setSettings(updated);
      setNotice('Saved proposal email templates & cooldown settings.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <AdminShell
      title="LinkedIn Leads & Proposal Outreach"
      description="Separate emails, company names & job descriptions before publishing. Review once, whitelist companies, send proposals from kiran@jobsinvizag.in, and track new jobs."
    >
      <SEO
        title="LinkedIn Outreach & Leads | Vizag Jobs Admin"
        description="Review LinkedIn job leads, whitelist recruiters, send proposals from kiran@jobsinvizag.in, and track new company openings."
        canonical="/admin/linkedin-outreach"
      />

      {/* KPI Summary Cards */}
      <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-2xl border border-blue-200 bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">First-Time Review</p>
          <p className="mt-1 text-2xl font-black text-blue-700">{stats.pendingTotal}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Contactable Leads</p>
          <p className="mt-1 text-2xl font-black text-emerald-700">{stats.pendingWithContact}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {stats.pendingWithEmail} mail · {stats.pendingWithPhone} phone/WA
          </p>
        </div>
        <div className="rounded-2xl border border-cyan-200 bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Whitelisted</p>
          <p className="mt-1 text-2xl font-black text-cyan-700">{stats.whitelistedCount}</p>
          {stats.followupDueCount > 0 ? (
            <p className="mt-0.5 text-[11px] font-semibold text-amber-700">
              {stats.followupDueCount} follow-up due
            </p>
          ) : null}
        </div>
        <div className="rounded-2xl border border-indigo-200 bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Tracked Jobs</p>
          <p className="mt-1 text-2xl font-black text-indigo-700">{stats.trackedJobs}</p>
        </div>
        <div className="col-span-2 rounded-2xl border border-violet-200 bg-white p-3.5 shadow-sm sm:col-span-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Proposals Sent</p>
          <p className="mt-1 text-2xl font-black text-violet-700">{stats.sentCount}</p>
        </div>
      </section>

      {/* Fetch & Preset Bar */}
      <section className="mb-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900">Fetch New LinkedIn Leads (Manual Send Mail Mode)</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Extracts Mail IDs, Phone/WhatsApp numbers, HR names, company names &amp; job descriptions for reference.
              No automatic emails are sent—click <strong>Send in Gmail</strong> or <strong>Send WhatsApp</strong> whenever you want to reach out.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
            <div className="w-full sm:w-52">
              <label htmlFor="outreach-linkedin-preset" className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Posts Preset
              </label>
              <select
                id="outreach-linkedin-preset"
                value={linkedInPostPreset}
                onChange={(e) => setLinkedInPostPreset(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-semibold text-slate-800 outline-none focus:border-cyan-500 sm:text-xs"
              >
                {LINKEDIN_POST_PRESET_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <button
                type="button"
                disabled={Boolean(fetchingChannel)}
                onClick={() => handleFetchLinkedInLeads('linkedin_posts')}
                className="min-h-11 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-indigo-700 disabled:opacity-50 sm:px-4"
              >
                {fetchingChannel === 'linkedin_posts' ? 'Fetching Posts…' : 'Fetch LinkedIn Posts'}
              </button>
              <button
                type="button"
                disabled={Boolean(fetchingChannel)}
                onClick={() => handleFetchLinkedInLeads('linkedin_jobs')}
                className="min-h-11 rounded-xl bg-sky-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-sky-700 disabled:opacity-50 sm:px-4"
              >
                {fetchingChannel === 'linkedin_jobs' ? 'Fetching Jobs…' : 'Fetch LinkedIn Jobs'}
              </button>
            </div>
          </div>
        </div>

        {linkedInPostPreset === 'custom' ? (
          <div className="mt-3">
            <label htmlFor="outreach-custom-linkedin-url" className="block text-xs font-semibold text-slate-700">
              Custom LinkedIn Content Search URL (past 24h filter recommended)
            </label>
            <input
              id="outreach-custom-linkedin-url"
              type="url"
              value={linkedInCustomSearchUrl}
              onChange={(e) => setLinkedInCustomSearchUrl(e.target.value)}
              placeholder="https://www.linkedin.com/search/results/content/?keywords=..."
              className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100 sm:text-sm"
            />
          </div>
        ) : null}
      </section>

      {loadError ? (
        <p role="alert" className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {loadError}
        </p>
      ) : null}
      {actionError ? (
        <p role="alert" className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {actionError}
        </p>
      ) : null}
      {notice ? (
        <p role="status" aria-live="polite" className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </p>
      ) : null}

      {/* Primary Navigation Tabs */}
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1 sm:flex-wrap" role="tablist" aria-label="LinkedIn outreach sections">
        {[
          { id: 'review', label: `First-Time Review (${stats.pendingTotal})` },
          {
            id: 'whitelist',
            label: `Saved HR Contacts & Tracker (${stats.whitelistedCount})${
              stats.followupDueCount > 0 ? ` · ${stats.followupDueCount} Due` : ''
            }`,
          },
          { id: 'emails', label: `Sent Mails & Templates (${emailLogs.length})` },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-11 shrink-0 whitespace-nowrap rounded-2xl border px-4 py-2 text-xs font-bold transition ${
                active
                  ? 'border-cyan-600 bg-cyan-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center">
          <LoadingSpinner label="Loading LinkedIn leads & outreach tracker..." />
        </div>
      ) : null}

      {/* TAB 1: FIRST-TIME REVIEW QUEUE */}
      {!loading && activeTab === 'review' ? (
        <section>
          <div className="mb-4 flex flex-col gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap">
                {[
                  { id: 'has_contact', label: `Ready to Contact (${stats.pendingWithContact})` },
                  { id: 'has_email', label: `Has Mail (${stats.pendingWithEmail})` },
                  { id: 'has_phone', label: `Phone / WA (${stats.pendingWithPhone})` },
                  { id: 'all', label: `All Pending (${stats.pendingTotal})` },
                  { id: 'no_contact', label: `No Contact (${stats.pendingNoContact})` },
                  { id: 'no_email', label: 'No Mail ID' },
                  { id: 'linkedin_posts', label: 'Posts' },
                  { id: 'linkedin_jobs', label: 'Jobs' },
                  { id: 'published_to_site', label: 'Published' },
                  { id: 'ignored', label: 'Ignored / Blocked' },
                ].map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => {
                      setReviewFilter(pill.id);
                      setReviewPage(1);
                      setSelectedLeadIds([]);
                    }}
                    className={`min-h-11 shrink-0 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      reviewFilter === pill.id
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
                <div className="w-full sm:w-64">
                  <label htmlFor="review-search-input" className="block text-xs font-semibold text-slate-700">
                    Search leads
                  </label>
                  <input
                    id="review-search-input"
                    type="search"
                    value={reviewSearch}
                    onChange={(e) => {
                      setReviewSearch(e.target.value);
                      setReviewPage(1);
                    }}
                    placeholder="Email, company, role, keyword..."
                    className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100 sm:text-sm"
                  />
                </div>
                <button
                  type="button"
                  disabled={reextracting || stats.pendingTotal === 0}
                  onClick={handleReextractContacts}
                  className="min-h-11 w-full rounded-xl border border-cyan-300 bg-cyan-50 px-3.5 py-2 text-xs font-bold text-cyan-900 hover:bg-cyan-100 disabled:opacity-40 sm:w-auto"
                >
                  {reextracting ? 'Re-extracting…' : 'Re-extract Contacts'}
                </button>
              </div>
            </div>

            {filteredLeads.length > 0 && reviewFilter !== 'ignored' && reviewFilter !== 'published_to_site' ? (
              <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={handleSelectPageLeads}
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 sm:min-h-9 sm:rounded-lg sm:px-2.5 sm:py-1"
                  >
                    Select Page ({pageLeads.length})
                  </button>
                  {stats.pendingNoContact > 0 ? (
                    <button
                      type="button"
                      onClick={handleSelectNoContactLeads}
                      className="min-h-11 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100 sm:min-h-9 sm:rounded-lg sm:px-2.5 sm:py-1"
                    >
                      Select No-Contact ({filteredLeads.filter((l) => !hasAnyLeadContact(l)).length})
                    </button>
                  ) : null}
                  {selectedLeadIds.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setSelectedLeadIds([])}
                      className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-100 sm:min-h-9 sm:rounded-lg sm:px-2.5 sm:py-1"
                    >
                      Clear ({selectedLeadIds.length})
                    </button>
                  ) : null}
                </div>

                {selectedLeadIds.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                    <span className="col-span-2 text-xs font-bold text-slate-700 sm:col-span-1">{selectedLeadIds.length} selected</span>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={handleBulkPublishSelected}
                      className="min-h-11 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 sm:min-h-9 sm:rounded-lg sm:py-1.5"
                    >
                      {bulkBusy ? 'Working…' : 'Publish Selected'}
                    </button>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={handleBulkIgnoreSelected}
                      className="min-h-11 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50 sm:min-h-9 sm:rounded-lg sm:py-1.5"
                    >
                      {bulkBusy ? 'Working…' : 'Ignore Selected'}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {pageLeads.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
              No LinkedIn leads match this filter yet. Try switching to <strong>All Pending ({stats.pendingTotal})</strong>{' '}
              or click <strong>Fetch LinkedIn Posts</strong>.
            </div>
          ) : (
            <ul className="space-y-4">
              {pageLeads.map((lead) => (
                <LinkedInLeadReviewCard
                  key={lead.id}
                  lead={lead}
                  settings={settings}
                  busy={busyLeadId === lead.id || bulkBusy}
                  selected={selectedLeadSet.has(lead.id)}
                  onToggleSelect={toggleSelectLead}
                  onSaveEdits={handleSaveLeadEdits}
                  onOpenProposalModal={openProposalModalForLead}
                  onQuickGmail={handleGmailOutreachLog}
                  onQuickWhatsApp={handleWhatsAppOutreachLog}
                  onSaveContactOnly={handleSaveContactOnly}
                  onPublishToSite={handlePublishLeadToSite}
                  onIgnore={(item) => handleIgnoreOrBlock(item, false)}
                  onBlock={(item) => handleIgnoreOrBlock(item, true)}
                />
              ))}
            </ul>
          )}

          {totalReviewPages > 1 ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-700">
              <span>
                Page {safeReviewPage} of {totalReviewPages} ({filteredLeads.length} leads)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={safeReviewPage <= 1}
                  onClick={() => setReviewPage((p) => Math.max(1, p - 1))}
                  className="min-h-11 rounded-xl border border-slate-300 px-4 py-2 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={safeReviewPage >= totalReviewPages}
                  onClick={() => setReviewPage((p) => Math.min(totalReviewPages, p + 1))}
                  className="min-h-11 rounded-xl border border-slate-300 px-4 py-2 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* TAB 2: WHITELISTED COMPANIES & TRACKED JOBS */}
      {!loading && activeTab === 'whitelist' ? (
        <section>
          <div className="mb-4 flex flex-col gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap">
                {[
                  { id: 'whitelisted', label: 'Whitelisted' },
                  { id: 'paused', label: 'Paused' },
                  { id: 'blocked', label: 'Blocked' },
                  { id: 'all', label: 'All' },
                ].map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setWhitelistStatusFilter(pill.id)}
                    className={`min-h-11 shrink-0 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                      whitelistStatusFilter === pill.id
                        ? 'border-cyan-600 bg-cyan-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setWhitelistStatusFilter('whitelisted');
                    setWhitelistReplyFilter((curr) => (curr === 'followup_due' ? 'all' : 'followup_due'));
                  }}
                  className={`min-h-11 shrink-0 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-bold ${
                    whitelistReplyFilter === 'followup_due'
                      ? 'border-amber-600 bg-amber-600 text-white'
                      : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  }`}
                >
                  Follow-up Due ({stats.followupDueCount})
                </button>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
                <div className="w-full sm:w-auto">
                  <label htmlFor="whitelist-reply-filter" className="block text-xs font-semibold text-slate-700">
                    Reply Filter
                  </label>
                  <select
                    id="whitelist-reply-filter"
                    value={whitelistReplyFilter}
                    onChange={(e) => setWhitelistReplyFilter(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-semibold text-slate-800 sm:w-auto sm:text-xs"
                  >
                    <option value="all">All Reply States</option>
                    <option value="followup_due">Follow-up Due Only ({stats.followupDueCount})</option>
                    {REPLY_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-full sm:w-64">
                  <label htmlFor="whitelist-search-input" className="block text-xs font-semibold text-slate-700">
                    Search company, HR, mail or phone
                  </label>
                  <input
                    id="whitelist-search-input"
                    type="search"
                    value={whitelistSearch}
                    onChange={(e) => setWhitelistSearch(e.target.value)}
                    placeholder="Company, HR, email, mobile..."
                    className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100 sm:text-sm"
                  />
                </div>
                <button
                  type="button"
                  disabled={filteredWhitelist.length === 0}
                  onClick={handleExportContactsCsv}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-40 sm:w-auto"
                >
                  Export Contacts CSV
                </button>
              </div>
            </div>
          </div>

          {filteredWhitelist.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
              No companies match these filters yet. Whitelist a lead from the <strong>First-Time Review</strong> tab or clear your reply filter.
            </div>
          ) : (
            <ul className="space-y-3">
              {filteredWhitelist.map((entry) => {
                const trackedJobs = leadsByWhitelistId.get(entry.id) || [];
                const sentHistory = emailsByWhitelistId.get(entry.id) || [];
                const isExpanded = expandedWhitelistId === entry.id;
                const isEditing = editingWhitelistId === entry.id;
                const inCooldown = isWithinCooldown(entry.last_proposal_sent_at, cooldownDays);
                const followupState = followupDueMap.get(entry.id);
                const isBusy = busyWhitelistId === entry.id;

                return (
                  <li key={entry.id} className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-black text-slate-950">{entry.company_name}</h3>
                          {entry.hr_name ? (
                            <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800">
                              HR: {entry.hr_name}
                            </span>
                          ) : null}
                          {entry.email ? (
                            <span className="max-w-full break-all rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-900">
                              {entry.email}
                            </span>
                          ) : null}
                          {entry.phone_number ? (
                            <a
                              href={`tel:${entry.phone_number}`}
                              className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-900 hover:underline"
                            >
                              📞 {entry.phone_number}
                            </a>
                          ) : null}
                          {entry.whatsapp_number ? (
                            <a
                              href={formatWhatsAppHref(entry.whatsapp_number) || '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-900 hover:underline"
                            >
                              WA: {entry.whatsapp_number} ↗
                            </a>
                          ) : null}
                          {followupState?.due ? (
                            <span className="rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                              {FOLLOWUP_REASON_LABEL[followupState.reason] || 'Follow-up due'}
                            </span>
                          ) : null}
                          {inCooldown ? (
                            <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                              {cooldownDays}d Cooldown Active
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                          <span>
                            Jobs tracked: <strong className="text-slate-900">{entry.jobs_detected_count || trackedJobs.length}</strong>
                          </span>
                          <span>
                            Proposals sent: <strong className="text-slate-900">{entry.proposals_sent_count || 0}</strong>
                          </span>
                          <span>Last job: {formatDateTime(entry.last_job_detected_at)}</span>
                          <span>Last emailed: {formatDateTime(entry.last_proposal_sent_at)}</span>
                        </div>
                        {entry.notes ? (
                          <p className="mt-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700">
                            <strong className="text-slate-900">Notes:</strong> {entry.notes}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-col gap-2 lg:items-end">
                        <select
                          aria-label={`Reply status for ${entry.company_name}`}
                          value={entry.reply_status || 'awaiting_reply'}
                          disabled={isBusy}
                          onChange={(e) =>
                            handleWhitelistPatch(
                              entry.id,
                              { reply_status: e.target.value },
                              `Updated reply status for ${entry.company_name}.`,
                            )
                          }
                          className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-semibold text-slate-800 sm:w-auto sm:text-xs"
                        >
                          {REPLY_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>

                        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                        {entry.status === 'whitelisted' ? (
                          <>
                            {entry.email ? (
                              <a
                                href={
                                  buildProposalMailUrls({
                                    toEmail: entry.email,
                                    subject: renderProposalTemplate(
                                      settings?.default_subject || DEFAULT_PROPOSAL_SUBJECT,
                                      {
                                        company_name: entry.company_name,
                                        job_title: trackedJobs[0]?.job_title || 'your latest hiring update',
                                        author_name: entry.hr_name || trackedJobs[0]?.author_name,
                                      },
                                    ),
                                    bodyText: renderProposalTemplate(
                                      settings?.default_body || DEFAULT_PROPOSAL_BODY,
                                      {
                                        company_name: entry.company_name,
                                        job_title: trackedJobs[0]?.job_title || 'your latest hiring update',
                                        author_name: entry.hr_name || trackedJobs[0]?.author_name,
                                      },
                                    ),
                                  }).mailtoUrl
                                }
                                onClick={() => {
                                  const latestJob = trackedJobs[0] || null;
                                  const vars = {
                                    company_name: entry.company_name,
                                    job_title: latestJob?.job_title || 'your latest hiring update',
                                    author_name: entry.hr_name || latestJob?.author_name,
                                  };
                                  handleGmailOutreachLog({
                                    lead: latestJob,
                                    whitelistEntry: entry,
                                    toEmail: entry.email,
                                    companyName: entry.company_name,
                                    hrName: entry.hr_name,
                                    phoneNumber: entry.phone_number,
                                    whatsappNumber: entry.whatsapp_number,
                                    subject: renderProposalTemplate(
                                      settings?.default_subject || DEFAULT_PROPOSAL_SUBJECT,
                                      vars,
                                    ),
                                    body: renderProposalTemplate(
                                      settings?.default_body || DEFAULT_PROPOSAL_BODY,
                                      vars,
                                    ),
                                    channel: 'gmail_app',
                                  });
                                }}
                                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-rose-600 px-3.5 py-2 text-center text-xs font-bold text-white hover:bg-rose-700"
                              >
                                Gmail ↗
                              </a>
                            ) : null}
                            {(() => {
                              const targetPhone = entry.whatsapp_number || entry.phone_number;
                              if (!targetPhone) return null;
                              const latestJob = trackedJobs[0] || null;
                              const waMessage = renderProposalTemplate(
                                settings?.whatsapp_body || DEFAULT_WHATSAPP_BODY,
                                {
                                  company_name: entry.company_name,
                                  job_title: latestJob?.job_title || 'your latest hiring update',
                                  author_name: entry.hr_name || latestJob?.author_name,
                                },
                              );
                              const waHref = buildWhatsAppComposeUrl({
                                phone: targetPhone,
                                messageText: waMessage,
                              });
                              if (!waHref) return null;
                              return (
                                <a
                                  href={waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() =>
                                    handleWhatsAppOutreachLog({
                                      lead: latestJob,
                                      whitelistEntry: entry,
                                      toPhone: targetPhone,
                                      email: entry.email || '',
                                      companyName: entry.company_name,
                                      hrName: entry.hr_name,
                                      phoneNumber: entry.phone_number,
                                      whatsappNumber: entry.whatsapp_number,
                                      messageText: waMessage,
                                    })
                                  }
                                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#25D366] px-3.5 py-2 text-center text-xs font-bold text-slate-950 hover:bg-[#1ebe5d]"
                                >
                                  Send WhatsApp ↗
                                </a>
                              );
                            })()}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openFollowupModalForWhitelist(entry)}
                              className="min-h-11 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              Preview / Send
                            </button>
                          </>
                        ) : null}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleWhitelistPatch(
                              entry.id,
                              { status: entry.status === 'whitelisted' ? 'paused' : 'whitelisted' },
                              `${entry.company_name} marked as ${entry.status === 'whitelisted' ? 'paused' : 'whitelisted'}.`,
                            )
                          }
                          className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {entry.status === 'whitelisted' ? 'Pause' : 'Whitelist'}
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditWhitelist(entry)}
                          className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {isEditing ? 'Cancel Edit' : 'Edit / Notes'}
                        </button>

                        <button
                          type="button"
                          onClick={() => setExpandedWhitelistId(isExpanded ? '' : entry.id)}
                          className="col-span-2 min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 sm:col-span-1"
                        >
                          {isExpanded ? 'Hide Tracker' : `History (${trackedJobs.length} jobs · ${sentHistory.length} mails)`}
                        </button>
                        </div>
                      </div>
                    </div>

                    {isEditing ? (
                      <form
                        onSubmit={(e) => handleSaveWhitelistEdit(e, entry)}
                        className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-3"
                      >
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Company Name
                          </label>
                          <input
                            type="text"
                            required
                            value={whitelistEditForm.company_name}
                            onChange={(e) => setWhitelistEditForm((f) => ({ ...f, company_name: e.target.value }))}
                            className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-base sm:h-10 sm:text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            HR / Contact Name
                          </label>
                          <input
                            type="text"
                            value={whitelistEditForm.hr_name}
                            onChange={(e) => setWhitelistEditForm((f) => ({ ...f, hr_name: e.target.value }))}
                            className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-base sm:h-10 sm:text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Email ID
                          </label>
                          <input
                            type="email"
                            value={whitelistEditForm.email}
                            onChange={(e) => setWhitelistEditForm((f) => ({ ...f, email: e.target.value }))}
                            className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-base sm:h-10 sm:text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Phone Number
                          </label>
                          <input
                            type="tel"
                            value={whitelistEditForm.phone_number}
                            onChange={(e) => setWhitelistEditForm((f) => ({ ...f, phone_number: e.target.value }))}
                            className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-base sm:h-10 sm:text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            WhatsApp Number
                          </label>
                          <input
                            type="tel"
                            value={whitelistEditForm.whatsapp_number}
                            onChange={(e) => setWhitelistEditForm((f) => ({ ...f, whatsapp_number: e.target.value }))}
                            className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-base sm:h-10 sm:text-xs"
                          />
                        </div>
                        <div className="sm:col-span-2 lg:col-span-3">
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Recruiter / Outreach Notes
                          </label>
                          <textarea
                            rows={2}
                            value={whitelistEditForm.notes}
                            onChange={(e) => setWhitelistEditForm((f) => ({ ...f, notes: e.target.value }))}
                            placeholder="Call outcome, preferred hiring channel, follow-up reminder..."
                            className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-base sm:p-2.5 sm:text-xs"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:col-span-2 sm:flex sm:flex-wrap lg:col-span-3">
                          <button
                            type="submit"
                            disabled={isBusy}
                            className="min-h-11 rounded-xl bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-700 disabled:opacity-50"
                          >
                            Save Contact &amp; Notes
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingWhitelistId('')}
                            className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : null}

                    {isExpanded ? (
                      <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-2">
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Tracked LinkedIn Jobs ({trackedJobs.length})
                          </h4>
                          {trackedJobs.length === 0 ? (
                            <p className="mt-2 text-xs text-slate-500">No linked job posts recorded yet.</p>
                          ) : (
                            <ul className="mt-2 space-y-2">
                              {trackedJobs.map((job) => (
                                <li key={job.id} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-bold text-slate-900">{job.job_title}</span>
                                    <span className="text-[11px] text-slate-500">{formatDateTime(job.fetched_at)}</span>
                                  </div>
                                  <div className="mt-1 flex flex-wrap gap-3">
                                    {job.source_url ? (
                                      <a
                                        href={job.source_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="font-semibold text-cyan-700 hover:underline"
                                      >
                                        View Post ↗
                                      </a>
                                    ) : null}
                                    {!job.published_job_id ? (
                                      <button
                                        type="button"
                                        onClick={() => handlePublishLeadToSite(job)}
                                        className="font-semibold text-blue-700 hover:underline"
                                      >
                                        Publish to Site
                                      </button>
                                    ) : (
                                      <span className="font-semibold text-emerald-700">Published ✓</span>
                                    )}
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Proposal Email Log ({sentHistory.length})
                          </h4>
                          {sentHistory.length === 0 ? (
                            <p className="mt-2 text-xs text-slate-500">No emails sent yet.</p>
                          ) : (
                            <ul className="mt-2 space-y-2">
                              {sentHistory.map((mail) => (
                                <li key={mail.id} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span
                                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                        mail.send_status === 'sent'
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : mail.send_status === 'failed'
                                            ? 'bg-rose-100 text-rose-800'
                                            : 'bg-amber-100 text-amber-800'
                                      }`}
                                    >
                                      {mail.send_status}
                                    </span>
                                    <span className="text-[11px] text-slate-500">{formatDateTime(mail.sent_at)}</span>
                                  </div>
                                  <p className="mt-1 font-semibold text-slate-900">{mail.subject}</p>
                                  {mail.error_message ? (
                                    <p className="mt-1 text-[11px] text-rose-700">{mail.error_message}</p>
                                  ) : null}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      {/* TAB 3: SENT PROPOSALS & TEMPLATE SETTINGS */}
      {!loading && activeTab === 'emails' ? (
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="text-base font-black text-slate-950">Recent Outreach Activity</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Proposals, manual Gmail outreach, and WhatsApp messages logged from <strong>kiran@jobsinvizag.in</strong>.
            </p>

            <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap">
              {[
                { id: 'all', label: `All (${emailLogs.length})` },
                { id: 'resend', label: 'Resend Server' },
                { id: 'gmail', label: 'Manual Gmail' },
                { id: 'whatsapp', label: 'WhatsApp' },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setEmailChannelFilter(pill.id)}
                  className={`min-h-11 shrink-0 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold sm:min-h-9 sm:rounded-lg sm:px-2.5 sm:py-1 ${
                    emailChannelFilter === pill.id
                      ? 'border-cyan-600 bg-cyan-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {filteredEmailLogs.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                No outreach messages match this filter yet.
              </p>
            ) : (
              <ul className="mt-4 max-h-[640px] space-y-2.5 overflow-y-auto pr-1">
                {filteredEmailLogs.map((log) => {
                  const providerBadge =
                    log.channel === 'whatsapp'
                      ? { label: 'WhatsApp', cls: 'bg-[#25D366]/20 text-emerald-900' }
                      : log.resend_email_id === 'gmail_app'
                        ? { label: 'Gmail App', cls: 'bg-rose-100 text-rose-800' }
                        : log.resend_email_id === 'gmail_web'
                          ? { label: 'Gmail Web', cls: 'bg-rose-100 text-rose-800' }
                          : { label: 'Resend', cls: 'bg-cyan-100 text-cyan-900' };

                  return (
                    <li key={log.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              log.send_status === 'sent'
                                ? 'bg-emerald-100 text-emerald-800'
                                : log.send_status === 'failed'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {log.send_status}
                          </span>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${providerBadge.cls}`}>
                            {providerBadge.label}
                          </span>
                          <span className="break-words font-bold text-slate-900">
                            {log.whitelist?.company_name || log.to_phone || log.to_email}
                          </span>
                          <span className="break-all text-slate-500">
                            → {log.channel === 'whatsapp' ? log.to_phone || log.to_email : log.to_email}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500">{formatDateTime(log.sent_at)}</span>
                      </div>
                      <p className="mt-1.5 break-words font-semibold text-slate-800">{log.subject}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">Trigger: {log.trigger_type}</p>
                      {log.error_message ? (
                        <p className="mt-1 break-words text-[11px] text-rose-700">{log.error_message}</p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <form onSubmit={handleSaveSettings} className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="text-base font-black text-slate-950">Proposal Templates &amp; Cooldown</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Placeholders: <code>{'{{author_name}}'}</code>, <code>{'{{company_name}}'}</code>,{' '}
              <code>{'{{job_title}}'}</code>, <code>{'{{post_url}}'}</code>.
            </p>

            <div className="mt-4 space-y-4">
              <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
                <input
                  type="checkbox"
                  checked={Boolean(templateForm.auto_send_proposals)}
                  onChange={(e) =>
                    setTemplateForm((f) => ({ ...f, auto_send_proposals: e.target.checked }))
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-cyan-600"
                />
                <span>
                  <strong className="block text-slate-950">
                    Auto-send follow-up emails on future jobs from whitelisted companies
                  </strong>
                  Leave unchecked (recommended) so emails are sent only when you click{' '}
                  <strong>Send Mail</strong>.
                </span>
              </label>

              <div>
                <label className="block text-xs font-semibold text-slate-700" htmlFor="cooldown-days">
                  Auto-Follow-Up Cooldown (days)
                </label>
                <input
                  id="cooldown-days"
                  type="number"
                  min={0}
                  max={90}
                  value={templateForm.cooldown_days}
                  onChange={(e) =>
                    setTemplateForm((f) => ({ ...f, cooldown_days: Number(e.target.value) || 0 }))
                  }
                  className="mt-1 h-11 w-32 rounded-xl border border-slate-300 px-3 text-base sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700" htmlFor="default-subject">
                  First-Time Proposal Subject
                </label>
                <input
                  id="default-subject"
                  type="text"
                  required
                  value={templateForm.default_subject}
                  onChange={(e) => setTemplateForm((f) => ({ ...f, default_subject: e.target.value }))}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-base sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700" htmlFor="default-body">
                  First-Time Proposal Body
                </label>
                <textarea
                  id="default-body"
                  rows={7}
                  required
                  value={templateForm.default_body}
                  onChange={(e) => setTemplateForm((f) => ({ ...f, default_body: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-base leading-6 sm:text-xs sm:leading-5"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-800" htmlFor="whatsapp-body">
                  WhatsApp Outreach Template
                </label>
                <textarea
                  id="whatsapp-body"
                  rows={6}
                  required
                  value={templateForm.whatsapp_body}
                  onChange={(e) => setTemplateForm((f) => ({ ...f, whatsapp_body: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-emerald-200 bg-emerald-50/30 p-3 text-base leading-6 sm:text-xs sm:leading-5"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700" htmlFor="followup-subject">
                  Whitelisted New-Job Follow-up Subject
                </label>
                <input
                  id="followup-subject"
                  type="text"
                  required
                  value={templateForm.followup_subject}
                  onChange={(e) => setTemplateForm((f) => ({ ...f, followup_subject: e.target.value }))}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-base sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700" htmlFor="followup-body">
                  Whitelisted New-Job Follow-up Body
                </label>
                <textarea
                  id="followup-body"
                  rows={6}
                  required
                  value={templateForm.followup_body}
                  onChange={(e) => setTemplateForm((f) => ({ ...f, followup_body: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-base leading-6 sm:text-xs sm:leading-5"
                />
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="min-h-11 w-full rounded-xl bg-cyan-600 px-5 py-2 text-xs font-bold text-white hover:bg-cyan-700 disabled:opacity-50 sm:w-auto"
              >
                {savingSettings ? 'Saving…' : 'Save Templates & Cooldown'}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <ProposalEmailModal
        open={proposalModal.open}
        mode={proposalModal.mode}
        initialEmail={proposalModal.email}
        initialCompany={proposalModal.companyName}
        initialPhone={proposalModal.phone}
        initialWhatsapp={proposalModal.whatsapp}
        jobTitle={proposalModal.jobTitle}
        authorName={proposalModal.authorName}
        sourceUrl={proposalModal.sourceUrl}
        settings={settings}
        sending={proposalSending}
        error={proposalModalError}
        onClose={() => setProposalModal((prev) => ({ ...prev, open: false }))}
        onSubmit={handleSendProposalSubmit}
        onGmailSend={(payload) =>
          handleGmailOutreachLog({
            ...payload,
            lead: proposalModal.lead,
            whitelistEntry: proposalModal.whitelistEntry,
          })
        }
        onWhatsAppSend={(payload) =>
          handleWhatsAppOutreachLog({
            ...payload,
            lead: proposalModal.lead,
            whitelistEntry: proposalModal.whitelistEntry,
          })
        }
      />
    </AdminShell>
  );
}
