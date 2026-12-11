const EMAIL_RE = /(?:mailto:)?([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,24})/gi;
const STRICT_EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,24}$/;
const PHONE_RE = /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g;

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

export function isValidEmailAddress(value: unknown): boolean {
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

export function extractEmailsFromText(...texts: unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const raw of texts) {
    const str = String(raw || '');
    if (!str) continue;
    EMAIL_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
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

export function extractPhonesFromText(...texts: unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const raw of texts) {
    const str = String(raw || '');
    if (!str) continue;
    PHONE_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = PHONE_RE.exec(str)) !== null) {
      const digits = String(match[0] || '').replace(/\D/g, '');
      const normalized = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
      if (normalized.length !== 10 || seen.has(normalized)) continue;
      seen.add(normalized);
      out.push(`+91${normalized}`);
    }
  }

  return out;
}

export function normalizeCompanyKey(name: unknown): string {
  const raw = String(name || '').trim().toLowerCase();
  if (
    !raw ||
    /^(unknown|n\/a|na|none|null|undefined|confidential|company|employer name shared during interview)$/i.test(
      raw,
    )
  ) {
    return '';
  }
  return raw
    .replace(
      /\b(private\s+limited|pvt\.?\s*ltd\.?|limited|ltd\.?|inc\.?|llc|llp|corp\.?|corporation|india)\b/gi,
      ' ',
    )
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isWithinCooldown(
  lastSentAtIso: string | null | undefined,
  cooldownDays = 7,
  now = new Date(),
): boolean {
  if (!lastSentAtIso) return false;
  const days = Number(cooldownDays);
  if (!Number.isFinite(days) || days <= 0) return false;
  const sentMs = Date.parse(lastSentAtIso);
  if (Number.isNaN(sentMs)) return false;
  return now.getTime() - sentMs < days * 24 * 60 * 60 * 1000;
}
