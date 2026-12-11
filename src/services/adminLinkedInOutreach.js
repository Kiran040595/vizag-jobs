import { supabase } from '../lib/supabaseClient.js';
import { createAdminJob } from './adminJobs.js';
import { seoOptimizeExternalJob } from './externalJobFetch.js';
import {
  cleanLeadCompanyName,
  extractEmailDomain,
  extractLinkedInLeadFromJob,
  findMatchingWhitelistEntry,
  isValidEmailAddress,
  normalizeCompanyKey,
} from '../lib/linkedinLeadExtractor.js';
import { recoverPublishableFieldsFromOriginal } from '../lib/jobPublishQuality.js';

const getViteEnv = () =>
  (typeof import.meta !== 'undefined' && import.meta.env) ||
  (typeof globalThis !== 'undefined' && globalThis.process?.env) ||
  {};

export function getSendLinkedInProposalUrl() {
  const env = getViteEnv();
  const base = env.VITE_SUPABASE_URL?.trim()?.replace(/\/$/, '');
  if (!base) return '';
  return `${base}/functions/v1/send-linkedin-proposal`;
}

function assertSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  return supabase;
}

export async function fetchLinkedInLeads() {
  const client = assertSupabase();
  const { data, error } = await client
    .from('linkedin_leads')
    .select('*')
    .order('fetched_at', { ascending: false })
    .limit(500);

  if (error) {
    throw new Error(error.message || 'Could not load LinkedIn leads.');
  }
  return data || [];
}

export async function fetchWhitelistEntries() {
  const client = assertSupabase();
  const { data, error } = await client
    .from('linkedin_outreach_whitelist')
    .select('*')
    .order('last_job_detected_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Could not load whitelisted companies.');
  }
  return data || [];
}

export async function fetchOutreachEmails() {
  const client = assertSupabase();
  const { data, error } = await client
    .from('linkedin_outreach_emails')
    .select('*, whitelist:linkedin_outreach_whitelist(company_name, email), lead:linkedin_leads(job_title, source_url)')
    .order('sent_at', { ascending: false })
    .limit(300);

  if (error) {
    throw new Error(error.message || 'Could not load proposal email logs.');
  }
  return data || [];
}

export async function fetchOutreachSettings() {
  const client = assertSupabase();
  const { data, error } = await client
    .from('linkedin_outreach_settings')
    .select('*')
    .eq('id', 'default')
    .maybeSingle();

  if (error) {
    throw new Error(error.message || 'Could not load outreach settings.');
  }
  return data;
}

export async function saveOutreachSettings(patch) {
  const client = assertSupabase();
  const { data, error } = await client
    .from('linkedin_outreach_settings')
    .upsert({
      id: 'default',
      ...patch,
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message || 'Could not save outreach settings.');
  }
  return data;
}

export async function updateLinkedInLeadFields(leadId, fields) {
  const client = assertSupabase();
  const companyName = cleanLeadCompanyName(fields.company_name);
  const primaryEmail = String(fields.primary_email || '').trim().toLowerCase() || null;

  const { data, error } = await client
    .from('linkedin_leads')
    .update({
      primary_email: primaryEmail,
      company_name: companyName,
      normalized_company_name: normalizeCompanyKey(companyName),
      job_title: String(fields.job_title || 'Job opening').trim() || 'Job opening',
      job_description: String(fields.job_description || '').trim() || null,
    })
    .eq('id', leadId)
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message || 'Could not update lead details.');
  }
  return data;
}

export async function sendLinkedInProposal(accessToken, payload) {
  const url = getSendLinkedInProposalUrl();
  const anon = getViteEnv().VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !anon) {
    throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY.');
  }
  if (!accessToken) {
    throw new Error('Admin session required to send proposals.');
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anon,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.ok === false) {
    throw new Error(data?.error || `Failed to send proposal email (${res.status}).`);
  }
  return data;
}

export async function whitelistLeadDirectly(lead, { email, companyName }) {
  const client = assertSupabase();
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!isValidEmailAddress(cleanEmail)) {
    throw new Error('Please enter a valid recruiter/company email address.');
  }

  const cleanCompany = cleanLeadCompanyName(companyName || lead?.company_name);
  const normCompany = normalizeCompanyKey(cleanCompany);
  const nowIso = new Date().toISOString();

  const { data: existing } = await client
    .from('linkedin_outreach_whitelist')
    .select('*')
    .ilike('email', cleanEmail)
    .maybeSingle();

  let whitelistRow;
  if (existing) {
    const { data, error } = await client
      .from('linkedin_outreach_whitelist')
      .update({
        company_name: cleanCompany !== 'Unknown' ? cleanCompany : existing.company_name,
        normalized_company_name: normCompany || existing.normalized_company_name,
        status: 'whitelisted',
        first_whitelisted_at: existing.first_whitelisted_at || nowIso,
      })
      .eq('id', existing.id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    whitelistRow = data;
  } else {
    const { data, error } = await client
      .from('linkedin_outreach_whitelist')
      .insert({
        company_name: cleanCompany,
        normalized_company_name: normCompany,
        email: cleanEmail,
        email_domain: extractEmailDomain(cleanEmail),
        status: 'whitelisted',
        first_whitelisted_at: nowIso,
        jobs_detected_count: lead?.id ? 1 : 0,
        last_job_detected_at: lead?.id ? nowIso : null,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    whitelistRow = data;
  }

  if (lead?.id) {
    await client
      .from('linkedin_leads')
      .update({
        primary_email: cleanEmail,
        company_name: cleanCompany,
        normalized_company_name: normCompany,
        review_status: 'whitelisted',
        whitelist_id: whitelistRow.id,
        reviewed_at: nowIso,
      })
      .eq('id', lead.id);
  }

  return whitelistRow;
}

export async function ignoreOrBlockLead(lead, { block = false, email = '', companyName = '' } = {}) {
  const client = assertSupabase();
  const nowIso = new Date().toISOString();
  let whitelistId = lead?.whitelist_id || null;

  if (block) {
    const targetEmail = String(email || lead?.primary_email || '').trim().toLowerCase();
    const cleanCo = cleanLeadCompanyName(companyName || lead?.company_name);
    const normCo = normalizeCompanyKey(cleanCo);
    const syntheticOrRealEmail = isValidEmailAddress(targetEmail)
      ? targetEmail
      : `blocked+${normCo || lead.id}@blocked.invalid`;

    const { data: existing } = await client
      .from('linkedin_outreach_whitelist')
      .select('id')
      .ilike('email', syntheticOrRealEmail)
      .maybeSingle();

    if (existing?.id) {
      await client
        .from('linkedin_outreach_whitelist')
        .update({ status: 'blocked', company_name: cleanCo, normalized_company_name: normCo })
        .eq('id', existing.id);
      whitelistId = existing.id;
    } else {
      const { data: inserted } = await client
        .from('linkedin_outreach_whitelist')
        .insert({
          company_name: cleanCo,
          normalized_company_name: normCo,
          email: syntheticOrRealEmail,
          email_domain: extractEmailDomain(syntheticOrRealEmail),
          status: 'blocked',
        })
        .select('id')
        .single();
      whitelistId = inserted?.id || null;
    }
  }

  const { data, error } = await client
    .from('linkedin_leads')
    .update({
      review_status: 'ignored',
      whitelist_id: whitelistId,
      reviewed_at: nowIso,
    })
    .eq('id', lead.id)
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message || 'Could not ignore lead.');
  }
  return data;
}

export async function updateWhitelistEntry(whitelistId, patch) {
  const client = assertSupabase();
  const updateBody = { ...patch };
  if (typeof patch.company_name === 'string') {
    updateBody.company_name = cleanLeadCompanyName(patch.company_name);
    updateBody.normalized_company_name = normalizeCompanyKey(updateBody.company_name);
  }
  if (typeof patch.email === 'string') {
    const email = patch.email.trim().toLowerCase();
    if (!isValidEmailAddress(email)) {
      throw new Error('Invalid email address.');
    }
    updateBody.email = email;
    updateBody.email_domain = extractEmailDomain(email);
  }

  const { data, error } = await client
    .from('linkedin_outreach_whitelist')
    .update(updateBody)
    .eq('id', whitelistId)
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message || 'Could not update whitelist entry.');
  }
  return data;
}

export async function publishLeadToSite(accessToken, lead, { status = 'published', runSeo = true } = {}) {
  const client = assertSupabase();
  const raw = lead.raw_payload && typeof lead.raw_payload === 'object' ? lead.raw_payload : {};
  const baseJob = {
    slug: raw.slug || '',
    title: lead.job_title,
    company: lead.company_name,
    location: lead.location || 'Visakhapatnam',
    category: raw.category || 'General',
    job_type: raw.job_type || 'Full-time',
    work_mode: raw.work_mode || null,
    experience: lead.experience || '',
    is_fresher: Boolean(raw.is_fresher),
    salary: lead.salary || null,
    apply_link: lead.apply_link || (lead.primary_email ? `mailto:${lead.primary_email}` : lead.source_url),
    source_url: lead.source_url || lead.apply_link || '',
    source_name: 'linkedin.com',
    source_kind: lead.source_kind,
    posted_at: lead.posted_at || new Date().toISOString(),
    short_description: (lead.job_description || '').slice(0, 240),
    description: lead.job_description || '',
    linkedin_post_text: lead.source_kind === 'linkedin_post' ? lead.job_description || '' : null,
    responsibilities: Array.isArray(raw.responsibilities) ? raw.responsibilities : [],
    eligibility: Array.isArray(raw.eligibility) ? raw.eligibility : [],
    skills: Array.isArray(raw.skills) ? raw.skills : [],
  };

  let finalJob = baseJob;
  if (runSeo && accessToken) {
    const seoRes = await seoOptimizeExternalJob(accessToken, baseJob);
    if (seoRes?.job) {
      finalJob = recoverPublishableFieldsFromOriginal(baseJob, seoRes.job);
    }
  }

  const savedJob = await createAdminJob(finalJob, status);
  const nowIso = new Date().toISOString();

  const { data: updatedLead, error: leadErr } = await client
    .from('linkedin_leads')
    .update({
      review_status: 'published_to_site',
      published_job_id: savedJob.id,
      reviewed_at: nowIso,
    })
    .eq('id', lead.id)
    .select('*')
    .single();

  if (leadErr) {
    throw new Error(leadErr.message || 'Job published, but could not update lead status.');
  }

  return { savedJob, updatedLead };
}

/**
 * Save browser-fetched LinkedIn items directly into `linkedin_leads` (instead of `public.jobs`),
 * matching against existing leads & `linkedin_outreach_whitelist`.
 */
export async function saveFetchedLinkedInJobsAsLeads(siteJobs = [], accessToken = '') {
  const client = assertSupabase();
  const [existingLeads, whitelist] = await Promise.all([
    fetchLinkedInLeads(),
    fetchWhitelistEntries(),
  ]);

  const existingKeys = new Set(existingLeads.map((row) => String(row.dedupe_key || '').toLowerCase()));
  const seenBatch = new Set();
  const nowIso = new Date().toISOString();

  const summary = {
    fetched: siteJobs.length,
    savedPendingReview: 0,
    matchedWhitelisted: 0,
    proposalsSent: 0,
    skippedDuplicates: 0,
    ignoredBlocked: 0,
  };

  for (const job of siteJobs) {
    const lead = extractLinkedInLeadFromJob(job);
    const key = String(lead.dedupe_key || '').toLowerCase();
    if (!key || seenBatch.has(key) || existingKeys.has(key)) {
      summary.skippedDuplicates += 1;
      continue;
    }
    seenBatch.add(key);

    const matched = findMatchingWhitelistEntry(lead, whitelist);

    if (matched && matched.status === 'blocked') {
      await client.from('linkedin_leads').insert({
        ...lead,
        review_status: 'ignored',
        whitelist_id: matched.id,
        fetched_at: nowIso,
        reviewed_at: nowIso,
      });
      summary.ignoredBlocked += 1;
      continue;
    }

    if (matched && matched.status === 'whitelisted') {
      const { data: insertedLead } = await client
        .from('linkedin_leads')
        .insert({
          ...lead,
          review_status: 'whitelisted',
          whitelist_id: matched.id,
          fetched_at: nowIso,
          reviewed_at: nowIso,
        })
        .select('*')
        .single();

      const nextCount = Number(matched.jobs_detected_count || 0) + 1;
      await client
        .from('linkedin_outreach_whitelist')
        .update({ jobs_detected_count: nextCount, last_job_detected_at: nowIso })
        .eq('id', matched.id);
      matched.jobs_detected_count = nextCount;
      matched.last_job_detected_at = nowIso;

      summary.matchedWhitelisted += 1;

      const targetEmail =
        (isValidEmailAddress(lead.primary_email) ? lead.primary_email : null) ||
        (isValidEmailAddress(matched.email) ? matched.email : null);
      if (targetEmail && accessToken) {
        try {
          const res = await sendLinkedInProposal(accessToken, {
            action: 'new_job_followup',
            lead_id: insertedLead?.id || null,
            whitelist_id: matched.id,
            to_email: targetEmail,
            company_name: matched.company_name || lead.company_name,
            job_title: lead.job_title,
            author_name: lead.author_name,
            source_url: lead.source_url,
          });
          if (!res?.skipped_cooldown) {
            summary.proposalsSent += 1;
          }
        } catch {
          /* Logged inside send-linkedin-proposal */
        }
      }
      continue;
    }

    await client.from('linkedin_leads').insert({
      ...lead,
      review_status: 'pending_review',
      fetched_at: nowIso,
    });
    summary.savedPendingReview += 1;
  }

  return summary;
}
