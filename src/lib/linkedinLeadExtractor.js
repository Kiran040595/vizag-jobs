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

export function extractEmailsFromText(...texts) {
  const seen = new Set();
  const out = [];

  for (const raw of texts) {
    const str = String(raw || '');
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

export function cleanLeadCompanyName(rawCompany) {
  const trimmed = String(rawCompany || '').trim();
  if (!trimmed || PLACEHOLDER_COMPANY_RE.test(trimmed)) {
    return 'Unknown';
  }
  return trimmed.slice(0, 140);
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

  const companyName = cleanLeadCompanyName(job?.company || job?.company_name);
  const jobTitle = String(job?.title || job?.job_title || 'Job opening').trim().slice(0, 180) || 'Job opening';
  const sourceUrl = String(job?.source_url || '').trim() || null;
  const applyLink = String(job?.apply_link || job?.apply_url || sourceUrl || '').trim() || null;

  return {
    dedupe_key: resolveLeadDedupeKey(job),
    source_kind: sourceKind,
    source_url: sourceUrl,
    apply_link: applyLink,
    author_name: String(job?.author_name || job?.author_hint || '').trim() || null,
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
