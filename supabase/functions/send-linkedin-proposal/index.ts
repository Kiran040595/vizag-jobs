import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import {
  isValidEmailAddress,
  isWithinCooldown,
  normalizeCompanyKey,
} from '../_shared/linkedin-lead-extractor.ts';
import {
  buildProposalEmailHtml,
  DEFAULT_FOLLOWUP_BODY,
  DEFAULT_FOLLOWUP_SUBJECT,
  DEFAULT_PROPOSAL_BODY,
  DEFAULT_PROPOSAL_SUBJECT,
  renderProposalTemplate,
} from '../_shared/linkedin-proposal.ts';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-fetch-jobs-cron-secret',
  'Access-Control-Max-Age': '86400',
};

type RequestBody = {
  action?: 'whitelist_and_send' | 'new_job_followup' | 'manual' | 'test';
  lead_id?: string | null;
  whitelist_id?: string | null;
  to_email?: string;
  company_name?: string;
  job_title?: string;
  author_name?: string | null;
  phone_number?: string | null;
  whatsapp_number?: string | null;
  source_url?: string | null;
  custom_subject?: string;
  custom_body?: string;
  skip_send?: boolean;
  bypass_cooldown?: boolean;
  dry_run?: boolean;
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function assertAuthorized(
  req: Request,
  supabaseAdmin: ReturnType<typeof createClient>,
): Promise<{ ok: true; userId: string | null } | { ok: false; status: number; message: string }> {
  const cronSecret = Deno.env.get('FETCH_JOBS_CRON_SECRET');
  const altCron = req.headers.get('x-fetch-jobs-cron-secret');
  if (cronSecret && altCron === cronSecret) {
    return { ok: true, userId: null };
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const bearer = match?.[1]?.trim() ?? '';

  if (!bearer) {
    return { ok: false, status: 401, message: 'Missing Authorization bearer token.' };
  }

  if (cronSecret && bearer === cronSecret) {
    return { ok: true, userId: null };
  }

  const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(bearer);
  if (userError || !userData?.user?.id) {
    return { ok: false, status: 401, message: 'Invalid or expired session.' };
  }

  const { data: adminRow, error: adminError } = await supabaseAdmin
    .from('admin_users')
    .select('user_id')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (adminError) {
    return { ok: false, status: 500, message: 'Could not verify admin access.' };
  }
  if (!adminRow?.user_id) {
    return { ok: false, status: 403, message: 'Admin access required.' };
  }

  return { ok: true, userId: userData.user.id };
}

async function sendViaResend({
  to,
  subject,
  html,
  text,
}: {
  to: string;
  subject: string;
  html: string;
  text: string;
}) {
  const apiKey = Deno.env.get('RESEND_API_KEY')?.trim();
  if (!apiKey) {
    return { ok: false as const, error: 'RESEND_API_KEY is not set in Edge Function secrets.' };
  }

  const from =
    Deno.env.get('PROPOSAL_FROM_EMAIL')?.trim() ||
    Deno.env.get('RESEND_FROM_EMAIL')?.trim() ||
    'Kiran Kumar - JobsInVizag <kiran@jobsinvizag.in>';
  const replyTo = Deno.env.get('PROPOSAL_REPLY_TO')?.trim() || 'kiran@jobsinvizag.in';
  const bcc = Deno.env.get('PROPOSAL_BCC_EMAIL')?.trim();

  const payloadBody: Record<string, unknown> = {
    from,
    to: [to],
    reply_to: replyTo,
    subject,
    html,
    text,
  };
  if (bcc && bcc.toLowerCase() !== to.toLowerCase() && bcc.includes('@')) {
    payloadBody.bcc = [bcc];
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payloadBody),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const rawMsg =
      (payload as { message?: string })?.message ||
      (payload as { error?: string })?.error ||
      `Resend API failed (${res.status})`;
    const hint =
      res.status === 403 && from.includes('@resend.dev')
        ? ' Verify jobsinvizag.in in Resend Dashboard -> Domains and set PROPOSAL_FROM_EMAIL="Kiran Kumar - JobsInVizag <kiran@jobsinvizag.in>".'
        : '';
    return { ok: false as const, error: `${rawMsg}${hint}` };
  }

  return {
    ok: true as const,
    id: (payload as { id?: string })?.id || null,
    from,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRole = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRole) {
    return jsonResponse({ ok: false, error: 'Supabase server configuration missing.' }, 500);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRole, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const auth = await assertAuthorized(req, supabaseAdmin);
  if (!auth.ok) {
    return jsonResponse({ ok: false, error: auth.message }, auth.status);
  }

  let body: RequestBody = {};
  try {
    body = (await req.json()) as RequestBody;
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON body.' }, 400);
  }

  const action = body.action || 'whitelist_and_send';
  const toEmail = String(body.to_email || '').trim().toLowerCase();
  if (!isValidEmailAddress(toEmail)) {
    return jsonResponse({ ok: false, error: 'Please provide a valid company/recruiter email address.' }, 400);
  }

  const companyName = String(body.company_name || 'Unknown').trim() || 'Unknown';
  const hrName = String(body.author_name || '').trim() || null;
  const phoneNumber = String(body.phone_number || '').trim() || null;
  const whatsappNumber = String(body.whatsapp_number || '').trim() || null;
  const normalizedCompany = normalizeCompanyKey(companyName);
  const emailDomain = toEmail.split('@')[1] || null;
  const nowIso = new Date().toISOString();

  // Load outreach settings (template + cooldown)
  const { data: settingsRow } = await supabaseAdmin
    .from('linkedin_outreach_settings')
    .select('*')
    .eq('id', 'default')
    .maybeSingle();

  const cooldownDays = Number(settingsRow?.cooldown_days ?? 7);

  // Upsert or fetch whitelist row
  let whitelistRow: Record<string, unknown> | null = null;
  if (body.whitelist_id) {
    const { data } = await supabaseAdmin
      .from('linkedin_outreach_whitelist')
      .select('*')
      .eq('id', body.whitelist_id)
      .maybeSingle();
    whitelistRow = data;
  }

  if (!whitelistRow) {
    const { data: existingByEmail } = await supabaseAdmin
      .from('linkedin_outreach_whitelist')
      .select('*')
      .ilike('email', toEmail)
      .maybeSingle();
    whitelistRow = existingByEmail;
  }

  if (!whitelistRow) {
    const { data: inserted, error: insertErr } = await supabaseAdmin
      .from('linkedin_outreach_whitelist')
      .insert({
        company_name: companyName,
        normalized_company_name: normalizedCompany,
        email: toEmail,
        email_domain: emailDomain,
        hr_name: hrName,
        phone_number: phoneNumber,
        whatsapp_number: whatsappNumber,
        status: 'whitelisted',
        first_whitelisted_at: nowIso,
        jobs_detected_count: body.lead_id ? 1 : 0,
        last_job_detected_at: body.lead_id ? nowIso : null,
        created_by: auth.userId,
      })
      .select('*')
      .single();
    if (insertErr) {
      return jsonResponse({ ok: false, error: insertErr.message }, 500);
    }
    whitelistRow = inserted;
  } else if (action === 'whitelist_and_send') {
    const { data: updated, error: updateErr } = await supabaseAdmin
      .from('linkedin_outreach_whitelist')
      .update({
        company_name:
          companyName && companyName.toLowerCase() !== 'unknown'
            ? companyName
            : String(whitelistRow.company_name || 'Unknown'),
        normalized_company_name:
          normalizedCompany || String(whitelistRow.normalized_company_name || ''),
        hr_name: hrName || (whitelistRow.hr_name as string | null) || null,
        phone_number: phoneNumber || (whitelistRow.phone_number as string | null) || null,
        whatsapp_number: whatsappNumber || (whitelistRow.whatsapp_number as string | null) || null,
        status: 'whitelisted',
        first_whitelisted_at: (whitelistRow.first_whitelisted_at as string | null) || nowIso,
      })
      .eq('id', String(whitelistRow.id))
      .select('*')
      .single();
    if (updateErr) {
      return jsonResponse({ ok: false, error: updateErr.message }, 500);
    }
    whitelistRow = updated;
  }

  const whitelistId = String(whitelistRow.id);

  // Link lead if provided
  if (body.lead_id) {
    await supabaseAdmin
      .from('linkedin_leads')
      .update({
        primary_email: toEmail,
        author_name: hrName,
        primary_phone: phoneNumber,
        whatsapp_number: whatsappNumber,
        company_name: companyName,
        normalized_company_name: normalizedCompany,
        review_status: 'whitelisted',
        whitelist_id: whitelistId,
        reviewed_at: nowIso,
        reviewed_by: auth.userId,
      })
      .eq('id', body.lead_id);
  }

  if (body.skip_send) {
    return jsonResponse({
      ok: true,
      skipped_send: true,
      whitelist: whitelistRow,
    });
  }

  const triggerType =
    action === 'new_job_followup'
      ? 'new_job_followup'
      : action === 'manual' || action === 'test'
        ? 'manual'
        : 'initial_whitelist';

  const shouldEnforceCooldown = triggerType === 'new_job_followup' && !body.bypass_cooldown;
  const lastSentAt = (whitelistRow.last_proposal_sent_at as string | null) || null;

  const isFollowupTemplate = triggerType === 'new_job_followup';
  const subjectTemplate =
    body.custom_subject?.trim() ||
    (isFollowupTemplate
      ? settingsRow?.followup_subject || DEFAULT_FOLLOWUP_SUBJECT
      : settingsRow?.default_subject || DEFAULT_PROPOSAL_SUBJECT);
  const bodyTemplate =
    body.custom_body?.trim() ||
    (isFollowupTemplate
      ? settingsRow?.followup_body || DEFAULT_FOLLOWUP_BODY
      : settingsRow?.default_body || DEFAULT_PROPOSAL_BODY);

  const templateVars = {
    company_name: companyName,
    job_title: body.job_title || 'your open role',
    author_name: body.author_name || null,
    source_url: body.source_url || null,
  };

  const subject = renderProposalTemplate(subjectTemplate, templateVars);
  const text = renderProposalTemplate(bodyTemplate, templateVars);
  const html = buildProposalEmailHtml({ subject, bodyText: text });

  if (shouldEnforceCooldown && isWithinCooldown(lastSentAt, cooldownDays)) {
    await supabaseAdmin.from('linkedin_outreach_emails').insert({
      whitelist_id: whitelistId,
      lead_id: body.lead_id || null,
      to_email: toEmail,
      from_email: settingsRow?.from_email || 'kiran@jobsinvizag.in',
      subject,
      body_text: text,
      trigger_type: triggerType,
      send_status: 'skipped_cooldown',
      error_message: `Skipped: already emailed within ${cooldownDays}-day cooldown.`,
      sent_at: nowIso,
      created_by: auth.userId,
    });
    return jsonResponse({
      ok: true,
      skipped_cooldown: true,
      cooldown_days: cooldownDays,
      whitelist: whitelistRow,
    });
  }

  if (body.dry_run) {
    return jsonResponse({
      ok: true,
      dry_run: true,
      to: toEmail,
      subject,
      text,
      whitelist: whitelistRow,
    });
  }

  const sent = await sendViaResend({ to: toEmail, subject, html, text });

  if (!sent.ok) {
    await supabaseAdmin.from('linkedin_outreach_emails').insert({
      whitelist_id: whitelistId,
      lead_id: body.lead_id || null,
      to_email: toEmail,
      from_email: settingsRow?.from_email || 'kiran@jobsinvizag.in',
      subject,
      body_text: text,
      body_html: html,
      trigger_type: triggerType,
      send_status: 'failed',
      error_message: sent.error,
      sent_at: nowIso,
      created_by: auth.userId,
    });
    return jsonResponse({ ok: false, error: sent.error, whitelist: whitelistRow }, 502);
  }

  const nextSentCount = Number(whitelistRow.proposals_sent_count ?? 0) + 1;
  const { data: updatedWhitelist } = await supabaseAdmin
    .from('linkedin_outreach_whitelist')
    .update({
      last_proposal_sent_at: nowIso,
      proposals_sent_count: nextSentCount,
    })
    .eq('id', whitelistId)
    .select('*')
    .single();

  const { data: emailLog } = await supabaseAdmin
    .from('linkedin_outreach_emails')
    .insert({
      whitelist_id: whitelistId,
      lead_id: body.lead_id || null,
      to_email: toEmail,
      from_email: sent.from,
      subject,
      body_text: text,
      body_html: html,
      trigger_type: triggerType,
      send_status: 'sent',
      resend_email_id: sent.id,
      sent_at: nowIso,
      created_by: auth.userId,
    })
    .select('*')
    .single();

  return jsonResponse({
    ok: true,
    email_id: sent.id,
    to: toEmail,
    subject,
    whitelist: updatedWhitelist || whitelistRow,
    email_log: emailLog,
  });
});
