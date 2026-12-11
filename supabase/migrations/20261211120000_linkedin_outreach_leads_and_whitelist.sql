-- LinkedIn Lead Extraction, First-Time Review, Whitelist, Proposal Emails & Job Tracking

-- 1. Whitelisted & Blocked Companies / Recruiter Emails
create table if not exists public.linkedin_outreach_whitelist (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  normalized_company_name text not null,
  email text not null,
  email_domain text,
  company_id uuid references public.companies(id) on delete set null,
  linkedin_company_url text,
  status text not null default 'whitelisted'
    check (status in ('whitelisted', 'blocked', 'paused')),
  reply_status text not null default 'awaiting_reply'
    check (reply_status in ('awaiting_reply', 'replied', 'onboarded', 'declined')),
  first_whitelisted_at timestamptz,
  last_proposal_sent_at timestamptz,
  proposals_sent_count integer not null default 0,
  jobs_detected_count integer not null default 0,
  last_job_detected_at timestamptz,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists idx_linkedin_outreach_whitelist_email_lower
  on public.linkedin_outreach_whitelist (lower(email));

create index if not exists idx_linkedin_outreach_whitelist_norm_company
  on public.linkedin_outreach_whitelist (normalized_company_name);

create index if not exists idx_linkedin_outreach_whitelist_status
  on public.linkedin_outreach_whitelist (status, last_job_detected_at desc nulls last);

drop trigger if exists set_linkedin_outreach_whitelist_updated_at on public.linkedin_outreach_whitelist;
create trigger set_linkedin_outreach_whitelist_updated_at
before update on public.linkedin_outreach_whitelist
for each row
execute function public.set_updated_at();

-- 2. Fetched LinkedIn Leads (separated Mail, Company, Job Title & Description before publishing)
create table if not exists public.linkedin_leads (
  id uuid primary key default gen_random_uuid(),
  dedupe_key text not null unique,
  source_kind text not null check (source_kind in ('linkedin_post', 'linkedin_job')),
  source_url text,
  apply_link text,
  author_name text,
  author_linkedin_url text,
  company_name text not null default 'Unknown',
  normalized_company_name text not null default '',
  job_title text not null default 'Job opening',
  job_description text,
  location text default 'Visakhapatnam',
  experience text,
  salary text,
  extracted_emails text[] not null default '{}',
  primary_email text,
  extracted_phones text[] not null default '{}',
  raw_payload jsonb,
  review_status text not null default 'pending_review'
    check (review_status in ('pending_review', 'whitelisted', 'ignored', 'published_to_site')),
  whitelist_id uuid references public.linkedin_outreach_whitelist(id) on delete set null,
  published_job_id uuid references public.jobs(id) on delete set null,
  posted_at timestamptz,
  fetched_at timestamptz not null default timezone('utc', now()),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_linkedin_leads_review_status
  on public.linkedin_leads (review_status, fetched_at desc);

create index if not exists idx_linkedin_leads_whitelist_id
  on public.linkedin_leads (whitelist_id, fetched_at desc);

create index if not exists idx_linkedin_leads_primary_email
  on public.linkedin_leads (lower(primary_email))
  where primary_email is not null;

drop trigger if exists set_linkedin_leads_updated_at on public.linkedin_leads;
create trigger set_linkedin_leads_updated_at
before update on public.linkedin_leads
for each row
execute function public.set_updated_at();

-- 3. Proposal Email Dispatch Log
create table if not exists public.linkedin_outreach_emails (
  id uuid primary key default gen_random_uuid(),
  whitelist_id uuid not null references public.linkedin_outreach_whitelist(id) on delete cascade,
  lead_id uuid references public.linkedin_leads(id) on delete set null,
  to_email text not null,
  from_email text not null default 'kiran@jobsinvizag.in',
  subject text not null,
  body_text text,
  body_html text,
  trigger_type text not null
    check (trigger_type in ('initial_whitelist', 'new_job_followup', 'manual')),
  send_status text not null
    check (send_status in ('sent', 'failed', 'skipped_cooldown', 'dry_run')),
  resend_email_id text,
  error_message text,
  sent_at timestamptz not null default timezone('utc', now()),
  created_by uuid references auth.users(id) on delete set null
);

create index if not exists idx_linkedin_outreach_emails_whitelist
  on public.linkedin_outreach_emails (whitelist_id, sent_at desc);

create index if not exists idx_linkedin_outreach_emails_sent_at
  on public.linkedin_outreach_emails (sent_at desc);

-- 4. Outreach Template & Cooldown Settings
create table if not exists public.linkedin_outreach_settings (
  id text primary key default 'default',
  from_email text not null default 'kiran@jobsinvizag.in',
  from_name text not null default 'Kiran Kumar - JobsInVizag',
  cooldown_days integer not null default 7 check (cooldown_days >= 0 and cooldown_days <= 90),
  default_subject text not null,
  default_body text not null,
  followup_subject text not null,
  followup_body text not null,
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists set_linkedin_outreach_settings_updated_at on public.linkedin_outreach_settings;
create trigger set_linkedin_outreach_settings_updated_at
before update on public.linkedin_outreach_settings
for each row
execute function public.set_updated_at();

insert into public.linkedin_outreach_settings (
  id,
  from_email,
  from_name,
  cooldown_days,
  default_subject,
  default_body,
  followup_subject,
  followup_body
)
values (
  'default',
  'kiran@jobsinvizag.in',
  'Kiran Kumar - JobsInVizag',
  7,
  'Reach local Vizag candidates for {{job_title}} at {{company_name}} — JobsInVizag.in',
  E'Hi {{author_name}},\n\nI came across your recent hiring post on LinkedIn and wanted to introduce JobsInVizag.in, a local job portal dedicated to connecting employers with job seekers in Visakhapatnam.\n\nWe are building a growing recruitment community with:\n- 9,000+ Instagram followers\n- A dedicated job portal for Visakhapatnam\n- An active community of freshers and experienced professionals\n- Direct connections between employers and job seekers\n\nWe would be happy to publish your current and upcoming job vacancies on our website completely FREE of charge.\nYou can share your job requirements along with your official application link or recruitment contact details, and we will take care of publishing them.\nThere are no charges or commitments for standard website job postings.\n\nWe would love to support your hiring requirements and establish a long-term association with your organization.\n\nLooking forward to hearing from you.\n\nBest Regards,\nKiran Kumar\nFounder | JobsInVizag.in\nWebsite: https://jobsinvizag.in\nInstagram: https://www.instagram.com/jobsinvizag.in/\nEmail: kiran@jobsinvizag.in',
  'New opening noticed: {{job_title}} at {{company_name}} — feature free on JobsInVizag.in',
  E'Hi {{company_name}} Hiring Team,\n\nWe noticed your new LinkedIn job posting for {{job_title}} in Visakhapatnam.\n\nAs a follow-up from JobsInVizag.in, we can list {{job_title}} for {{company_name}} and route local Vizag candidates directly to your hiring inbox—completely free to get started.\n\nJust reply "Yes" to this email with your preferred apply link or contact details and we will take care of the rest.\n\nWarm regards,\nKiran Kumar\nFounder, JobsInVizag.in\nhttps://jobsinvizag.in'
)
on conflict (id) do nothing;

-- 5. Admin-only RLS across all 4 tables
alter table public.linkedin_outreach_whitelist enable row level security;
alter table public.linkedin_leads enable row level security;
alter table public.linkedin_outreach_emails enable row level security;
alter table public.linkedin_outreach_settings enable row level security;

drop policy if exists "Admins full access linkedin_outreach_whitelist" on public.linkedin_outreach_whitelist;
create policy "Admins full access linkedin_outreach_whitelist"
on public.linkedin_outreach_whitelist
for all
to authenticated
using (
  exists (
    select 1
    from public.admin_users admin_user
    where admin_user.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.admin_users admin_user
    where admin_user.user_id = auth.uid()
  )
);

drop policy if exists "Admins full access linkedin_leads" on public.linkedin_leads;
create policy "Admins full access linkedin_leads"
on public.linkedin_leads
for all
to authenticated
using (
  exists (
    select 1
    from public.admin_users admin_user
    where admin_user.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.admin_users admin_user
    where admin_user.user_id = auth.uid()
  )
);

drop policy if exists "Admins full access linkedin_outreach_emails" on public.linkedin_outreach_emails;
create policy "Admins full access linkedin_outreach_emails"
on public.linkedin_outreach_emails
for all
to authenticated
using (
  exists (
    select 1
    from public.admin_users admin_user
    where admin_user.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.admin_users admin_user
    where admin_user.user_id = auth.uid()
  )
);

drop policy if exists "Admins full access linkedin_outreach_settings" on public.linkedin_outreach_settings;
create policy "Admins full access linkedin_outreach_settings"
on public.linkedin_outreach_settings
for all
to authenticated
using (
  exists (
    select 1
    from public.admin_users admin_user
    where admin_user.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.admin_users admin_user
    where admin_user.user_id = auth.uid()
  )
);
