/**
 * Pure helpers to separate recruiter emails, company names, and job descriptions
 * from fetched LinkedIn posts & job listings, and match against the outreach whitelist.
 */

const EMAIL_RE = /(?:mailto:)?([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,24})/gi;
const STRICT_EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,24}$/;
const PHONE_RE = /(?:(?:\+?91|0)[\s.-]?)?[6-9](?:\d{4}[\s.-]?\d{5}|\d{3}[\s.-]?\d{3}[\s.-]?\d{3}|\d{2}[\s.-]?\d{3}[\s.-]?\d{4})\b/g;
const WHATSAPP_URL_RE = /(?:wa\.me\/|api\.whatsapp\.com\/send\?[^\s]*?phone=)(\d{10,13})/gi;
const WHATSAPP_LABEL_RE = /(?:whats\s*app|w\.?a\.?)(?:[\s,:-]*(?:no\.?|number|your|cv|resume|on|at|to|me|us))*[\s,:-]*((?:\+?91|0)?[\s.-]?[6-9](?:\d{4}[\s.-]?\d{5}|\d{3}[\s.-]?\d{3}[\s.-]?\d{3}|\d{2}[\s.-]?\d{3}[\s.-]?\d{4}))/gi;

const IGNORED_EMAIL_LOCAL_PREFIXES = [
  'noreply',
  'no-reply',
  'donotreply',
  'do-not-reply',
  'mailer-daemon',
  'postmaster',
  'notifications',
  'notification',
  'support@linkedin',
];

const IGNORED_EMAIL_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'sentry.io',
  'wixpress.com',
  'linkedin.com',
  'licdn.com',
  'jobsinvizag.in',
  'resend.dev',
]);

const ASSET_EXTENSION_RE = /\.(png|jpe?g|gif|svg|webp|ico|css|js|woff2?)$/i;

const GENERIC_FREE_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.in',
  'yahoo.in',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'icloud.com',
  'proton.me',
  'protonmail.com',
  'rediffmail.com',
  'zoho.com',
]);

const PLACEHOLDER_COMPANY_RE =
  /^(unknown|n\/a|na|none|null|undefined|confidential|company|employer name shared during interview)$/i;

export function isValidEmailAddress(value) {
  const email = String(value || '').trim().toLowerCase();
  if (!email || !STRICT_EMAIL_RE.test(email)) return false;
  if (ASSET_EXTENSION_RE.test(email)) return false;
  const [local, domain] = email.split('@');
  if (!local || !domain) return false;
  if (IGNORED_EMAIL_DOMAINS.has(domain)) return false;
  if (IGNORED_EMAIL_LOCAL_PREFIXES.some((prefix) => local === prefix || email.startsWith(prefix))) {
    return false;
  }
  return true;
}

const ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF]/g;
const BRACKET_AT_RE = /([a-zA-Z0-9._%+-]+)\s*(?:\[\s*at\s*\]|\(\s*at\s*\)|\{\s*at\s*\})\s*([a-zA-Z0-9.-]+)/gi;
const BRACKET_DOT_RE = /([a-zA-Z0-9-]+)\s*(?:\[\s*dot\s*\]|\(\s*dot\s*\)|\{\s*dot\s*\})\s*([a-zA-Z0-9-]+)/gi;
const WORD_AT_DOT_RE = /\b([a-zA-Z0-9._%+-]+)\s+at\s+([a-zA-Z0-9-]+(?:\s+dot\s+[a-zA-Z0-9-]+)+)\b/gi;

export function normalizeObfuscatedEmailText(raw) {
  let str = String(raw || '').replace(ZERO_WIDTH_RE, '');
  if (!str) return '';
  str = str.replace(BRACKET_AT_RE, '$1@$2');
  // Repeat twice to handle multi-level domains like company [dot] co [dot] in
  str = str.replace(BRACKET_DOT_RE, '$1.$2').replace(BRACKET_DOT_RE, '$1.$2');
  str = str.replace(WORD_AT_DOT_RE, (_m, local, domainPart) => {
    const normalizedDomain = domainPart.replace(/\s+dot\s+/gi, '.');
    return `${local}@${normalizedDomain}`;
  });
  return str;
}

export function extractEmailsFromText(...texts) {
  const seen = new Set();
  const out = [];

  for (const raw of texts) {
    const str = normalizeObfuscatedEmailText(raw);
    if (!str) continue;
    EMAIL_RE.lastIndex = 0;
    let match;
    while ((match = EMAIL_RE.exec(str)) !== null) {
      const candidate = String(match[1] || '')
        .trim()
        .replace(/[.,;:!?)\]]+$/, '')
        .toLowerCase();
      if (!isValidEmailAddress(candidate) || seen.has(candidate)) {
        continue;
      }
      seen.add(candidate);
      out.push(candidate);
    }
  }

  return out;
}

export function extractEmailDomain(email) {
  const normalized = String(email || '').trim().toLowerCase();
  const at = normalized.indexOf('@');
  if (at === -1) return null;
  const domain = normalized.slice(at + 1).trim();
  return domain || null;
}

export function isCorporateEmailDomain(domain) {
  const d = String(domain || '').trim().toLowerCase();
  return Boolean(d) && !GENERIC_FREE_EMAIL_DOMAINS.has(d);
}

export function normalizeIndianPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  const trimmed =
    digits.length === 12 && digits.startsWith('91')
      ? digits.slice(2)
      : digits.length === 11 && digits.startsWith('0')
        ? digits.slice(1)
        : digits;
  if (trimmed.length !== 10 || !/^[6-9]\d{9}$/.test(trimmed)) return null;
  return `+91${trimmed}`;
}

export function formatWhatsAppHref(phone) {
  const normalized = normalizeIndianPhone(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized.replace(/\D/g, '')}`;
}

export function formatPhoneTelHref(phone) {
  const normalized = normalizeIndianPhone(phone);
  if (normalized) return `tel:${normalized}`;
  const digits = String(phone || '').replace(/[^\d+]/g, '');
  if (digits.replace(/\D/g, '').length >= 7) {
    return `tel:${digits}`;
  }
  return null;
}

export function extractWhatsAppNumbersFromText(...texts) {
  const seen = new Set();
  const out = [];
  const push = (raw) => {
    const norm = normalizeIndianPhone(raw);
    if (!norm || seen.has(norm)) return;
    seen.add(norm);
    out.push(norm);
  };

  for (const raw of texts) {
    const str = String(raw || '');
    if (!str) continue;
    WHATSAPP_URL_RE.lastIndex = 0;
    let match;
    while ((match = WHATSAPP_URL_RE.exec(str)) !== null) {
      push(match[1]);
    }
    WHATSAPP_LABEL_RE.lastIndex = 0;
    while ((match = WHATSAPP_LABEL_RE.exec(str)) !== null) {
      push(match[1]);
    }
  }

  return out;
}

export function extractPhonesFromText(...texts) {
  const seen = new Set();
  const out = [];
  const push = (raw) => {
    const norm = normalizeIndianPhone(raw);
    if (!norm || seen.has(norm)) return;
    seen.add(norm);
    out.push(norm);
  };

  for (const raw of texts) {
    const str = String(raw || '');
    if (!str) continue;
    WHATSAPP_URL_RE.lastIndex = 0;
    let waMatch;
    while ((waMatch = WHATSAPP_URL_RE.exec(str)) !== null) {
      push(waMatch[1]);
    }
    PHONE_RE.lastIndex = 0;
    let match;
    while ((match = PHONE_RE.exec(str)) !== null) {
      push(match[0]);
    }
  }

  return out;
}

export function normalizeCompanyKey(name) {
  const raw = String(name || '').trim().toLowerCase();
  if (!raw || PLACEHOLDER_COMPANY_RE.test(raw)) return '';
  return raw
    .replace(/\b(private\s+limited|pvt\.?\s*ltd\.?|limited|ltd\.?|inc\.?|llc|llp|corp\.?|corporation|india)\b/gi, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeLinkedInLeadUrl(rawUrl) {
  const raw = String(rawUrl || '').trim();
  if (!raw) return '';
  try {
    const u = new URL(raw);
    if (u.hostname.toLowerCase().includes('linkedin.com')) {
      u.search = '';
      u.hash = '';
    }
    return u.href.replace(/\/+$/, '').toLowerCase();
  } catch {
    return raw.toLowerCase();
  }
}

export function resolveLeadDedupeKey(job) {
  const sourceUrl = normalizeLinkedInLeadUrl(job?.source_url);
  if (
    sourceUrl &&
    sourceUrl.includes('linkedin.com/') &&
    (sourceUrl.includes('/posts/') ||
      sourceUrl.includes('/feed/update/') ||
      sourceUrl.includes('/jobs/view/') ||
      sourceUrl.includes('/pulse/'))
  ) {
    return sourceUrl;
  }

  const applyUrl = normalizeLinkedInLeadUrl(job?.apply_link || job?.apply_url);
  if (applyUrl && !applyUrl.startsWith('mailto:')) {
    return applyUrl;
  }

  const company = normalizeCompanyKey(job?.company || job?.company_name) || 'unknown';
  const title = String(job?.title || job?.job_title || 'job')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .slice(0, 80);
  const snippet = String(job?.linkedin_post_text || job?.description || job?.job_description || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .slice(0, 120);
  return `li-lead:${company}|${title}|${snippet}`;
}

const GENERIC_COMPANY_CANDIDATE_RE =
  /^(vizag|visakhapatnam|vishakhapatnam|andhra pradesh|india|our|the|a|an|multiple|leading|reputed|client|clients|mnc|it|software|hiring|urgent|immediate|freshers|experienced)$/i;
const SUBDOMAIN_LABELS = new Set(['www', 'mail', 'careers', 'career', 'jobs', 'job', 'hr', 'apply', 'recruit', 'talent']);

export function cleanLeadCompanyName(rawCompany) {
  const trimmed = String(rawCompany || '').trim();
  if (!trimmed || PLACEHOLDER_COMPANY_RE.test(trimmed)) {
    return 'Unknown';
  }
  return trimmed.slice(0, 140);
}

export function cleanLeadAuthorName(rawAuthor) {
  const raw = String(rawAuthor || '').trim();
  if (!raw || PLACEHOLDER_COMPANY_RE.test(raw)) {
    return null;
  }
  // Strip LinkedIn profile headline suffixes (e.g. "Priya Sharma | HR Manager at Acme")
  const cleaned = raw.split(/\s*(?:\||•|—|–| - | @ )\s*/)[0]?.trim() || '';
  const result = cleaned || raw;
  if (!result || PLACEHOLDER_COMPANY_RE.test(result)) {
    return null;
  }
  return result.slice(0, 80);
}

export function inferCompanyNameFromLead({ companyName, primaryEmail, jobDescription, jobTitle } = {}) {
  const cleaned = cleanLeadCompanyName(companyName);
  if (cleaned !== 'Unknown') {
    return cleaned;
  }

  const text = `${String(jobTitle || '')}\n${String(jobDescription || '')}`.trim();
  if (text) {
    const labeledMatch = text.match(
      /(?:^|\n)\s*(?:company|organization|organisation|employer)\s*[:-]\s*([A-Za-z0-9&.,'’ -]{2,70})/i,
    );
    const labeledCandidate = labeledMatch?.[1]?.split(/[\n|]/)[0]?.trim();
    if (
      labeledCandidate &&
      !PLACEHOLDER_COMPANY_RE.test(labeledCandidate) &&
      !GENERIC_COMPANY_CANDIDATE_RE.test(labeledCandidate)
    ) {
      return labeledCandidate.slice(0, 140);
    }

    const phraseMatch = text.match(
      /\b(?:we\s+at|join\s+us\s+at|hiring\s+(?:at|for)|openings?\s+(?:at|with|for))\s+([A-Za-z0-9&.'’ -]{2,55}?)(?=[.,!\n#]|(?:\s+(?:is|are|for|in|at|as|to|looking|hiring|vizag|visakhapatnam)\b)|$)/i,
    );
    const phraseCandidate = phraseMatch?.[1]?.trim().replace(/[.,;:!?]+$/, '');
    if (
      phraseCandidate &&
      phraseCandidate.length >= 2 &&
      /^[A-Z]/.test(phraseCandidate) &&
      !PLACEHOLDER_COMPANY_RE.test(phraseCandidate) &&
      !GENERIC_COMPANY_CANDIDATE_RE.test(phraseCandidate)
    ) {
      return phraseCandidate.slice(0, 140);
    }
  }

  const domain = extractEmailDomain(primaryEmail);
  if (isCorporateEmailDomain(domain)) {
    const parts = String(domain).split('.').filter(Boolean);
    const label = parts.find((p) => !SUBDOMAIN_LABELS.has(p.toLowerCase())) || parts[0] || '';
    if (label && label.length >= 3 && !GENERIC_COMPANY_CANDIDATE_RE.test(label)) {
      const titled = label
        .replace(/[-_]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
      return titled.slice(0, 140);
    }
  }

  return 'Unknown';
}

export function extractLinkedInLeadFromJob(job) {
  const sourceKind =
    job?.source_kind === 'linkedin_post' ||
    String(job?.source_url || '').includes('/posts/') ||
    String(job?.source_url || '').includes('/feed/update/')
      ? 'linkedin_post'
      : 'linkedin_job';

  const jobDescription = String(
    job?.linkedin_post_text || job?.description_markdown || job?.description || job?.summary || '',
  ).trim();

  const preExtracted = Array.isArray(job?.extracted_emails) ? job.extracted_emails : [];
  const emails = extractEmailsFromText(
    ...preExtracted,
    job?.primary_email,
    job?.apply_link,
    job?.apply_url,
    jobDescription,
    job?.short_description,
    job?.summary,
  );

  const phones = extractPhonesFromText(
    ...(Array.isArray(job?.extracted_phones) ? job.extracted_phones : []),
    job?.primary_phone,
    job?.whatsapp_number,
    job?.apply_link,
    job?.apply_url,
    jobDescription,
  );
  const whatsappNumbers = extractWhatsAppNumbersFromText(
    job?.whatsapp_number,
    job?.apply_link,
    job?.apply_url,
    jobDescription,
  );
  const mergedPhones = [...new Set([...phones, ...whatsappNumbers])];

  const jobTitle = String(job?.title || job?.job_title || 'Job opening').trim().slice(0, 180) || 'Job opening';
  const companyName = inferCompanyNameFromLead({
    companyName: job?.company || job?.company_name,
    primaryEmail: emails[0] || null,
    jobDescription,
    jobTitle,
  });
  const sourceUrl = String(job?.source_url || '').trim() || null;
  const applyLink = String(job?.apply_link || job?.apply_url || sourceUrl || '').trim() || null;

  return {
    dedupe_key: resolveLeadDedupeKey(job),
    source_kind: sourceKind,
    source_url: sourceUrl,
    apply_link: applyLink,
    author_name: cleanLeadAuthorName(job?.author_name || job?.author_hint),
    author_linkedin_url: String(job?.author_linkedin_url || '').trim() || null,
    company_name: companyName,
    normalized_company_name: normalizeCompanyKey(companyName),
    job_title: jobTitle,
    job_description: jobDescription || null,
    location: String(job?.location || 'Visakhapatnam').trim() || 'Visakhapatnam',
    experience: String(job?.experience || '').trim() || null,
    salary: String(job?.salary || '').trim() || null,
    extracted_emails: emails,
    primary_email: emails[0] || null,
    extracted_phones: mergedPhones,
    primary_phone: mergedPhones[0] || null,
    whatsapp_number: whatsappNumbers[0] || null,
    posted_at: job?.posted_at || null,
    raw_payload: {
      slug: job?.slug || null,
      category: job?.category || 'General',
      job_type: job?.job_type || 'Full-time',
      work_mode: job?.work_mode || null,
      is_fresher: Boolean(job?.is_fresher),
      skills: Array.isArray(job?.skills) ? job.skills : [],
      responsibilities: Array.isArray(job?.responsibilities) ? job.responsibilities : [],
      eligibility: Array.isArray(job?.eligibility) ? job.eligibility : [],
      linkedin_post_preset: job?.linkedin_post_preset || null,
      linkedin_post_preset_label: job?.linkedin_post_preset_label || null,
    },
  };
}

export function isWithinCooldown(lastSentAtIso, cooldownDays = 7, now = new Date()) {
  if (!lastSentAtIso) return false;
  const days = Number(cooldownDays);
  if (!Number.isFinite(days) || days <= 0) return false;
  const sentMs = Date.parse(lastSentAtIso);
  if (Number.isNaN(sentMs)) return false;
  return now.getTime() - sentMs < days * 24 * 60 * 60 * 1000;
}

/**
 * Determine whether a saved HR contact is due for a manual follow-up reminder.
 * Only flags active (`whitelisted`) contacts still `awaiting_reply`.
 */
export function isFollowupDue(entry, cooldownDays = 7, now = new Date()) {
  if (!entry || entry.status !== 'whitelisted') {
    return { due: false, reason: null };
  }
  const replyStatus = entry.reply_status || 'awaiting_reply';
  if (replyStatus !== 'awaiting_reply') {
    return { due: false, reason: null };
  }
  if (!entry.last_proposal_sent_at) {
    return { due: true, reason: 'never_contacted' };
  }
  if (isWithinCooldown(entry.last_proposal_sent_at, cooldownDays, now)) {
    return { due: false, reason: null };
  }
  const lastJobMs = Date.parse(entry.last_job_detected_at || '');
  const lastMailMs = Date.parse(entry.last_proposal_sent_at);
  if (Number.isFinite(lastJobMs) && Number.isFinite(lastMailMs) && lastJobMs > lastMailMs) {
    return { due: true, reason: 'new_job_since_last_mail' };
  }
  return { due: true, reason: 'cooldown_elapsed' };
}

export function findMatchingWhitelistEntry(lead, whitelistEntries = []) {
  const leadEmails = new Set(
    [
      lead?.primary_email,
      ...(Array.isArray(lead?.extracted_emails) ? lead.extracted_emails : []),
    ]
      .map((e) => String(e || '').trim().toLowerCase())
      .filter((e) => isValidEmailAddress(e)),
  );

  // 1. Exact email match first (highest precision)
  for (const entry of whitelistEntries) {
    const entryEmail = String(entry?.email || '').trim().toLowerCase();
    if (entryEmail && leadEmails.has(entryEmail)) {
      return entry;
    }
  }

  // 2. Exact phone / WhatsApp match
  const leadPhones = new Set(
    [
      lead?.primary_phone,
      lead?.whatsapp_number,
      ...(Array.isArray(lead?.extracted_phones) ? lead.extracted_phones : []),
    ]
      .map((p) => normalizeIndianPhone(p))
      .filter(Boolean),
  );
  if (leadPhones.size > 0) {
    for (const entry of whitelistEntries) {
      const p1 = normalizeIndianPhone(entry?.phone_number);
      const p2 = normalizeIndianPhone(entry?.whatsapp_number);
      if ((p1 && leadPhones.has(p1)) || (p2 && leadPhones.has(p2))) {
        return entry;
      }
    }
  }

  // 3. Normalized company name match
  const normLeadCompany = normalizeCompanyKey(lead?.company_name);
  if (normLeadCompany) {
    for (const entry of whitelistEntries) {
      const entryNorm = entry?.normalized_company_name || normalizeCompanyKey(entry?.company_name);
      if (entryNorm && entryNorm === normLeadCompany) {
        return entry;
      }
    }
  }

  return null;
}

/**
 * Summarize per-channel outreach activity (Called, WhatsApp, Gmail/Mail) for a saved HR contact.
 */
export function summarizeContactChannels(logs = [], entry = null) {
  let calledCount = 0;
  let whatsappCount = 0;
  let gmailCount = 0;
  let serverEmailCount = 0;
  let lastCalledAt = null;
  let lastWhatsappAt = null;
  let lastEmailAt = null;

  for (const row of logs || []) {
    if (!row || row.send_status !== 'sent') continue;
    const sentAt = row.sent_at || null;
    if (row.channel === 'call' || row.resend_email_id === 'phone_call') {
      calledCount += 1;
      if (!lastCalledAt || (sentAt && Date.parse(sentAt) > Date.parse(lastCalledAt))) {
        lastCalledAt = sentAt;
      }
    } else if (row.channel === 'whatsapp') {
      whatsappCount += 1;
      if (!lastWhatsappAt || (sentAt && Date.parse(sentAt) > Date.parse(lastWhatsappAt))) {
        lastWhatsappAt = sentAt;
      }
    } else {
      if (row.resend_email_id === 'gmail_app' || row.resend_email_id === 'gmail_web') {
        gmailCount += 1;
      } else {
        serverEmailCount += 1;
      }
      if (!lastEmailAt || (sentAt && Date.parse(sentAt) > Date.parse(lastEmailAt))) {
        lastEmailAt = sentAt;
      }
    }
  }

  const emailCount = gmailCount + serverEmailCount;
  const called = calledCount > 0;
  const whatsapp = whatsappCount > 0;
  const gmail = emailCount > 0;
  const totalOutreach = calledCount + whatsappCount + emailCount;
  const anyContacted =
    totalOutreach > 0 ||
    Number(entry?.proposals_sent_count || 0) > 0 ||
    Boolean(entry?.last_proposal_sent_at);

  return {
    calledCount,
    whatsappCount,
    gmailCount,
    serverEmailCount,
    emailCount,
    called,
    whatsapp,
    gmail,
    allThree: called && whatsapp && gmail,
    anyContacted,
    totalOutreach,
    lastCalledAt,
    lastWhatsappAt,
    lastEmailAt,
  };
}
