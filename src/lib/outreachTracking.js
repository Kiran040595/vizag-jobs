export const OUTREACH_TEMPLATE_META = {
  group_invite: {
    id: 'group_invite',
    badgeLabel: 'Group Invite Sent',
    filterLabel: 'Group Invite Sent',
    badgeClass: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  },
  shortlisted: {
    id: 'shortlisted',
    badgeLabel: 'Shortlist Msg Sent',
    filterLabel: 'Shortlist Msg Sent',
    badgeClass: 'border-purple-300 bg-purple-50 text-purple-900',
  },
  interview_pass: {
    id: 'interview_pass',
    badgeLabel: 'Interview Pass Sent',
    filterLabel: 'Interview Pass Sent',
    badgeClass: 'border-indigo-300 bg-indigo-50 text-indigo-900',
  },
  custom: {
    id: 'custom',
    badgeLabel: 'Custom Msg Sent',
    filterLabel: 'Custom Msg Sent',
    badgeClass: 'border-sky-300 bg-sky-50 text-sky-900',
  },
};

export const VALID_OUTREACH_TEMPLATE_IDS = new Set(Object.keys(OUTREACH_TEMPLATE_META));

export const OUTREACH_FILTER_OPTIONS = [
  { value: 'all', label: 'All Outreach States' },
  { value: 'not_contacted_outreach', label: 'Needs Outreach (No WhatsApp / VCF)' },
  { value: 'whatsapp_not_sent', label: 'WhatsApp Not Sent Yet' },
  { value: 'whatsapp_sent_any', label: 'Any WhatsApp Msg Sent' },
  { value: 'whatsapp_group_invite', label: 'Group Invite Sent' },
  { value: 'whatsapp_group_invite_missing', label: 'Group Invite Not Sent Yet' },
  { value: 'whatsapp_shortlisted', label: 'Shortlist Msg Sent' },
  { value: 'whatsapp_interview_pass', label: 'Interview Pass Sent' },
  { value: 'whatsapp_custom', label: 'Custom Msg Sent' },
  { value: 'vcf_downloaded', label: 'VCF Contact Downloaded' },
  { value: 'vcf_not_downloaded', label: 'VCF Not Downloaded Yet' },
];

const normalizeTemplateId = (value) => {
  const raw = String(value || '').trim().toLowerCase();
  if (VALID_OUTREACH_TEMPLATE_IDS.has(raw)) {
    return raw;
  }
  return null;
};

/** Extract normalized outreach tracking metadata from an application or suitable profile. */
export const getApplicationOutreach = (application = {}) => {
  const raw = application?.outreach || application?.profileSnapshot?.outreach || {};
  const rawList = Array.isArray(raw.whatsappTemplatesSent)
    ? raw.whatsappTemplatesSent
    : Array.isArray(raw.whatsapp_templates_sent)
      ? raw.whatsapp_templates_sent
      : [];

  const whatsappTemplatesSent = [];
  const seen = new Set();
  for (const item of rawList) {
    const clean = normalizeTemplateId(item);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      whatsappTemplatesSent.push(clean);
    }
  }

  const lastTemplate = normalizeTemplateId(raw.lastWhatsappTemplate || raw.last_whatsapp_template);
  if (lastTemplate && !seen.has(lastTemplate)) {
    seen.add(lastTemplate);
    whatsappTemplatesSent.push(lastTemplate);
  }

  const lastWhatsappSentAt = raw.lastWhatsappSentAt || raw.last_whatsapp_sent_at || null;
  const whatsappSentCount = Number(raw.whatsappSentCount || raw.whatsapp_sent_count || 0) || whatsappTemplatesSent.length;
  const vcfDownloaded = Boolean(raw.vcfDownloaded || raw.vcf_downloaded);
  const vcfDownloadedAt = raw.vcfDownloadedAt || raw.vcf_downloaded_at || null;
  const vcfDownloadCount = Number(raw.vcfDownloadCount || raw.vcf_download_count || 0) || (vcfDownloaded ? 1 : 0);

  return {
    whatsappTemplatesSent,
    lastWhatsappTemplate: lastTemplate || whatsappTemplatesSent[whatsappTemplatesSent.length - 1] || null,
    lastWhatsappSentAt,
    whatsappSentCount,
    vcfDownloaded,
    vcfDownloadedAt,
    vcfDownloadCount,
  };
};

/** Merge a sent WhatsApp template event into existing outreach state without changing hiring status. */
export const mergeWhatsappOutreach = (existing = {}, templateId = 'custom', timestamp = new Date().toISOString()) => {
  const current = getApplicationOutreach({ outreach: existing });
  const normalizedTemplate = normalizeTemplateId(templateId) || 'custom';
  const nextTemplates = current.whatsappTemplatesSent.includes(normalizedTemplate)
    ? current.whatsappTemplatesSent
    : [...current.whatsappTemplatesSent, normalizedTemplate];

  return {
    ...current,
    whatsappTemplatesSent: nextTemplates,
    lastWhatsappTemplate: normalizedTemplate,
    lastWhatsappSentAt: timestamp,
    whatsappSentCount: current.whatsappSentCount + 1,
  };
};

/** Merge a `.vcf` contact export event into existing outreach state without changing hiring status. */
export const mergeVcfOutreach = (existing = {}, timestamp = new Date().toISOString()) => {
  const current = getApplicationOutreach({ outreach: existing });
  return {
    ...current,
    vcfDownloaded: true,
    vcfDownloadedAt: timestamp,
    vcfDownloadCount: current.vcfDownloadCount + 1,
  };
};

/** Predicate checking whether an application matches the selected outreach filter. */
export const matchesOutreachFilter = (application = {}, outreachFilter = 'all') => {
  if (!outreachFilter || outreachFilter === 'all') {
    return true;
  }

  const outreach = getApplicationOutreach(application);
  const hasWhatsapp = outreach.whatsappTemplatesSent.length > 0;

  switch (outreachFilter) {
    case 'not_contacted_outreach':
      return !hasWhatsapp && !outreach.vcfDownloaded;
    case 'whatsapp_not_sent':
      return !hasWhatsapp;
    case 'whatsapp_sent_any':
      return hasWhatsapp;
    case 'whatsapp_group_invite':
      return outreach.whatsappTemplatesSent.includes('group_invite');
    case 'whatsapp_group_invite_missing':
      return !outreach.whatsappTemplatesSent.includes('group_invite');
    case 'whatsapp_shortlisted':
      return outreach.whatsappTemplatesSent.includes('shortlisted');
    case 'whatsapp_interview_pass':
      return outreach.whatsappTemplatesSent.includes('interview_pass');
    case 'whatsapp_custom':
      return outreach.whatsappTemplatesSent.includes('custom');
    case 'vcf_downloaded':
      return outreach.vcfDownloaded;
    case 'vcf_not_downloaded':
      return !outreach.vcfDownloaded;
    default:
      return true;
  }
};

/** Summarize outreach counts across a list of applications for quick-filter chips. */
export const summarizeOutreachCounts = (applications = []) => {
  const summary = {
    total: applications.length,
    needsOutreach: 0,
    whatsappSentAny: 0,
    groupInviteSent: 0,
    shortlistedSent: 0,
    interviewPassSent: 0,
    customSent: 0,
    vcfDownloaded: 0,
  };

  for (const app of applications || []) {
    const outreach = getApplicationOutreach(app);
    const hasWhatsapp = outreach.whatsappTemplatesSent.length > 0;
    if (!hasWhatsapp && !outreach.vcfDownloaded) {
      summary.needsOutreach += 1;
    }
    if (hasWhatsapp) {
      summary.whatsappSentAny += 1;
    }
    if (outreach.whatsappTemplatesSent.includes('group_invite')) {
      summary.groupInviteSent += 1;
    }
    if (outreach.whatsappTemplatesSent.includes('shortlisted')) {
      summary.shortlistedSent += 1;
    }
    if (outreach.whatsappTemplatesSent.includes('interview_pass')) {
      summary.interviewPassSent += 1;
    }
    if (outreach.whatsappTemplatesSent.includes('custom')) {
      summary.customSent += 1;
    }
    if (outreach.vcfDownloaded) {
      summary.vcfDownloaded += 1;
    }
  }

  return summary;
};

const formatShortTimestamp = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return d.toLocaleString(undefined, {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
};

/** Build display badges for WhatsApp templates sent and VCF contact downloads. */
export const getOutreachBadges = (application = {}) => {
  const outreach = getApplicationOutreach(application);
  const badges = [];
  const waTime = formatShortTimestamp(outreach.lastWhatsappSentAt);

  for (const tplId of outreach.whatsappTemplatesSent) {
    const meta = OUTREACH_TEMPLATE_META[tplId];
    if (!meta) continue;
    badges.push({
      key: `wa-${tplId}`,
      icon: '💬',
      label: meta.badgeLabel,
      className: meta.badgeClass,
      title: waTime
        ? `${meta.badgeLabel} (Last WhatsApp outreach: ${waTime})`
        : meta.badgeLabel,
    });
  }

  if (outreach.vcfDownloaded) {
    const vcfTime = formatShortTimestamp(outreach.vcfDownloadedAt);
    badges.push({
      key: 'vcf-downloaded',
      icon: '📇',
      label: 'VCF Downloaded',
      className: 'border-cyan-300 bg-cyan-50 text-cyan-900',
      title: vcfTime
        ? `Included in .vcf contact export (${vcfTime})`
        : 'Included in .vcf contact export',
    });
  }

  return badges;
};
