import { createClient } from '@supabase/supabase-js';
import { pipelineConfig } from './pipeline-env.mjs';
import { sendLinkedInProposalViaEdge } from './pipeline-email.mjs';
import {
  extractLinkedInLeadFromJob,
  findMatchingWhitelistEntry,
  isValidEmailAddress,
  isWithinCooldown,
} from '../../src/lib/linkedinLeadExtractor.js';

let supabaseAdmin;

function getSupabaseAdmin() {
  if (!supabaseAdmin) {
    supabaseAdmin = createClient(pipelineConfig.supabaseUrl, pipelineConfig.supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return supabaseAdmin;
}

async function fetchExistingLeadKeys(supabase) {
  const keys = new Set();
  let page = 0;
  const pageSize = 1000;

  while (true) {
    const { data, error } = await supabase
      .from('linkedin_leads')
      .select('dedupe_key')
      .range(page * pageSize, (page + 1) * pageSize - 1);

    if (error) {
      throw new Error(`Could not load existing linkedin_leads: ${error.message}`);
    }
    for (const row of data || []) {
      if (row?.dedupe_key) keys.add(String(row.dedupe_key).toLowerCase());
    }
    if (!data || data.length < pageSize) break;
    page += 1;
  }

  return keys;
}

async function fetchWhitelistAndCooldown(supabase) {
  const { data: whitelist, error: wlError } = await supabase
    .from('linkedin_outreach_whitelist')
    .select('*');

  if (wlError) {
    throw new Error(`Could not load linkedin_outreach_whitelist: ${wlError.message}`);
  }

  const { data: settings } = await supabase
    .from('linkedin_outreach_settings')
    .select('cooldown_days, from_email, auto_send_proposals')
    .eq('id', 'default')
    .maybeSingle();

  return {
    whitelist: whitelist || [],
    cooldownDays: Number(settings?.cooldown_days ?? 7),
    fromEmail: settings?.from_email || 'kiran@jobsinvizag.in',
    autoSendProposals: Boolean(settings?.auto_send_proposals),
  };
}

/**
 * Process fetched LinkedIn jobs/posts:
 * - Separate email(s), company name, job title, and job description into `linkedin_leads`
 * - Do NOT publish to `public.jobs` automatically
 * - Match against `linkedin_outreach_whitelist`:
 *   - blocked -> mark `ignored`
 *   - whitelisted -> track job count + send follow-up proposal from kiran@jobsinvizag.in (respecting 7d cooldown)
 *   - unseen -> save as `pending_review` for first-time admin review
 */
export async function processLinkedInLeadsBatch({
  fetchedJobs = [],
  dryRun = pipelineConfig.dryRun,
  maxLeads = pipelineConfig.maxJobs,
  supabase: supabaseOverride = null,
  sendProposalFn = sendLinkedInProposalViaEdge,
  autoSendOverride = null,
  now = new Date(),
  log = console.log,
}) {
  const supabase = supabaseOverride || getSupabaseAdmin();
  const existingKeys = await fetchExistingLeadKeys(supabase);
  const { whitelist, cooldownDays, fromEmail, autoSendProposals } =
    await fetchWhitelistAndCooldown(supabase);
  const shouldAutoSend =
    autoSendOverride !== null ? Boolean(autoSendOverride) : autoSendProposals;

  const stats = {
    fetched: fetchedJobs.length,
    queued: 0,
    skippedBatchDuplicate: 0,
    skippedPreSeo: 0,
    leadsSaved: 0,
    withEmailCount: 0,
    whitelistedMatched: 0,
    proposalsSent: 0,
    proposalsSkippedCooldown: 0,
    proposalFailed: 0,
    leadsIgnored: 0,
    publishFailed: 0,
  };

  const entries = [];
  const seenKeys = new Set();
  const nowIso = now.toISOString();

  for (const rawJob of fetchedJobs) {
    if (stats.queued >= maxLeads) break;

    const lead = extractLinkedInLeadFromJob(rawJob);
    const dedupeLower = String(lead.dedupe_key || '').toLowerCase();

    if (!dedupeLower || seenKeys.has(dedupeLower)) {
      stats.skippedBatchDuplicate += 1;
      entries.push({
        key: dedupeLower,
        title: lead.job_title,
        company: lead.company_name,
        applyLink: lead.apply_link || lead.source_url || '',
        sourceUrl: lead.source_url || '',
        status: 'skipped_batch_duplicate',
        reason: 'duplicate in same fetch batch',
      });
      continue;
    }
    seenKeys.add(dedupeLower);

    if (existingKeys.has(dedupeLower)) {
      stats.skippedPreSeo += 1;
      entries.push({
        key: dedupeLower,
        title: lead.job_title,
        company: lead.company_name,
        applyLink: lead.apply_link || lead.source_url || '',
        sourceUrl: lead.source_url || '',
        status: 'skipped_pre_seo',
        reason: 'lead already exists in linkedin_leads',
      });
      continue;
    }

    stats.queued += 1;
    if (lead.primary_email) {
      stats.withEmailCount += 1;
    }

    const matched = findMatchingWhitelistEntry(lead, whitelist);

    if (matched && matched.status === 'blocked') {
      if (!dryRun) {
        await supabase.from('linkedin_leads').insert({
          ...lead,
          review_status: 'ignored',
          whitelist_id: matched.id,
          fetched_at: nowIso,
          reviewed_at: nowIso,
        });
      }
      stats.leadsIgnored += 1;
      entries.push({
        key: dedupeLower,
        title: lead.job_title,
        company: lead.company_name,
        applyLink: lead.apply_link || lead.source_url || '',
        sourceUrl: lead.source_url || '',
        status: 'lead_ignored',
        reason: `Blocked company/email (${matched.email})`,
      });
      continue;
    }

    if (matched && matched.status === 'whitelisted') {
      stats.whitelistedMatched += 1;
      let savedLeadId = null;

      if (!dryRun) {
        const { data: insertedLead, error: leadErr } = await supabase
          .from('linkedin_leads')
          .insert({
            ...lead,
            review_status: 'whitelisted',
            whitelist_id: matched.id,
            fetched_at: nowIso,
            reviewed_at: nowIso,
          })
          .select('id')
          .single();

        if (leadErr) {
          stats.publishFailed += 1;
          entries.push({
            key: dedupeLower,
            title: lead.job_title,
            company: lead.company_name,
            applyLink: lead.apply_link || lead.source_url || '',
            sourceUrl: lead.source_url || '',
            status: 'publish_failed',
            reason: 'Failed inserting whitelisted lead',
            error: leadErr.message,
          });
          continue;
        }
        savedLeadId = insertedLead?.id || null;

        const nextDetectedCount = Number(matched.jobs_detected_count || 0) + 1;
        await supabase
          .from('linkedin_outreach_whitelist')
          .update({
            jobs_detected_count: nextDetectedCount,
            last_job_detected_at: nowIso,
            hr_name: matched.hr_name || lead.author_name || null,
            phone_number: matched.phone_number || lead.primary_phone || null,
            whatsapp_number: matched.whatsapp_number || lead.whatsapp_number || null,
          })
          .eq('id', matched.id);
        matched.jobs_detected_count = nextDetectedCount;
        matched.last_job_detected_at = nowIso;
      }

      if (!shouldAutoSend) {
        entries.push({
          key: dedupeLower,
          title: lead.job_title,
          company: lead.company_name,
          applyLink: lead.apply_link || lead.source_url || '',
          sourceUrl: lead.source_url || '',
          status: 'lead_whitelisted_cooldown',
          reason: 'Whitelisted/saved contact tracked (manual Send Mail mode)',
        });
        continue;
      }

      const targetEmail =
        (isValidEmailAddress(lead.primary_email) ? lead.primary_email : null) ||
        (isValidEmailAddress(matched.email) ? matched.email : null);

      if (!targetEmail) {
        stats.proposalsSkippedCooldown += 1;
        entries.push({
          key: dedupeLower,
          title: lead.job_title,
          company: lead.company_name,
          applyLink: lead.apply_link || lead.source_url || '',
          sourceUrl: lead.source_url || '',
          status: 'lead_whitelisted_cooldown',
          reason: 'Whitelisted job tracked (no valid email on file)',
        });
        continue;
      }

      if (isWithinCooldown(matched.last_proposal_sent_at, cooldownDays, now)) {
        if (!dryRun) {
          await supabase.from('linkedin_outreach_emails').insert({
            whitelist_id: matched.id,
            lead_id: savedLeadId,
            to_email: targetEmail,
            from_email: fromEmail,
            subject: `Tracked new job: ${lead.job_title}`,
            trigger_type: 'new_job_followup',
            send_status: 'skipped_cooldown',
            error_message: `Skipped: emailed within ${cooldownDays}-day cooldown`,
            sent_at: nowIso,
          });
        }
        stats.proposalsSkippedCooldown += 1;
        entries.push({
          key: dedupeLower,
          title: lead.job_title,
          company: lead.company_name,
          applyLink: lead.apply_link || lead.source_url || '',
          sourceUrl: lead.source_url || '',
          status: 'lead_whitelisted_cooldown',
          reason: `Tracked whitelisted job (skipped email: ${cooldownDays}d cooldown)`,
        });
        continue;
      }

      try {
        const res = await sendProposalFn({
          action: 'new_job_followup',
          lead_id: savedLeadId,
          whitelist_id: matched.id,
          to_email: targetEmail,
          company_name: matched.company_name || lead.company_name,
          job_title: lead.job_title,
          author_name: lead.author_name,
          phone_number: lead.primary_phone,
          whatsapp_number: lead.whatsapp_number,
          source_url: lead.source_url,
          dry_run: dryRun,
        });

        if (res?.skipped_cooldown) {
          stats.proposalsSkippedCooldown += 1;
          entries.push({
            key: dedupeLower,
            title: lead.job_title,
            company: lead.company_name,
            applyLink: lead.apply_link || lead.source_url || '',
            sourceUrl: lead.source_url || '',
            status: 'lead_whitelisted_cooldown',
            reason: `Tracked whitelisted job (${cooldownDays}d cooldown)`,
          });
        } else {
          if (!dryRun) {
            matched.last_proposal_sent_at = nowIso;
            matched.proposals_sent_count = Number(matched.proposals_sent_count || 0) + 1;
          }
          stats.proposalsSent += 1;
          entries.push({
            key: dedupeLower,
            title: lead.job_title,
            company: lead.company_name,
            applyLink: lead.apply_link || lead.source_url || '',
            sourceUrl: lead.source_url || '',
            status: 'lead_whitelisted_emailed',
            reason: `${dryRun ? '[Dry run] ' : ''}Follow-up proposal sent to ${targetEmail}`,
          });
          log(`Whitelisted match -> proposal ${dryRun ? 'dry-run' : 'sent'} to ${targetEmail} for "${lead.job_title}"`);
        }
      } catch (err) {
        stats.proposalFailed += 1;
        const msg = err instanceof Error ? err.message : String(err);
        entries.push({
          key: dedupeLower,
          title: lead.job_title,
          company: lead.company_name,
          applyLink: lead.apply_link || lead.source_url || '',
          sourceUrl: lead.source_url || '',
          status: 'lead_whitelisted_cooldown',
          reason: `Tracked whitelisted job; proposal send failed: ${msg}`,
          error: msg,
        });
      }
      continue;
    }

    // First-time company / email -> save as pending_review
    if (!dryRun) {
      const { error: insertErr } = await supabase.from('linkedin_leads').insert({
        ...lead,
        review_status: 'pending_review',
        fetched_at: nowIso,
      });
      if (insertErr) {
        stats.publishFailed += 1;
        entries.push({
          key: dedupeLower,
          title: lead.job_title,
          company: lead.company_name,
          applyLink: lead.apply_link || lead.source_url || '',
          sourceUrl: lead.source_url || '',
          status: 'publish_failed',
          reason: 'Could not save LinkedIn lead',
          error: insertErr.message,
        });
        continue;
      }
    }

    stats.leadsSaved += 1;
    entries.push({
      key: dedupeLower,
      title: lead.job_title,
      company: lead.company_name,
      applyLink: lead.apply_link || lead.source_url || '',
      sourceUrl: lead.source_url || '',
      status: 'lead_pending_review',
      reason: lead.primary_email
        ? `Extracted email: ${lead.primary_email} (awaiting first-time review)`
        : 'No email found (awaiting first-time review)',
    });
    log(`Saved lead for first-time review: "${lead.job_title}" @ ${lead.company_name} (${lead.primary_email || 'no email'})`);
  }

  return { stats, entries };
}
