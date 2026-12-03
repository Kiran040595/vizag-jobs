import {
  buildInterviewWhatsAppPassMessage,
  buildWhatsAppContactUrl,
  normalizeWhatsAppDigits,
} from './whatsappContact.js';

export const BULK_WHATSAPP_TEMPLATES = [
  {
    id: 'group_invite',
    label: 'WhatsApp Group Invite',
    description: 'Invite selected students to join your WhatsApp recruitment group.',
  },
  {
    id: 'shortlisted',
    label: 'Shortlisted Update',
    description: 'Inform selected students they are shortlisted for the next round.',
  },
  {
    id: 'interview_pass',
    label: 'Interview Pass',
    description: 'Send interview date, time, mode, and venue/link.',
  },
  {
    id: 'custom',
    label: 'Custom Message',
    description: 'Write your own message with {name}, {jobTitle}, {company}, {groupLink}.',
  },
];

const sanitizeSingleLine = (value) =>
  String(value || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Escape special characters for RFC 2426 / 6350 vCard property values. */
export const escapeVCardValue = (value) =>
  String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');

/** Build a short, readable default contact prefix such as "VJ - Sales Exec - ". */
export const buildDefaultContactPrefix = (job = null) => {
  const rawTitle = sanitizeSingleLine(job?.title || '');
  if (!rawTitle) {
    return 'VJ - ';
  }
  const shortTitle = rawTitle
    .replace(/[^a-zA-Z0-9\s/-]/g, '')
    .trim()
    .slice(0, 18)
    .trim();
  return shortTitle ? `VJ - ${shortTitle} - ` : 'VJ - ';
};

/** Normalize a job application or suitable profile row for bulk WhatsApp / vCard outreach. */
export const extractOutreachCandidate = (application = {}, job = null) => {
  const snapshot = application?.profileSnapshot || {};
  const resolvedJob = job || application?.job || {};
  const name = sanitizeSingleLine(
    snapshot.fullName || snapshot.full_name || application?.fullName || 'Candidate',
  ) || 'Candidate';
  const rawPhone = String(snapshot.phone || application?.phone || '').trim();
  const digits = normalizeWhatsAppDigits(rawPhone);
  const email = sanitizeSingleLine(
    snapshot.contactEmail || snapshot.email || application?.contactEmail || application?.email || '',
  );
  const degree = sanitizeSingleLine(snapshot.degree || application?.degree || '');
  const branch = sanitizeSingleLine(snapshot.branch || application?.branch || '');
  const college = sanitizeSingleLine(snapshot.college || application?.college || '');

  return {
    id: application?.id || `${name}-${digits || rawPhone}`,
    applicationId: application?.id || null,
    studentUserId: application?.studentUserId || null,
    isSuitableProfile: Boolean(application?.isSuitableProfile),
    status: application?.status || '',
    name,
    firstName: name.split(/\s+/)[0] || name,
    phone: rawPhone,
    digits,
    e164Phone: digits ? `+${digits}` : '',
    hasValidPhone: Boolean(digits),
    email,
    degree,
    branch,
    college,
    jobId: application?.jobId || resolvedJob?.id || null,
    jobTitle: sanitizeSingleLine(resolvedJob?.title || 'Open Position') || 'Open Position',
    companyName: sanitizeSingleLine(resolvedJob?.company || 'our company') || 'our company',
    groupLink: String(resolvedJob?.groupLink || resolvedJob?.group_link || '').trim(),
    interviewScheduledAt: application?.interviewScheduledAt || null,
    interviewMode: application?.interviewMode || '',
    interviewLocation: application?.interviewLocation || '',
    interviewInstructions: application?.interviewInstructions || '',
  };
};

/** Build a safe `.vcf` filename for a job's selected applicants. */
export const buildVCardFilename = (job = null) => {
  const slug = sanitizeSingleLine(job?.title || 'selected-applicants')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'selected-applicants'}-whatsapp-contacts.vcf`;
};

/**
 * Generate a vCard 3.0 string for selected applicants so admins can import
 * them in one tap and search the prefix inside WhatsApp New Group / Add Members.
 */
export const buildVCardContacts = (applications = [], { job = null, prefix } = {}) => {
  const resolvedPrefix =
    typeof prefix === 'string' ? prefix : buildDefaultContactPrefix(job);
  const seenDigits = new Set();
  const cards = [];
  let skippedNoPhoneCount = 0;
  let duplicatePhoneCount = 0;

  for (const app of applications || []) {
    const candidate = extractOutreachCandidate(app, job);
    if (!candidate.hasValidPhone) {
      skippedNoPhoneCount += 1;
      continue;
    }
    if (seenDigits.has(candidate.digits)) {
      duplicatePhoneCount += 1;
      continue;
    }
    seenDigits.add(candidate.digits);

    const displayName = `${resolvedPrefix}${candidate.name}`.trim();
    const education = [candidate.degree, candidate.branch].filter(Boolean).join(' / ');
    const noteParts = [
      `Applied for ${candidate.jobTitle} at ${candidate.companyName} via VizagJobs`,
      education || null,
      candidate.college || null,
    ].filter(Boolean);

    const lines = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${escapeVCardValue(displayName)}`,
      `N:;${escapeVCardValue(displayName)};;;`,
      `TEL;TYPE=CELL:${candidate.e164Phone}`,
      candidate.email ? `EMAIL;TYPE=INTERNET:${escapeVCardValue(candidate.email)}` : null,
      candidate.companyName ? `ORG:${escapeVCardValue(candidate.companyName)}` : null,
      `NOTE:${escapeVCardValue(noteParts.join(' | '))}`,
      'END:VCARD',
    ].filter(Boolean);

    cards.push(lines.join('\r\n'));
  }

  return {
    vcardText: cards.length > 0 ? `${cards.join('\r\n')}\r\n` : '',
    exportedCount: cards.length,
    skippedNoPhoneCount,
    duplicatePhoneCount,
    prefix: resolvedPrefix,
  };
};

/** Trigger a browser download for a generated `.vcf` contact file. */
export const downloadVCardFile = (vcardText, filename = 'whatsapp-contacts.vcf') => {
  if (!vcardText) {
    throw new Error('No applicants with valid phone numbers to export.');
  }
  const blob = new Blob([vcardText], { type: 'text/vcard;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** Render a personalized WhatsApp message for a given template and candidate. */
export const renderBulkWhatsAppMessage = (
  templateId,
  {
    candidate,
    job = null,
    groupLink = '',
    customText = '',
    batchInterview = null,
  } = {},
) => {
  const c = candidate?.hasValidPhone !== undefined
    ? candidate
    : extractOutreachCandidate(candidate || {}, job);
  const resolvedGroupLink = String(groupLink || c.groupLink || '').trim();

  if (templateId === 'interview_pass') {
    return buildInterviewWhatsAppPassMessage({
      candidateName: c.name,
      jobTitle: c.jobTitle,
      companyName: c.companyName,
      interviewScheduledAt: c.interviewScheduledAt,
      interviewDate: c.interviewScheduledAt ? '' : batchInterview?.date || '',
      interviewTime: c.interviewScheduledAt ? '' : batchInterview?.time || '',
      interviewMode: c.interviewMode || batchInterview?.mode || 'in_person',
      interviewLocation: c.interviewLocation || batchInterview?.location || '',
      interviewInstructions: c.interviewInstructions || batchInterview?.instructions || '',
    });
  }

  if (templateId === 'shortlisted') {
    return [
      `Hello ${c.name},`,
      `Great news! Your profile has been shortlisted for *${c.jobTitle}* at *${c.companyName}* on Vizag Jobs.`,
      resolvedGroupLink
        ? `Please join our WhatsApp recruitment group for next steps and interview updates:\n${resolvedGroupLink}`
        : `Please reply *YES* to confirm your availability for the next round.`,
      `— VizagJobs Recruitment Team`,
    ].join('\n\n');
  }

  if (templateId === 'custom') {
    const raw = String(customText || '').trim();
    const fallback = `Hello {name},\n\nRegarding your application for *{jobTitle}* at *{company}* on Vizag Jobs: `;
    const template = raw || fallback;
    return template
      .replace(/\{name\}/gi, c.name)
      .replace(/\{firstName\}/gi, c.firstName)
      .replace(/\{jobTitle\}/gi, c.jobTitle)
      .replace(/\{company\}/gi, c.companyName)
      .replace(/\{groupLink\}/gi, resolvedGroupLink || '[Group Link]');
  }

  // Default: 'group_invite'
  return [
    `Hello ${c.name},`,
    c.isSuitableProfile
      ? `Your profile was matched for *${c.jobTitle}* at *${c.companyName}* on Vizag Jobs.`
      : `Thank you for applying for *${c.jobTitle}* at *${c.companyName}* on Vizag Jobs.`,
    resolvedGroupLink
      ? `Please join our WhatsApp recruitment group for interview updates, venue details, and next steps:\n${resolvedGroupLink}`
      : `We will share interview updates and next steps shortly. Please reply *YES* to stay connected.`,
    `— VizagJobs Recruitment Team`,
  ].join('\n\n');
};

/** Build a WhatsApp chat URL for a candidate and template, or null if no valid phone. */
export const buildBulkWhatsAppItemUrl = (templateId, options = {}) => {
  const candidate = options.candidate;
  if (!candidate?.phone && !candidate?.digits) {
    return null;
  }
  const message = renderBulkWhatsAppMessage(templateId, options);
  return buildWhatsAppContactUrl(candidate.digits || candidate.phone, message);
};
