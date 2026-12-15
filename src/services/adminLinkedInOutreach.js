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
  normalizeIndianPhone,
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
  const [pendingRes, recentRes] = await Promise.all([
    client
      .from('linkedin_leads')
      .select('*')
      .eq('review_status', 'pending_review')
      .order('fetched_at', { ascending: false })
      .limit(1000),
    client
      .from('linkedin_leads')
      .select('*')
      .neq('review_status', 'pending_review')
      .order('fetched_at', { ascending: false })
      .limit(500),
  ]);

  if (pendingRes.error) {
    throw new Error(pendingRes.error.message || 'Could not load pending LinkedIn leads.');
  }
  if (recentRes.error) {
    throw new Error(recentRes.error.message || 'Could not load LinkedIn leads.');
  }

  return [...(pendingRes.data || []), ...(recentRes.data || [])].sort(
    (a, b) => Date.parse(b.fetched_at || b.created_at || '') - Date.parse(a.fetched_at || a.created_at || ''),
  );
}

async function fetchAllLeadDedupeKeys(client) {
  const keys = new Set();
  const pageSize = 1000;
  let page = 0;

  while (true) {
    const { data, error } = await client
      .from('linkedin_leads')
      .select('dedupe_key')
      .range(page * pageSize, (page + 1) * pageSize - 1);

    if (error) {
      throw new Error(error.message || 'Could not load existing lead keys.');
    }
    for (const row of data || []) {
      if (row?.dedupe_key) {
        keys.add(String(row.dedupe_key).toLowerCase());
      }
    }
    if (!data || data.length < pageSize) {
      break;
    }
    page += 1;
  }

  return keys;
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
  const primaryPhone =
    normalizeIndianPhone(fields.primary_phone) || String(fields.primary_phone || '').trim() || null;
  const whatsappNumber =
    normalizeIndianPhone(fields.whatsapp_number) || String(fields.whatsapp_number || '').trim() || null;
  const authorName = String(fields.author_name || '').trim() || null;

  const { data, error } = await client
    .from('linkedin_leads')
    .update({
      primary_email: primaryEmail,
      primary_phone: primaryPhone,
      whatsapp_number: whatsappNumber,
      author_name: authorName,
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

export async function whitelistLeadDirectly(
  lead,
  { email, companyName, hrName, phone, whatsappNumber } = {},
) {
  const client = assertSupabase();
  const cleanEmail = String(email || lead?.primary_email || '').trim().toLowerCase();
  const validEmail = isValidEmailAddress(cleanEmail) ? cleanEmail : null;
  const cleanPhone =
    normalizeIndianPhone(phone ?? lead?.primary_phone) ||
    String(phone ?? lead?.primary_phone ?? '').trim() ||
    null;
  const cleanWhatsapp =
    normalizeIndianPhone(whatsappNumber ?? lead?.whatsapp_number) ||
    String(whatsappNumber ?? lead?.whatsapp_number ?? '').trim() ||
    null;

  if (!validEmail && !cleanPhone && !cleanWhatsapp) {
    throw new Error('Please enter at least a valid email, phone number, or WhatsApp number to save this contact.');
  }

  const cleanCompany = cleanLeadCompanyName(companyName || lead?.company_name);
  const cleanHrName = String(hrName ?? lead?.author_name ?? '').trim() || null;
  const normCompany = normalizeCompanyKey(cleanCompany);
  const nowIso = new Date().toISOString();

  let existing = null;
  if (validEmail) {
    const { data } = await client
      .from('linkedin_outreach_whitelist')
      .select('*')
      .ilike('email', validEmail)
      .maybeSingle();
    existing = data;
  }
  if (!existing && (cleanPhone || cleanWhatsapp)) {
    const lookupPhone = cleanPhone || cleanWhatsapp;
    const { data } = await client
      .from('linkedin_outreach_whitelist')
      .select('*')
      .or(`phone_number.eq.${lookupPhone},whatsapp_number.eq.${lookupPhone}`)
      .limit(1)
      .maybeSingle();
    existing = data;
  }

  let whitelistRow;
  if (existing) {
    const { data, error } = await client
      .from('linkedin_outreach_whitelist')
      .update({
        company_name: cleanCompany !== 'Unknown' ? cleanCompany : existing.company_name,
        normalized_company_name: normCompany || existing.normalized_company_name,
        email: validEmail || existing.email || null,
        email_domain: validEmail ? extractEmailDomain(validEmail) : existing.email_domain,
        hr_name: cleanHrName || existing.hr_name || null,
        phone_number: cleanPhone || existing.phone_number || null,
        whatsapp_number: cleanWhatsapp || existing.whatsapp_number || null,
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
        email: validEmail,
        email_domain: validEmail ? extractEmailDomain(validEmail) : null,
        hr_name: cleanHrName,
        phone_number: cleanPhone,
        whatsapp_number: cleanWhatsapp,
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
        primary_email: validEmail,
        primary_phone: cleanPhone,
        whatsapp_number: cleanWhatsapp,
        author_name: cleanHrName,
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

async function logManualOutreachActivity({
  client,
  whitelistRow,
  leadId = null,
  channel = 'email',
  toEmail = null,
  toPhone = null,
  subject,
  bodyText,
  providerRef,
}) {
  const nowIso = new Date().toISOString();
  const nextSentCount = Number(whitelistRow.proposals_sent_count || 0) + 1;

  const { data: updatedWhitelist } = await client
    .from('linkedin_outreach_whitelist')
    .update({
      last_proposal_sent_at: nowIso,
      proposals_sent_count: nextSentCount,
    })
    .eq('id', whitelistRow.id)
    .select('*')
    .single();

  const { data: emailLog, error: logErr } = await client
    .from('linkedin_outreach_emails')
    .insert({
      whitelist_id: whitelistRow.id,
      lead_id: leadId,
      channel,
      to_email: toEmail,
      to_phone: toPhone,
      from_email: 'kiran@jobsinvizag.in',
      subject,
      body_text: bodyText,
      trigger_type: 'manual',
      send_status: 'sent',
      resend_email_id: providerRef,
      sent_at: nowIso,
    })
    .select('*')
    .single();

  if (logErr) {
    throw new Error(logErr.message || 'Could not log manual outreach.');
  }

  return {
    whitelistRow: updatedWhitelist || whitelistRow,
    emailLog,
  };
}

async function syncExistingWhitelistContact(
  client,
  whitelistEntry,
  { email, companyName, hrName, phone, whatsappNumber } = {},
) {
  const patch = {};
  const cleanCompany = cleanLeadCompanyName(companyName);
  if (companyName && cleanCompany !== 'Unknown' && cleanCompany !== whitelistEntry.company_name) {
    patch.company_name = cleanCompany;
    patch.normalized_company_name = normalizeCompanyKey(cleanCompany);
  }
  if (isValidEmailAddress(email) && email.toLowerCase() !== String(whitelistEntry.email || '').toLowerCase()) {
    patch.email = email.toLowerCase();
    patch.email_domain = extractEmailDomain(email.toLowerCase());
  }
  const cleanHr = String(hrName ?? '').trim();
  if (cleanHr && cleanHr !== String(whitelistEntry.hr_name || '').trim()) {
    patch.hr_name = cleanHr;
  }
  const cleanPhone = normalizeIndianPhone(phone) || String(phone ?? '').trim();
  if (cleanPhone && cleanPhone !== String(whitelistEntry.phone_number || '').trim()) {
    patch.phone_number = cleanPhone;
  }
  const cleanWa = normalizeIndianPhone(whatsappNumber) || String(whatsappNumber ?? '').trim();
  if (cleanWa && cleanWa !== String(whitelistEntry.whatsapp_number || '').trim()) {
    patch.whatsapp_number = cleanWa;
  }

  if (Object.keys(patch).length === 0) {
    return whitelistEntry;
  }

  const { data, error } = await client
    .from('linkedin_outreach_whitelist')
    .update(patch)
    .eq('id', whitelistEntry.id)
    .select('*')
    .single();
  if (error) {
    return whitelistEntry;
  }
  return data || whitelistEntry;
}

/**
 * Save contact details and record a manual Gmail App / Gmail Web outreach send in the DB
 * when the admin taps "Open Gmail App" or "Gmail Web" from mobile or desktop.
 */
export async function recordManualGmailOutreach({
  lead = null,
  whitelistEntry = null,
  toEmail,
  companyName,
  hrName,
  phoneNumber,
  whatsappNumber,
  subject,
  body,
  channel = 'gmail_app',
}) {
  const client = assertSupabase();
  const cleanEmail = String(toEmail || '').trim().toLowerCase();
  if (!isValidEmailAddress(cleanEmail)) {
    throw new Error('Please enter a valid recipient email address.');
  }

  const whitelistRow = whitelistEntry?.id
    ? await syncExistingWhitelistContact(client, whitelistEntry, {
        email: cleanEmail,
        companyName,
        hrName,
        phone: phoneNumber,
        whatsappNumber,
      })
    : await whitelistLeadDirectly(lead, {
        email: cleanEmail,
        companyName,
        hrName,
        phone: phoneNumber,
        whatsappNumber,
      });

  return logManualOutreachActivity({
    client,
    whitelistRow,
    leadId: lead?.id || null,
    channel: 'email',
    toEmail: cleanEmail,
    toPhone: normalizeIndianPhone(whatsappNumber || phoneNumber) || null,
    subject: String(subject || '').trim() || 'JobsInVizag.in Hiring Proposal',
    bodyText: String(body || '').trim() || null,
    providerRef: channel,
  });
}

/**
 * Save contact details and record a manual WhatsApp outreach send in the DB
 * when the admin taps "Send WhatsApp" from mobile or desktop.
 */
export async function recordManualWhatsAppOutreach({
  lead = null,
  whitelistEntry = null,
  toPhone,
  email,
  companyName,
  hrName,
  phoneNumber,
  whatsappNumber,
  messageText,
}) {
  const client = assertSupabase();
  const normalizedPhone = normalizeIndianPhone(toPhone || whatsappNumber || phoneNumber);
  if (!normalizedPhone) {
    throw new Error('Please enter a valid 10-digit Indian mobile / WhatsApp number.');
  }

  const rawEmail = String(email || '').trim().toLowerCase();
  const validEmail = isValidEmailAddress(rawEmail) ? rawEmail : null;

  const whitelistRow = whitelistEntry?.id
    ? await syncExistingWhitelistContact(client, whitelistEntry, {
        email: validEmail || '',
        companyName,
        hrName,
        phone: phoneNumber || normalizedPhone,
        whatsappNumber: whatsappNumber || normalizedPhone,
      })
    : await whitelistLeadDirectly(lead, {
        email: validEmail || '',
        companyName,
        hrName,
        phone: phoneNumber || normalizedPhone,
        whatsappNumber: whatsappNumber || normalizedPhone,
      });

  return logManualOutreachActivity({
    client,
    whitelistRow,
    leadId: lead?.id || null,
    channel: 'whatsapp',
    toEmail: validEmail || whitelistRow.email || null,
    toPhone: normalizedPhone,
    subject: 'WhatsApp Outreach — JobsInVizag.in',
    bodyText: String(messageText || '').trim() || null,
    providerRef: 'whatsapp_app',
  });
}

/**
 * Save contact details and record a manual phone dial outreach in the DB
 * when the admin taps "Call HR" from mobile or desktop.
 */
export async function recordManualCallOutreach({
  lead = null,
  whitelistEntry = null,
  toPhone,
  email = '',
  companyName,
  hrName,
  phoneNumber,
  whatsappNumber,
  notes = '',
}) {
  const client = assertSupabase();
  const rawPhone = String(toPhone || phoneNumber || whatsappNumber || '').trim();
  const normalizedPhone = normalizeIndianPhone(rawPhone) || (rawPhone.replace(/\D/g, '').length >= 7 ? rawPhone : null);
  if (!normalizedPhone) {
    throw new Error('Please enter a valid phone number to dial and log the call.');
  }

  const rawEmail = String(email || '').trim().toLowerCase();
  const validEmail = isValidEmailAddress(rawEmail) ? rawEmail : null;

  const whitelistRow = whitelistEntry?.id
    ? await syncExistingWhitelistContact(client, whitelistEntry, {
        email: validEmail || '',
        companyName,
        hrName,
        phone: phoneNumber || normalizedPhone,
        whatsappNumber,
      })
    : await whitelistLeadDirectly(lead, {
        email: validEmail || '',
        companyName,
        hrName,
        phone: phoneNumber || normalizedPhone,
        whatsappNumber,
      });

  return logManualOutreachActivity({
    client,
    whitelistRow,
    leadId: lead?.id || null,
    channel: 'call',
    toEmail: validEmail || whitelistRow.email || null,
    toPhone: normalizedPhone,
    subject: `Phone Call — ${whitelistRow.company_name || companyName || normalizedPhone}`,
    bodyText: String(notes || '').trim() || `Dialed ${normalizedPhone}`,
    providerRef: 'phone_call',
  });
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
  if ('email' in patch) {
    const email = String(patch.email || '').trim().toLowerCase();
    if (!email) {
      updateBody.email = null;
      updateBody.email_domain = null;
    } else {
      if (!isValidEmailAddress(email)) {
        throw new Error('Invalid email address.');
      }
      updateBody.email = email;
      updateBody.email_domain = extractEmailDomain(email);
    }
  }
  if ('hr_name' in patch) {
    updateBody.hr_name = String(patch.hr_name || '').trim() || null;
  }
  if ('phone_number' in patch) {
    const rawPhone = String(patch.phone_number || '').trim();
    updateBody.phone_number = rawPhone ? normalizeIndianPhone(rawPhone) || rawPhone : null;
  }
  if ('whatsapp_number' in patch) {
    const rawWa = String(patch.whatsapp_number || '').trim();
    updateBody.whatsapp_number = rawWa ? normalizeIndianPhone(rawWa) || rawWa : null;
  }
  if ('notes' in patch) {
    updateBody.notes = String(patch.notes || '').trim() || null;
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

export async function bulkIgnoreLeads(leadIds = []) {
  const ids = [...new Set((leadIds || []).filter(Boolean))];
  if (ids.length === 0) return { updatedCount: 0 };
  const client = assertSupabase();
  const nowIso = new Date().toISOString();

  const { data, error } = await client
    .from('linkedin_leads')
    .update({
      review_status: 'ignored',
      reviewed_at: nowIso,
    })
    .in('id', ids)
    .select('id');

  if (error) {
    throw new Error(error.message || 'Could not bulk-ignore leads.');
  }
  return { updatedCount: (data || []).length };
}

export async function bulkPublishLeadsToSite(accessToken, leads = [], { status = 'published', runSeo = true } = {}) {
  let published = 0;
  let failed = 0;
  const errors = [];

  for (const lead of leads || []) {
    if (!lead?.id || lead.published_job_id) continue;
    try {
      await publishLeadToSite(accessToken, lead, { status, runSeo });
      published += 1;
    } catch (err) {
      failed += 1;
      errors.push(`${lead.job_title || lead.id}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return { published, failed, errors };
}

export async function reextractPendingLeadsContacts(pendingLeads = []) {
  const client = assertSupabase();
  let updatedCount = 0;
  let newContactsFound = 0;

  for (const lead of pendingLeads || []) {
    if (!lead?.id) continue;
    const reextracted = extractLinkedInLeadFromJob({
      title: lead.job_title,
      company_name: lead.company_name,
      author_name: lead.author_name,
      author_linkedin_url: lead.author_linkedin_url,
      source_kind: lead.source_kind,
      source_url: lead.source_url,
      apply_link: lead.apply_link,
      linkedin_post_text: lead.job_description,
      description: lead.job_description,
      extracted_emails: lead.extracted_emails,
      extracted_phones: lead.extracted_phones,
      primary_email: lead.primary_email,
      primary_phone: lead.primary_phone,
      whatsapp_number: lead.whatsapp_number,
    });

    const patch = {};
    if (!lead.primary_email && reextracted.primary_email) {
      patch.primary_email = reextracted.primary_email;
      patch.extracted_emails = reextracted.extracted_emails;
      newContactsFound += 1;
    } else if (
      reextracted.extracted_emails.length > (Array.isArray(lead.extracted_emails) ? lead.extracted_emails.length : 0)
    ) {
      patch.extracted_emails = reextracted.extracted_emails;
    }

    if (!lead.primary_phone && reextracted.primary_phone) {
      patch.primary_phone = reextracted.primary_phone;
      patch.extracted_phones = reextracted.extracted_phones;
      if (!patch.primary_email) newContactsFound += 1;
    }

    if (!lead.whatsapp_number && reextracted.whatsapp_number) {
      patch.whatsapp_number = reextracted.whatsapp_number;
    }

    if (
      (!lead.company_name || lead.company_name.toLowerCase() === 'unknown') &&
      reextracted.company_name &&
      reextracted.company_name !== 'Unknown'
    ) {
      patch.company_name = reextracted.company_name;
      patch.normalized_company_name = reextracted.normalized_company_name;
    }

    if (lead.author_name && reextracted.author_name && reextracted.author_name !== lead.author_name) {
      patch.author_name = reextracted.author_name;
    }

    if (Object.keys(patch).length > 0) {
      const { error } = await client.from('linkedin_leads').update(patch).eq('id', lead.id);
      if (!error) {
        updatedCount += 1;
      }
    }
  }

  return { scanned: pendingLeads.length, updatedCount, newContactsFound };
}

/**
 * Save browser-fetched LinkedIn items directly into `linkedin_leads` (instead of `public.jobs`),
 * matching against existing leads & `linkedin_outreach_whitelist`.
 */
export async function saveFetchedLinkedInJobsAsLeads(siteJobs = [], accessToken = '') {
  const client = assertSupabase();
  const [existingKeys, whitelist, settings] = await Promise.all([
    fetchAllLeadDedupeKeys(client),
    fetchWhitelistEntries(),
    fetchOutreachSettings().catch(() => null),
  ]);
  const autoSendEnabled = Boolean(settings?.auto_send_proposals);

  const seenBatch = new Set();
  const nowIso = new Date().toISOString();

  const summary = {
    fetched: siteJobs.length,
    savedPendingReview: 0,
    matchedWhitelisted: 0,
    proposalsSent: 0,
    skippedDuplicates: 0,
    ignoredBlocked: 0,
    insertErrors: 0,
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
      const { error: blockedErr } = await client.from('linkedin_leads').insert({
        ...lead,
        review_status: 'ignored',
        whitelist_id: matched.id,
        fetched_at: nowIso,
        reviewed_at: nowIso,
      });
      if (blockedErr) {
        summary.insertErrors += 1;
        continue;
      }
      summary.ignoredBlocked += 1;
      continue;
    }

    if (matched && matched.status === 'whitelisted') {
      const { data: insertedLead, error: wlInsertErr } = await client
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

      if (wlInsertErr) {
        summary.insertErrors += 1;
        continue;
      }

      const nextCount = Number(matched.jobs_detected_count || 0) + 1;
      await client
        .from('linkedin_outreach_whitelist')
        .update({
          jobs_detected_count: nextCount,
          last_job_detected_at: nowIso,
          hr_name: matched.hr_name || lead.author_name || null,
          phone_number: matched.phone_number || lead.primary_phone || null,
          whatsapp_number: matched.whatsapp_number || lead.whatsapp_number || null,
        })
        .eq('id', matched.id);
      matched.jobs_detected_count = nextCount;
      matched.last_job_detected_at = nowIso;

      summary.matchedWhitelisted += 1;

      const targetEmail =
        (isValidEmailAddress(lead.primary_email) ? lead.primary_email : null) ||
        (isValidEmailAddress(matched.email) ? matched.email : null);
      if (autoSendEnabled && targetEmail && accessToken) {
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

    const { error: pendingErr } = await client.from('linkedin_leads').insert({
      ...lead,
      review_status: 'pending_review',
      fetched_at: nowIso,
    });
    if (pendingErr) {
      summary.insertErrors += 1;
      continue;
    }
    summary.savedPendingReview += 1;
  }

  return summary;
}
