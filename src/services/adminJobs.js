import { normalizeJobRequirements } from '../lib/candidateEligibility.js';
import { clearJobsCache } from './jobs.js';
import { supabase } from '../lib/supabaseClient.js';
import { classifyJobRecord } from '../lib/jobCategoryTaxonomy.js';
import { cleanJobRoleLabel } from '../lib/jobRoleLabel.js';
import {
  PUBLIC_JOB_DISPLAY,
  companyNameForSlug,
  sanitizeJobSeoRecord,
} from '../lib/jobDisplayLabels.js';
import {
  applySystemPostedAtToPayload,
  getSystemPostedAtIso,
  shouldUseSystemPostedAtOnPublish,
} from '../lib/jobPostedAt.js';
import { getJobPublishBlockReason } from '../lib/jobPublishQuality.js';
import { ADMIN_DELETE_OLD_JOBS_AFTER_DAYS } from '../lib/jobRetention.js';
import { notifyNewJobPublishedSafe } from '../lib/notifyNewJob.js';

const viteEnv =
  (typeof import.meta !== 'undefined' && import.meta.env) ||
  (typeof globalThis !== 'undefined' && globalThis.process?.env) ||
  {};
const JOBS_TABLE = viteEnv.VITE_SUPABASE_JOBS_TABLE || 'jobs';

const rememberPublishedJob = (job) => {
  void notifyNewJobPublishedSafe(job);
  return job;
};

const MULTILINE_FIELDS = ['responsibilities', 'eligibility', 'skills'];
const OPTIONAL_TEXT_FIELDS = [
  'salary',
  'apply_link',
  'apply_mode',
  'short_description',
  'description',
  'warning',
  'expires_at',
  'source_name',
  'source_url',
  'company_logo_url',
  'work_mode',
];

const REQUIRED_DEFAULTS = {
  location: 'Visakhapatnam',
  experience: '',
};

const SUPPORTED_JOB_COLUMNS = new Set([
  'accepted_degrees', 'accepted_branches', 'required_education_status', 'required_experience',
  'required_skills', 'preferred_skills', 'required_candidate_locations', 'accepts_relocation', 'requirements_verified',
  'slug',
  'title',
  'company',
  'location',
  'category',
  'role',
  'job_type',
  'work_mode',
  'experience',
  'is_fresher',
  'salary',
  'apply_link',
  'apply_mode',
  'short_description',
  'description',
  'responsibilities',
  'eligibility',
  'warning',
  'posted_at',
  'expires_at',
  'source_name',
  'source_url',
  'skills',
  'company_logo_url',
  'status',
  'is_featured',
  'is_instagram',
  'group_link',
  'json_ld',
  'seo_meta',
]);

const splitTopLevelCommaValues = (value, options = {}) => {
  const {
    bracketPairs = { '(': ')', '[': ']', '{': '}' },
  } = options;

  const values = [];
  let currentValue = '';
  let singleQuoteOpen = false;
  let doubleQuoteOpen = false;
  const stack = [];

  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    const nextCharacter = value[index + 1];

    if (singleQuoteOpen) {
      currentValue += character;
      if (character === "'" && nextCharacter === "'") {
        currentValue += nextCharacter;
        index += 1;
        continue;
      }
      if (character === "'") {
        singleQuoteOpen = false;
      }
      continue;
    }

    if (doubleQuoteOpen) {
      currentValue += character;
      if (character === '"' && nextCharacter === '"') {
        currentValue += nextCharacter;
        index += 1;
        continue;
      }
      if (character === '"') {
        doubleQuoteOpen = false;
      }
      continue;
    }

    if (character === "'") {
      singleQuoteOpen = true;
      currentValue += character;
      continue;
    }

    if (character === '"') {
      doubleQuoteOpen = true;
      currentValue += character;
      continue;
    }

    if (bracketPairs[character]) {
      stack.push(bracketPairs[character]);
      currentValue += character;
      continue;
    }

    if (stack.length > 0 && character === stack[stack.length - 1]) {
      stack.pop();
      currentValue += character;
      continue;
    }

    if (character === ',' && stack.length === 0) {
      values.push(currentValue.trim());
      currentValue = '';
      continue;
    }

    currentValue += character;
  }

  if (singleQuoteOpen || doubleQuoteOpen || stack.length > 0) {
    throw new Error('The SQL query has unclosed quotes or brackets.');
  }

  if (currentValue.trim()) {
    values.push(currentValue.trim());
  }

  return values;
};

const unquoteSqlString = (value) => {
  const trimmedValue = value.trim();

  if (!trimmedValue.startsWith("'") || !trimmedValue.endsWith("'")) {
    return trimmedValue;
  }

  return trimmedValue.slice(1, -1).replaceAll("''", "'");
};

const parsePgArrayLiteral = (value) => {
  const trimmedValue = value.trim();
  if (!trimmedValue.startsWith('{') || !trimmedValue.endsWith('}')) {
    return [];
  }

  const innerValue = trimmedValue.slice(1, -1).trim();
  if (!innerValue) {
    return [];
  }

  return splitTopLevelCommaValues(innerValue, { bracketPairs: {} }).map((item) => {
    const trimmedItem = item.trim();

    if (trimmedItem.startsWith('"') && trimmedItem.endsWith('"')) {
      return trimmedItem.slice(1, -1).replaceAll('""', '"');
    }

    return trimmedItem;
  });
};

const parseSqlLiteral = (token) => {
  const trimmedToken = token.trim();
  const normalizedToken = trimmedToken.toLowerCase();

  if (!trimmedToken) {
    return null;
  }

  if (normalizedToken === 'null') {
    return null;
  }

  if (normalizedToken === 'true') {
    return true;
  }

  if (normalizedToken === 'false') {
    return false;
  }

  if (/^array\s*\[/i.test(trimmedToken) && trimmedToken.endsWith(']')) {
    const innerValue = trimmedToken.replace(/^array\s*\[/i, '').slice(0, -1);
    if (!innerValue.trim()) {
      return [];
    }

    return splitTopLevelCommaValues(innerValue).map((item) => {
      const parsedItem = parseSqlLiteral(item);
      return parsedItem === null ? '' : String(parsedItem);
    });
  }

  if (trimmedToken.startsWith("'") && trimmedToken.endsWith("'")) {
    const stringValue = unquoteSqlString(trimmedToken);
    if (stringValue.startsWith('{') && stringValue.endsWith('}')) {
      return parsePgArrayLiteral(stringValue);
    }

    return stringValue;
  }

  if (/^-?\d+(\.\d+)?$/.test(trimmedToken)) {
    return Number(trimmedToken);
  }

  return trimmedToken;
};

export const splitSqlValuesTuples = (valuesBlock) => {
  const tuples = [];
  let currentTuple = '';
  let singleQuoteOpen = false;
  let doubleQuoteOpen = false;
  let parenDepth = 0;

  for (let index = 0; index < valuesBlock.length; index += 1) {
    const character = valuesBlock[index];
    const nextCharacter = valuesBlock[index + 1];

    if (singleQuoteOpen) {
      if (parenDepth > 0) {
        currentTuple += character;
      }
      if (character === "'" && nextCharacter === "'") {
        if (parenDepth > 0) {
          currentTuple += nextCharacter;
        }
        index += 1;
        continue;
      }
      if (character === "'") {
        singleQuoteOpen = false;
      }
      continue;
    }

    if (doubleQuoteOpen) {
      if (parenDepth > 0) {
        currentTuple += character;
      }
      if (character === '"' && nextCharacter === '"') {
        if (parenDepth > 0) {
          currentTuple += nextCharacter;
        }
        index += 1;
        continue;
      }
      if (character === '"') {
        doubleQuoteOpen = false;
      }
      continue;
    }

    if (character === "'") {
      singleQuoteOpen = true;
      if (parenDepth > 0) {
        currentTuple += character;
      }
      continue;
    }

    if (character === '"') {
      doubleQuoteOpen = true;
      if (parenDepth > 0) {
        currentTuple += character;
      }
      continue;
    }

    if (character === '(') {
      if (parenDepth > 0) {
        currentTuple += character;
      }
      parenDepth += 1;
      continue;
    }

    if (character === ')') {
      parenDepth -= 1;
      if (parenDepth === 0) {
        if (currentTuple.trim()) {
          tuples.push(currentTuple.trim());
        }
        currentTuple = '';
      } else if (parenDepth > 0) {
        currentTuple += character;
      } else {
        throw new Error('Mismatched closing parenthesis in SQL VALUES clause.');
      }
      continue;
    }

    if (parenDepth > 0) {
      currentTuple += character;
    }
  }

  if (singleQuoteOpen || doubleQuoteOpen || parenDepth !== 0) {
    throw new Error('The SQL query has unclosed quotes or parentheses.');
  }

  return tuples;
};

const SQL_INSERT_PATTERN =
  /insert\s+into\s+(?:public\.)?jobs\s*\(([\s\S]*?)\)\s*values\s*([\s\S]*?)(?=insert\s+into\s+(?:public\.)?jobs|$)/gi;

export const parseSqlInsertToRecords = (sqlQuery) => {
  const normalizedSql = String(sqlQuery || '').trim();
  if (!normalizedSql) {
    throw new Error('Please enter an SQL query.');
  }

  const matches = [...normalizedSql.matchAll(SQL_INSERT_PATTERN)];
  if (matches.length === 0) {
    throw new Error(
      'Use INSERT INTO public.jobs (...) VALUES (...) with single or multiple rows.'
    );
  }

  const allRecords = [];

  for (const match of matches) {
    const [, rawColumns, rawValues] = match;
    const columns = splitTopLevelCommaValues(rawColumns, { bracketPairs: {} }).map((column) =>
      column.trim().replace(/^"|"$/g, '').toLowerCase()
    );

    const tuples = splitSqlValuesTuples(rawValues);
    if (tuples.length === 0) {
      throw new Error('No VALUES found in SQL query.');
    }

    tuples.forEach((tuple) => {
      const values = splitTopLevelCommaValues(tuple);
      if (columns.length !== values.length) {
        throw new Error(
          `The number of SQL columns (${columns.length}) does not match the number of values (${values.length}) in job row #${allRecords.length + 1}.`
        );
      }

      const parsedRecord = {};
      columns.forEach((column, index) => {
        if (!SUPPORTED_JOB_COLUMNS.has(column)) {
          throw new Error(`The SQL column "${column}" is not supported in this importer.`);
        }
        parsedRecord[column] = parseSqlLiteral(values[index]);
      });

      // Constraint: All admin jobs should be in-platform application only unless explicitly set external
      if (parsedRecord.apply_mode === 'internal' || !parsedRecord.apply_mode) {
        parsedRecord.apply_mode = 'internal';
        parsedRecord.apply_link = null;
      }
      if (!parsedRecord.source_name) {
        parsedRecord.source_name = 'Admin Post';
      }
      if (!parsedRecord.status) {
        parsedRecord.status = 'published';
      }

      allRecords.push(parsedRecord);
    });
  }

  return allRecords;
};

export const parseSqlInsertToRecord = (sqlQuery) => {
  const records = parseSqlInsertToRecords(sqlQuery);
  if (!records.length) {
    throw new Error('No job records found in SQL query.');
  }
  return records[0];
};

export const formatJobsToSqlInsert = (jobs) => {
  const list = Array.isArray(jobs) ? jobs : [jobs];
  if (list.length === 0) return '';

  const columns = [
    'accepted_degrees', 'accepted_branches', 'required_education_status', 'required_experience',
  'required_skills', 'preferred_skills', 'required_candidate_locations', 'accepts_relocation', 'requirements_verified',
  'slug',
    'title',
    'company',
    'location',
    'category',
    'job_type',
    'work_mode',
    'experience',
    'is_fresher',
    'salary',
    'apply_mode',
    'apply_link',
    'short_description',
    'description',
    'responsibilities',
    'eligibility',
    'warning',
    'posted_at',
    'expires_at',
    'source_name',
    'source_url',
    'skills',
    'company_logo_url',
    'status',
    'is_featured',
  ];

  const escapeSqlValue = (val, col) => {
    if (col === 'apply_mode') return "'internal'";
    if (col === 'apply_link') return 'NULL';
    if (col === 'source_name') return "'Admin Post'";

    if (val === null || val === undefined || val === '') {
      if (['expires_at', 'source_url', 'company_logo_url'].includes(col)) {
        return 'NULL';
      }
      if (['responsibilities', 'eligibility', 'skills', 'accepted_degrees', 'accepted_branches', 'required_skills', 'preferred_skills', 'required_candidate_locations'].includes(col)) {
        return "'{}'";
      }
      if (['is_fresher', 'is_featured', 'accepts_relocation', 'requirements_verified'].includes(col)) {
        return 'false';
      }
      if (col === 'status') return "'published'";
      if (col === 'warning') return "'Never pay money to apply for any job.'";
      return 'NULL';
    }

    if (typeof val === 'boolean') {
      return val ? 'true' : 'false';
    }

    if (typeof val === 'number') {
      return String(val);
    }

    if (Array.isArray(val)) {
      if (val.length === 0) return "'{}'";
      const items = val
        .map((item) => String(item || '').trim())
        .filter(Boolean)
        .map((item) => `"${item.replace(/"/g, '""')}"`)
        .join(',');
      const pgLiteral = `{${items}}`.replaceAll("'", "''");
      return `'${pgLiteral}'`;
    }

    const str = String(val).replaceAll("'", "''");
    return `'${str}'`;
  };

  const rows = list.map((job) => {
    const rowValues = columns.map((col) => escapeSqlValue(job[col], col));
    return `(\n  ${rowValues.join(',\n  ')}\n)`;
  });

  return `INSERT INTO public.jobs (\n  ${columns.join(',\n  ')}\n) VALUES \n${rows.join(',\n')};`;
};

const normalizeLineItems = (value) =>
  Array.isArray(value)
    ? value.map((item) => String(item || '').trim()).filter(Boolean)
    : String(value || '')
        .split(/\r?\n/)
        .map((item) => item.trim())
        .filter(Boolean);

const normalizeText = (value) => String(value || '').trim();

const normalizeOptionalText = (value) => {
  const nextValue = normalizeText(value);
  return nextValue || null;
};

const toIsoString = (value) => {
  const normalized = normalizeText(value);
  if (!normalized) {
    return null;
  }

  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

const toBoolean = (value) => {
  if (typeof value === 'boolean') {
    return value;
  }

  const normalizedValue = String(value || '').trim().toLowerCase();
  return ['true', 't', '1', 'yes'].includes(normalizedValue);
};

const slugify = (value) =>
  normalizeText(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

export const createSuggestedSlug = ({ title, company, postedAt }) => {
  const parts = [title, company];
  const date = postedAt ? new Date(postedAt) : null;

  if (date && !Number.isNaN(date.getTime())) {
    parts.push(date.toISOString().slice(0, 10));
  }

  return slugify(parts.filter(Boolean).join(' '));
};

const invalidatePublicJobCache = () => {
  clearJobsCache();
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem('vizagJobs');
      window.sessionStorage.removeItem('vizagJobs_v2');
      window.sessionStorage.removeItem('vizagJobs_ig_v1');
    }
  } catch {
    // Storage access may be restricted
  }
  // Keep in sync with PUBLIC_JOBS_CACHE_KEY / INSTAGRAM_JOBS_CACHE_KEY
};

const INVALID_APPLY_TOKENS = /^(null|undefined|none|n\/a|na)$/i;

const isInvalidApplyLink = (value) => {
  const trimmed = normalizeText(value);
  return !trimmed || INVALID_APPLY_TOKENS.test(trimmed);
};

/** Normalize fetched / SEO jobs before insert (stable slug, required fields, valid apply link). */
export const sanitizeExternalJobForInsert = (values) => {
  const title = normalizeText(values?.title) || 'Job opening';
  const rawCompany = normalizeText(values?.company);
  const company = rawCompany || PUBLIC_JOB_DISPLAY.company;
  const slugCompany = companyNameForSlug(rawCompany) || 'role';
  const postedAt = values?.posted_at;
  let slug = normalizeText(values?.slug);
  if (!slug) {
    slug = createSuggestedSlug({ title, company: slugCompany, postedAt });
  }
  if (!slug) {
    slug = slugify(`${title}-${slugCompany}`);
  }

  let applyLink = normalizeText(values?.apply_link);
  if (isInvalidApplyLink(applyLink)) {
    applyLink = normalizeText(values?.source_url) || '';
  }

  const incomingSeoMeta =
    values?.seo_meta && typeof values.seo_meta === 'object' ? values.seo_meta : null;
  const incomingJsonLd =
    values?.json_ld && typeof values.json_ld === 'object'
      ? values.json_ld
      : incomingSeoMeta?.json_ld && typeof incomingSeoMeta.json_ld === 'object'
        ? incomingSeoMeta.json_ld
        : null;

  const {
    seo_source_context: _seoCtx,
    seo_optimized: _seoOpt,
    seo_custom_instructions: _seoInstr,
    seo_meta: _seoMeta,
    seo_show_preview: _seoPreview,
    linkedin_post_text: _post,
    needs_review: _review,
    is_likely_hiring_post: _hiring,
    source_kind: _kind,
    linkedin_post_preset: _liPreset,
    linkedin_post_preset_label: _liPresetLabel,
    ...rest
  } = values ?? {};

  const sanitized = {
    ...rest,
    title,
    company,
    slug,
    apply_link: applyLink || null,
    apply_mode: 'external',
    location: normalizeText(values?.location) || REQUIRED_DEFAULTS.location,
    category: normalizeText(values?.category) || 'General',
    job_type: normalizeText(values?.job_type) || 'Full-time',
    experience: normalizeText(values?.experience) || REQUIRED_DEFAULTS.experience,
    warning:
      normalizeText(values?.warning) ||
      'Verify job details on the employer site before sharing personal documents or payments. Never pay a fee to apply.',
    json_ld: incomingJsonLd,
    seo_meta: incomingSeoMeta,
    responsibilities: normalizeLineItems(values?.responsibilities),
    eligibility: normalizeLineItems(values?.eligibility),
    skills: normalizeLineItems(values?.skills),
    is_fresher: toBoolean(values?.is_fresher),
  };

  const classified = classifyJobRecord(sanitized);
  return sanitizeJobSeoRecord({
    ...sanitized,
    company: classified.company,
    category: classified.category,
    role:
      cleanJobRoleLabel(sanitized.role, 56) ||
      cleanJobRoleLabel(sanitized.title, 56) ||
      normalizeText(sanitized.title),
    is_fresher: classified.is_fresher,
    experience: classified.experience,
  });
};

const mapError = (error, fallbackMessage) => {
  if (error?.code === '23505' || error?.message?.toLowerCase().includes('duplicate key')) {
    return new Error('That slug already exists. Please adjust the slug and try again.');
  }
  if (error?.code === '23502') {
    return new Error(
      `Missing required field: ${error?.message || 'check title, company, category, and job type.'}`,
    );
  }

  return new Error(error?.message || fallbackMessage);
};

export const getEmptyJobForm = () => {
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);

  return {
    ...normalizeJobRequirements(),
    slug: '',
    title: '',
    company: '',
    location: REQUIRED_DEFAULTS.location,
    category: '',
    role: '',
    job_type: '',
    work_mode: '',
    experience: REQUIRED_DEFAULTS.experience,
    is_fresher: false,
    salary: '',
    apply_link: '',
    apply_mode: 'external',
    short_description: '',
    description: '',
    responsibilities: '',
    eligibility: '',
    warning: '',
    posted_at: localDate,
    expires_at: '',
    source_name: '',
    source_url: '',
    skills: '',
    company_logo_url: '',
    status: 'draft',
    is_featured: false,
    is_instagram: false,
    group_link: '',
  };
};

export const serializeJobForm = (values, statusOverride) => {
  const payload = {
    ...normalizeJobRequirements(values),
    slug: normalizeText(values.slug),
    title: normalizeText(values.title),
    company: normalizeText(values.company),
    location: normalizeText(values.location) || REQUIRED_DEFAULTS.location,
    category: normalizeText(values.category),
    role:
      cleanJobRoleLabel(values.role, 56) ||
      cleanJobRoleLabel(values.title, 56) ||
      normalizeText(values.title),
    job_type: normalizeText(values.job_type),
    work_mode: normalizeOptionalText(values.work_mode),
    experience: normalizeText(values.experience) || REQUIRED_DEFAULTS.experience,
    is_fresher: toBoolean(values.is_fresher),
    posted_at: toIsoString(values.posted_at) || new Date().toISOString(),
    expires_at: toIsoString(values.expires_at),
    status: statusOverride || values.status || 'draft',
    is_featured: toBoolean(values.is_featured),
    is_instagram: toBoolean(values.is_instagram),
    group_link: normalizeOptionalText(values.group_link),
    apply_mode: values.apply_mode === 'internal' ? 'internal' : 'external',
  };

  OPTIONAL_TEXT_FIELDS.forEach((field) => {
    if (!(field in payload)) {
      payload[field] = normalizeOptionalText(values[field]);
    }
  });

  MULTILINE_FIELDS.forEach((field) => {
    payload[field] = normalizeLineItems(values[field]);
  });

  if (values.json_ld && typeof values.json_ld === 'object' && !Array.isArray(values.json_ld)) {
    payload.json_ld = values.json_ld;
  }

  if (values.seo_meta && typeof values.seo_meta === 'object' && !Array.isArray(values.seo_meta)) {
    payload.seo_meta = values.seo_meta;
  }

  if (payload.apply_mode === 'internal') {
    payload.apply_link = null;
  }

  return payload;
};

export const deserializeJobForForm = (job) => {
  const formValues = getEmptyJobForm();

  return {
    ...formValues,
    ...job,
    posted_at: job.posted_at ? new Date(job.posted_at).toISOString().slice(0, 16) : formValues.posted_at,
    expires_at: job.expires_at ? new Date(job.expires_at).toISOString().slice(0, 16) : '',
    responsibilities: Array.isArray(job.responsibilities) ? job.responsibilities.join('\n') : '',
    eligibility: Array.isArray(job.eligibility) ? job.eligibility.join('\n') : '',
    skills: Array.isArray(job.skills) ? job.skills.join('\n') : '',
    is_fresher: Boolean(job.is_fresher),
    is_featured: Boolean(job.is_featured),
    is_instagram: Boolean(job.is_instagram),
    group_link: job.group_link || '',
  };
};

/**
 * Check whether a slug is already used by *another* job. Used by the SEO
 * approval dialog to surface unique-constraint collisions before the
 * UPDATE round-trip, instead of after a failed save.
 *
 * @param {string} slug
 * @param {string | null | undefined} excludeJobId  Job id to ignore (so
 *        re-saving a job with its existing slug returns false).
 * @returns {Promise<boolean>}
 */
export const isJobSlugTaken = async (slug, excludeJobId) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const trimmed = normalizeText(slug);
  if (!trimmed) return false;

  let query = supabase.from(JOBS_TABLE).select('id').eq('slug', trimmed).limit(1);
  if (excludeJobId) {
    query = query.neq('id', excludeJobId);
  }

  const { data, error } = await query;
  if (error) {
    throw mapError(error, 'Could not verify slug availability.');
  }
  return Array.isArray(data) && data.length > 0;
};

/** @typedef {'all' | 'admin' | 'employer' | 'platform'} AdminJobScope */

/**
 * True when source_name looks like an automated external-fetch / job-board scrape.
 * Admin posts often set a custom source_name (e.g. company or "Admin Post"), so we
 * must not treat every non-empty source_name as external.
 */
export const isExternalFetchSourceName = (sourceName) => {
  const name = String(sourceName || '')
    .trim()
    .toLowerCase();
  if (!name) {
    return false;
  }

  return name.includes('naukri') || name.includes('linkedin') || name.includes('indeed.com');
};

const applyAdminJobScope = (query, scope) => {
  if (scope === 'admin') {
    // Manually posted by admin: no employer owner, and not Naukri/LinkedIn scrape rows.
    return query
      .is('created_by', null)
      .or(
        [
          'source_name.is.null',
          'source_name.eq.',
          'and(source_name.not.ilike.%naukri%,source_name.not.ilike.%linkedin%,source_name.not.ilike.%indeed.com%)',
        ].join(','),
      );
  }

  if (scope === 'platform') {
    // Admin-created and externally fetched listings (no employer owner).
    return query.is('created_by', null);
  }

  if (scope === 'employer') {
    return query.not('created_by', 'is', null);
  }

  return query;
};

/**
 * @param {{ scope?: AdminJobScope }} [options]
 */
export const fetchAdminJobs = async (options = {}) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const scope = options.scope || 'all';

  let allData = [];
  let page = 0;
  const pageSize = 1000;

  while (true) {
    let query = supabase
      .from(JOBS_TABLE)
      .select('*')
      .order('posted_at', { ascending: false })
      .order('created_at', { ascending: false })
      .range(page * pageSize, (page + 1) * pageSize - 1);

    query = applyAdminJobScope(query, scope);

    const { data, error } = await query;

    if (error) {
      throw mapError(error, 'Could not load admin jobs.');
    }

    allData = allData.concat(data || []);
    if (!data || data.length < pageSize) break;
    page += 1;
  }

  return allData;
};

/** Lightweight reviewed-job requirements for the candidate browser. */
export const fetchCandidateMatchingJobs = async () => {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.from(JOBS_TABLE)
    .select('id,title,company,accepted_degrees,accepted_branches,required_education_status,required_experience,required_skills,preferred_skills,required_candidate_locations,accepts_relocation,requirements_verified')
    .eq('requirements_verified', true)
    .neq('status', 'archived')
    .order('posted_at', { ascending: false });
  if (error) throw mapError(error, 'Could not load reviewed job requirements.');
  return data || [];
};

/**
 * Active company vacancies for assigning suitable candidates.
 * Defaults to admin-created or employer-created vacancies only (excludes external scraped jobs like Naukri/LinkedIn).
 * Pass { includeExternal: true } to load all external scrapes.
 * @param {{ includeExternal?: boolean }} [options]
 */
export const fetchAllCompanyJobsForAssignment = async ({ includeExternal = false } = {}) => {
  if (!supabase) throw new Error('Supabase is not configured.');
  let query = supabase.from(JOBS_TABLE)
    .select('id,title,company,location,salary,status,posted_at,accepted_degrees,accepted_branches,required_education_status,required_experience,required_skills,preferred_skills,required_candidate_locations,accepts_relocation,requirements_verified,created_by,source_name')
    .neq('status', 'archived')
    .order('company', { ascending: true })
    .order('posted_at', { ascending: false });

  if (!includeExternal) {
    // Only employer-created or admin-created jobs (excludes external job-board scrapes like Naukri/LinkedIn/Indeed)
    query = query.or(
      [
        'created_by.not.is.null',
        'source_name.is.null',
        'source_name.eq.',
        'and(source_name.not.ilike.%naukri%,source_name.not.ilike.%linkedin%,source_name.not.ilike.%indeed%)',
      ].join(','),
    );
  }

  const { data, error } = await query;
  if (error) throw mapError(error, 'Could not load company vacancies.');
  return data || [];
};

/** Manually posted admin listings (excludes employer + external-fetch jobs). */
export const fetchAdminCreatedJobs = () => fetchAdminJobs({ scope: 'admin' });

/** Admin-created and externally fetched listings (used for fetch-page dedup). */
export const fetchAdminPlatformJobs = () => fetchAdminJobs({ scope: 'platform' });

/** Employer-submitted listings pending admin review or already published. */
export const fetchEmployerSubmittedJobs = () => fetchAdminJobs({ scope: 'employer' });

/** Route back to the correct admin jobs list for a job row. */
export const getAdminJobsListPath = (job) => (job?.created_by ? '/admin/jobs' : '/admin/admin-jobs');

/**
 * Assign one or more jobs to an employer account (sets jobs.created_by).
 * Optionally syncs jobs.company to the employer company name when available (default true).
 * @param {{ jobIds: string[], employerUserId: string, syncCompanyName?: boolean }} params
 */
export const assignJobsToEmployer = async ({ jobIds, employerUserId, syncCompanyName = true }) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const ids = Array.isArray(jobIds) ? [...new Set(jobIds.filter(Boolean))] : [];
  const ownerId = String(employerUserId || '').trim();

  if (ids.length === 0) {
    throw new Error('Select at least one job to assign.');
  }
  if (!ownerId) {
    throw new Error('Select an employer to assign jobs to.');
  }

  const { data: employer, error: employerError } = await supabase
    .from('employer_profiles')
    .select('user_id, company_name, is_active')
    .eq('user_id', ownerId)
    .maybeSingle();

  if (employerError) {
    throw mapError(employerError, 'Could not load the selected employer.');
  }
  if (!employer?.user_id) {
    throw new Error('Employer not found.');
  }
  if (employer.is_active === false) {
    throw new Error('That employer account is deactivated. Activate it before assigning jobs.');
  }

  const companyName = String(employer.company_name || '').trim();
  const updates = {
    created_by: ownerId,
    updated_at: new Date().toISOString(),
  };
  if (syncCompanyName && companyName) {
    updates.company = companyName;
  }

  const { data, error } = await supabase
    .from(JOBS_TABLE)
    .update(updates)
    .in('id', ids)
    .select('*');

  if (error) {
    throw mapError(error, 'Could not assign jobs to the employer.');
  }

  invalidatePublicJobCache();
  return data || [];
};

/**
 * Move jobs back to admin ownership (clears jobs.created_by).
 * Employer can no longer see or manage these jobs.
 * @param {{ jobIds: string[] }} params
 */
export const moveJobsToAdmin = async ({ jobIds }) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const ids = Array.isArray(jobIds) ? [...new Set(jobIds.filter(Boolean))] : [];
  if (ids.length === 0) {
    throw new Error('Select at least one job to move to admin.');
  }

  const { data, error } = await supabase
    .from(JOBS_TABLE)
    .update({
      created_by: null,
      updated_at: new Date().toISOString(),
    })
    .in('id', ids)
    .select('*');

  if (error) {
    throw mapError(error, 'Could not move jobs to admin.');
  }

  invalidatePublicJobCache();
  return data || [];
};

export const fetchAdminJobById = async (jobId) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { data, error } = await supabase
    .from(JOBS_TABLE)
    .select('*')
    .eq('id', jobId)
    .maybeSingle();

  if (error) {
    throw mapError(error, 'Could not load the selected job.');
  }

  if (!data) {
    throw new Error('Job not found.');
  }

  return data;
};

export const createAdminJob = async (values, statusOverride) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const publishStatus = String(statusOverride ?? values?.status ?? 'draft').trim().toLowerCase();
  if (publishStatus === 'published') {
    const blockReason = getJobPublishBlockReason(values);
    if (blockReason) {
      throw new Error(`Cannot publish: ${blockReason}. Edit the job or skip it.`);
    }
  }

  const sanitized = sanitizeExternalJobForInsert(values);
  let payload = serializeJobForm(sanitized, statusOverride);

  if (shouldUseSystemPostedAtOnPublish(statusOverride, values?.status)) {
    payload = applySystemPostedAtToPayload(payload);
  }

  if (!payload.title || !payload.company || !payload.slug) {
    throw new Error('Missing title, company, or slug. Edit the job or re-run Make SEO, then publish again.');
  }
  if (!payload.category || !payload.job_type) {
    throw new Error('Missing category or job type. Edit the job before publishing.');
  }
  if (!payload.role) {
    throw new Error('Missing role. Edit the job before publishing.');
  }

  // Direct duplicate guard: check if apply_link or slug already exists in database
  if (payload.apply_link) {
    const { data: existingByApply } = await supabase
      .from(JOBS_TABLE)
      .select('id, slug, title')
      .or(`apply_link.eq.${payload.apply_link},source_url.eq.${payload.apply_link}`)
      .limit(1);
    if (existingByApply && existingByApply.length > 0) {
      throw new Error(`Duplicate job rejected: apply link already exists in job "${existingByApply[0].title}" (${existingByApply[0].slug}).`);
    }
  }

  if (payload.slug) {
    const { data: existingBySlug } = await supabase
      .from(JOBS_TABLE)
      .select('id, slug, title')
      .eq('slug', payload.slug)
      .limit(1);
    if (existingBySlug && existingBySlug.length > 0) {
      throw new Error(`Duplicate job rejected: slug "${payload.slug}" already exists in job "${existingBySlug[0].title}".`);
    }
  }

  const insertOnce = (row) => supabase.from(JOBS_TABLE).insert(row).select('*').single();

  let { data, error } = await insertOnce(payload);

  if (error) {
    throw mapError(error, 'Could not create the job.');
  }

  invalidatePublicJobCache();
  return rememberPublishedJob(data);
};

export const createAdminJobs = async (jobsList, statusOverride) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  const items = Array.isArray(jobsList) ? jobsList : [jobsList];
  if (items.length === 0) {
    throw new Error('No jobs to create.');
  }

  const created = [];
  for (const job of items) {
    const jobWithInPlatform = {
      ...job,
      apply_mode: 'internal',
      apply_link: null,
      source_name: job.source_name || 'Admin Post',
    };
    const saved = await createAdminJob(
      jobWithInPlatform,
      statusOverride || job.status || 'published'
    );
    created.push(saved);
  }
  return created;
};

export const createAdminJobsFromSql = async (sqlQuery) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const parsedRecords = parseSqlInsertToRecords(sqlQuery);
  if (parsedRecords.length === 0) {
    throw new Error('No valid job records found in SQL query.');
  }

  const createdJobs = [];

  for (let index = 0; index < parsedRecords.length; index += 1) {
    const parsedRecord = parsedRecords[index];
    let payload = serializeJobForm(parsedRecord, parsedRecord.status || undefined);

    if (shouldUseSystemPostedAtOnPublish(payload.status, parsedRecord.status)) {
      payload = applySystemPostedAtToPayload(payload);
    }

    if (!payload.title || !payload.company) {
      throw new Error(`Job #${index + 1} is missing title or company.`);
    }

    if (!payload.slug) {
      payload.slug = createSuggestedSlug({
        title: payload.title,
        company: payload.company,
        postedAt: payload.posted_at,
      });
    }

    const insertOnce = (row) => supabase.from(JOBS_TABLE).insert(row).select('*').single();

    let { data, error } = await insertOnce(payload);

    if (error) {
      throw mapError(error, `Could not create job #${index + 1} (${payload.title}) from SQL.`);
    }

    createdJobs.push(rememberPublishedJob(data));
  }

  invalidatePublicJobCache();
  return createdJobs;
};

export const createAdminJobFromSql = async (sqlQuery) => {
  const jobs = await createAdminJobsFromSql(sqlQuery);
  return jobs[0];
};

export const updateAdminJob = async (jobId, values, statusOverride) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const payload = serializeJobForm(values, statusOverride);

  const nextPayload = shouldUseSystemPostedAtOnPublish(statusOverride, values?.status)
    ? applySystemPostedAtToPayload(payload)
    : payload;

  const { data, error } = await supabase
    .from(JOBS_TABLE)
    .update(nextPayload)
    .eq('id', jobId)
    .select('*')
    .single();

  if (error) {
    throw mapError(error, 'Could not update the job.');
  }

  invalidatePublicJobCache();
  return rememberPublishedJob(data);
};

export const updateAdminJobStatus = async (jobId, status) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  let patch = { status };

  if (status === 'published') {
    const { data: existing, error: fetchError } = await supabase
      .from(JOBS_TABLE)
      .select('status, json_ld, seo_meta')
      .eq('id', jobId)
      .maybeSingle();

    if (fetchError) {
      throw mapError(fetchError, 'Could not load the job before publishing.');
    }

    if (shouldUseSystemPostedAtOnPublish('published', existing?.status)) {
      patch = applySystemPostedAtToPayload({
        status,
        json_ld: existing?.json_ld ?? null,
        seo_meta: existing?.seo_meta ?? null,
      });
    }
  }

  const { data, error } = await supabase
    .from(JOBS_TABLE)
    .update(patch)
    .eq('id', jobId)
    .select('*')
    .single();

  if (error) {
    throw mapError(error, 'Could not update the job status.');
  }

  invalidatePublicJobCache();
  return rememberPublishedJob(data);
};

export const updateAdminJobExpiry = async (jobId, expiresAtIsoOrNull) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { data, error } = await supabase
    .from(JOBS_TABLE)
    .update({ expires_at: expiresAtIsoOrNull })
    .eq('id', jobId)
    .select('*')
    .single();

  if (error) {
    throw mapError(error, 'Could not update the job expiry date.');
  }

  invalidatePublicJobCache();
  return rememberPublishedJob(data);
};

export const approveAdminJob = async (jobId) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error('You must be signed in as an admin.');
  }

  const now = getSystemPostedAtIso();
  const { data: existing, error: fetchError } = await supabase
    .from(JOBS_TABLE)
    .select('json_ld, seo_meta')
    .eq('id', jobId)
    .maybeSingle();

  if (fetchError) {
    throw mapError(fetchError, 'Could not load the job before approval.');
  }

  const publishPatch = applySystemPostedAtToPayload({
    status: 'published',
    posted_at: now,
    json_ld: existing?.json_ld ?? null,
    seo_meta: existing?.seo_meta ?? null,
  });

  const { data, error } = await supabase
    .from(JOBS_TABLE)
    .update({
      ...publishPatch,
      reviewed_at: now,
      reviewed_by: user.id,
      rejection_reason: null,
    })
    .eq('id', jobId)
    .select('*')
    .single();

  if (error) {
    throw mapError(error, 'Could not approve the job.');
  }

  invalidatePublicJobCache();
  return rememberPublishedJob(data);
};

export const approveAdminJobsBulk = async (jobIds) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const ids = Array.isArray(jobIds) ? [...new Set(jobIds.filter(Boolean))] : [];
  if (ids.length === 0) {
    return [];
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error('You must be signed in as an admin.');
  }

  const now = getSystemPostedAtIso();
  const { data: existingRows, error: fetchError } = await supabase
    .from(JOBS_TABLE)
    .select('id, json_ld, seo_meta')
    .in('id', ids);

  if (fetchError) {
    throw mapError(fetchError, 'Could not load jobs before bulk approval.');
  }

  const rowById = new Map((existingRows || []).map((row) => [row.id, row]));
  const updatedRows = [];

  for (const id of ids) {
    const existing = rowById.get(id);
    const publishPatch = applySystemPostedAtToPayload({
      status: 'published',
      posted_at: now,
      json_ld: existing?.json_ld ?? null,
      seo_meta: existing?.seo_meta ?? null,
    });

    const { data, error } = await supabase
      .from(JOBS_TABLE)
      .update({
        ...publishPatch,
        reviewed_at: now,
        reviewed_by: user.id,
        rejection_reason: null,
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      throw mapError(error, 'Could not approve one of the selected jobs.');
    }

    updatedRows.push(rememberPublishedJob(data));
  }

  invalidatePublicJobCache();
  return updatedRows;
};

export const archiveAdminJobsBulk = async (jobIds) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const ids = Array.isArray(jobIds) ? [...new Set(jobIds.filter(Boolean))] : [];
  if (ids.length === 0) {
    return [];
  }

  const { data, error } = await supabase
    .from(JOBS_TABLE)
    .update({
      status: 'archived',
      updated_at: new Date().toISOString(),
    })
    .in('id', ids)
    .select('*');

  if (error) {
    throw mapError(error, 'Could not archive selected jobs.');
  }

  invalidatePublicJobCache();
  return data || [];
};

export const rejectAdminJob = async (jobId, rejectionReason = '') => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error('You must be signed in as an admin.');
  }

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from(JOBS_TABLE)
    .update({
      status: 'archived',
      reviewed_at: now,
      reviewed_by: user.id,
      rejection_reason: normalizeOptionalText(rejectionReason),
    })
    .eq('id', jobId)
    .select('*')
    .single();

  if (error) {
    throw mapError(error, 'Could not reject the job.');
  }

  invalidatePublicJobCache();
  return data;
};

export const toggleAdminJobFeatured = async (jobId, isFeatured) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { data, error } = await supabase
    .from(JOBS_TABLE)
    .update({ is_featured: isFeatured })
    .eq('id', jobId)
    .select('*')
    .single();

  if (error) {
    throw mapError(error, 'Could not update featured status.');
  }

  invalidatePublicJobCache();
  return data;
};

export const toggleAdminJobInstagram = async (jobId, isInstagram) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { data, error } = await supabase
    .from(JOBS_TABLE)
    .update({ is_instagram: isInstagram })
    .eq('id', jobId)
    .select('*')
    .single();

  if (error) {
    throw mapError(error, 'Could not update Instagram listing.');
  }

  invalidatePublicJobCache();
  return data;
};

export const updateAdminJobGroupLink = async (jobId, groupLink) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const trimmed = String(groupLink || '').trim();

  const { data, error } = await supabase
    .from(JOBS_TABLE)
    .update({ group_link: trimmed || null })
    .eq('id', jobId)
    .select('*')
    .single();

  if (error) {
    throw mapError(error, 'Could not update group link.');
  }

  invalidatePublicJobCache();
  return data;
};

const normalizeOldJobsPreview = (data, olderThanDays, scope) => {
  const adminCount = Number(data?.admin_count ?? 0);
  const employerCount = Number(data?.employer_count ?? 0);
  return {
    olderThanDays: Number(data?.older_than_days ?? olderThanDays),
    scope: String(data?.scope || scope || 'external'),
    cutoffAt: data?.cutoff_at || null,
    totalCount: Number(data?.total_count ?? 0),
    adminCount,
    employerCount,
    protectedCount: Number(data?.protected_count ?? adminCount + employerCount),
    externalCount: Number(data?.external_count ?? 0),
    publishedCount: Number(data?.published_count ?? 0),
    archivedCount: Number(data?.archived_count ?? 0),
    draftPendingCount: Number(data?.draft_pending_count ?? 0),
    applicationsCount: Number(data?.applications_count ?? 0),
    questionsCount: Number(data?.questions_count ?? 0),
  };
};

export const previewOldJobsDelete = async ({
  olderThanDays = ADMIN_DELETE_OLD_JOBS_AFTER_DAYS,
  scope = 'external',
} = {}) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const days = Math.max(1, Number(olderThanDays) || ADMIN_DELETE_OLD_JOBS_AFTER_DAYS);
  const { data, error } = await supabase.rpc('preview_old_jobs_delete', {
    older_than_days: days,
    p_scope: scope,
  });

  if (error) {
    throw mapError(error, 'Could not load old jobs summary.');
  }

  return normalizeOldJobsPreview(data, days, scope);
};

export const deleteOldJobs = async ({
  olderThanDays = ADMIN_DELETE_OLD_JOBS_AFTER_DAYS,
  scope = 'external',
} = {}) => {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const days = Math.max(1, Number(olderThanDays) || ADMIN_DELETE_OLD_JOBS_AFTER_DAYS);
  const { data, error } = await supabase.rpc('delete_old_jobs', {
    older_than_days: days,
    p_scope: scope,
  });

  if (error) {
    throw mapError(error, 'Could not delete old jobs.');
  }

  invalidatePublicJobCache();
  return {
    deletedCount: Number(data?.deleted_count ?? 0),
    olderThanDays: Number(data?.older_than_days ?? days),
    scope: String(data?.scope || scope || 'external'),
    cutoffAt: data?.cutoff_at || null,
  };
};
