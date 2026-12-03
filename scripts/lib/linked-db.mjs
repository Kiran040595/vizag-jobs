import { createClient } from '@supabase/supabase-js';
import { pipelineConfig, applyLocalEnv } from './pipeline-env.mjs';
import {
  cleanCompanyForDedupe,
  buildCompanyExistingJobIndex,
} from '../../src/lib/companyCareerFetchAutomation.js';

applyLocalEnv();

let supabaseClient = null;

export function getSupabaseClient() {
  if (!supabaseClient) {
    if (!pipelineConfig.supabaseUrl) {
      throw new Error('Supabase URL is required.');
    }
    const key = pipelineConfig.supabaseServiceRoleKey || pipelineConfig.supabaseAnonKey;
    if (!key) {
      throw new Error('Supabase key (service role or anon) is required.');
    }
    supabaseClient = createClient(pipelineConfig.supabaseUrl, key, {
      auth: { persistSession: false },
    });
  }
  return supabaseClient;
}

export async function getEligibleVerifiedCompanies(limit = 3, cooldownDays = 7) {
  const supabase = getSupabaseClient();
  const cooldownCutoff = new Date(Date.now() - cooldownDays * 24 * 60 * 60 * 1000).toISOString();

  let query = supabase
    .from('companies')
    .select('id, name, website, careers_url, verified_careers_url, category, location, last_fetched_at, is_active_for_scrape, is_directory_approved')
    .eq('is_directory_approved', true)
    .eq('is_active_for_scrape', true)
    .not('verified_careers_url', 'is', null)
    .or(`last_fetched_at.is.null,last_fetched_at.lt.${cooldownCutoff}`)
    .order('last_fetched_at', { ascending: true, nullsFirst: true });

  if (limit && limit > 0) {
    query = query.limit(limit * 3);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to query eligible companies: ${error.message}`);
  }

  // Deduplicate by normalized company name so we don't pick two entries for the same company (e.g. Brandix and brandix)
  const seenCompanies = new Set();
  const result = [];
  for (const c of data || []) {
    const clean = cleanCompanyForDedupe(c.name);
    if (!seenCompanies.has(clean)) {
      seenCompanies.add(clean);
      result.push(c);
      if (limit && limit > 0 && result.length >= limit) break;
    }
  }

  return result;
}

export async function markCompanyLastFetched(companyId, companyName = '') {
  const supabase = getSupabaseClient();
  const now = new Date().toISOString();
  if (companyId) {
    const { error } = await supabase
      .from('companies')
      .update({ last_fetched_at: now, updated_at: now })
      .eq('id', companyId);
    if (error) {
      console.error(`Warning: Could not update last_fetched_at for company ${companyId}: ${error.message}`);
    }
  }
  if (companyName) {
    const { error: nameErr } = await supabase
      .from('companies')
      .update({ last_fetched_at: now, updated_at: now })
      .ilike('name', companyName.trim());
    if (nameErr) {
      console.error(`Warning: Could not update last_fetched_at by company name "${companyName}": ${nameErr.message}`);
    }
  }
}

export async function fetchExistingJobKeysLinked(targetCompanyName = '') {
  const supabase = getSupabaseClient();
  let allRows = [];
  let page = 0;
  const pageSize = 1000;

  while (true) {
    let query = supabase
      .from('jobs')
      .select('id, slug, apply_link, source_url, source_name, company, title, status, posted_at, created_at')
      .range(page * pageSize, (page + 1) * pageSize - 1);

    if (targetCompanyName) {
      query = query.ilike('company', `%${targetCompanyName.trim()}%`);
    } else {
      const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      query = query.gte('created_at', cutoff);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(`Could not load jobs: ${error.message}`);
    }

    allRows = allRows.concat(data || []);
    if (!data || data.length < pageSize) break;
    page += 1;
  }

  return buildCompanyExistingJobIndex(allRows);
}

export async function insertJobDirect(payload) {
  const supabase = getSupabaseClient();

  if (payload.apply_link) {
    const { data: existingByApply } = await supabase
      .from('jobs')
      .select('id, slug, title')
      .or(`apply_link.eq.${payload.apply_link},source_url.eq.${payload.apply_link}`)
      .limit(1);
    if (existingByApply && existingByApply.length > 0) {
      throw new Error(`Duplicate job rejected: apply_link already exists in database (${existingByApply[0].slug}).`);
    }
  }

  if (payload.slug) {
    const { data: existingBySlug } = await supabase
      .from('jobs')
      .select('id, slug, title')
      .eq('slug', payload.slug)
      .limit(1);
    if (existingBySlug && existingBySlug.length > 0) {
      throw new Error(`Duplicate job rejected: slug "${payload.slug}" already exists in database.`);
    }
  }

  const { data, error } = await supabase
    .from('jobs')
    .insert(payload)
    .select('id, title, slug, status')
    .single();

  if (error) {
    throw new Error(`Could not insert job: ${error.message}`);
  }
  return data;
}
