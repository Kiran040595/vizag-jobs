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

const ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF]/g;
const BRACKET_AT_RE = /([a-zA-Z0-9._%+-]+)\s*(?:\[\s*at\s*\]|\(\s*at\s*\)|\{\s*at\s*\})\s*([a-zA-Z0-9.-]+)/gi;
const BRACKET_DOT_RE = /([a-zA-Z0-9-]+)\s*(?:\[\s*dot\s*\]|\(\s*dot\s*\)|\{\s*dot\s*\})\s*([a-zA-Z0-9-]+)/gi;
const WORD_AT_DOT_RE = /\b([a-zA-Z0-9._%+-]+)\s+at\s+([a-zA-Z0-9-]+(?:\s+dot\s+[a-zA-Z0-9-]+)+)\b/gi;

export function normalizeObfuscatedEmailText(raw: unknown): string {
  let str = String(raw || '').replace(ZERO_WIDTH_RE, '');
  if (!str) return '';
  str = str.replace(BRACKET_AT_RE, '$1@$2');
  str = str.replace(BRACKET_DOT_RE, '$1.$2').replace(BRACKET_DOT_RE, '$1.$2');
  str = str.replace(WORD_AT_DOT_RE, (_m, local, domainPart) => {
    const normalizedDomain = String(domainPart).replace(/\s+dot\s+/gi, '.');
    return `${local}@${normalizedDomain}`;
  });
  return str;
}

export function extractEmailsFromText(...texts: unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const raw of texts) {
    const str = normalizeObfuscatedEmailText(raw);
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

export function normalizeIndianPhone(raw: unknown): string | null {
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

export function extractWhatsAppNumbersFromText(...texts: unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (raw: unknown) => {
    const norm = normalizeIndianPhone(raw);
    if (!norm || seen.has(norm)) return;
    seen.add(norm);
    out.push(norm);
  };

  for (const raw of texts) {
    const str = String(raw || '');
    if (!str) continue;
    WHATSAPP_URL_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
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

export function extractPhonesFromText(...texts: unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (raw: unknown) => {
    const norm = normalizeIndianPhone(raw);
    if (!norm || seen.has(norm)) return;
    seen.add(norm);
    out.push(norm);
  };

  for (const raw of texts) {
    const str = String(raw || '');
    if (!str) continue;
    WHATSAPP_URL_RE.lastIndex = 0;
    let waMatch: RegExpExecArray | null;
    while ((waMatch = WHATSAPP_URL_RE.exec(str)) !== null) {
      push(waMatch[1]);
    }
    PHONE_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = PHONE_RE.exec(str)) !== null) {
      push(match[0]);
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
