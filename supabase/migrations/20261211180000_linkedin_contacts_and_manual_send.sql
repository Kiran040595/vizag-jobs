-- Store HR Name, Phone/Mobile & WhatsApp numbers on LinkedIn leads & saved contacts,
-- allow saving contacts without email (phone/WhatsApp only), and disable automatic email sending by default.

-- 1. Add primary_phone & whatsapp_number to linkedin_leads
alter table public.linkedin_leads
  add column if not exists primary_phone text,
  add column if not exists whatsapp_number text;

update public.linkedin_leads
set
  primary_phone = coalesce(primary_phone, extracted_phones[1]),
  whatsapp_number = coalesce(
    whatsapp_number,
    case
      when coalesce(job_description, '') ~* 'whatsapp|wa\.me' then coalesce(primary_phone, extracted_phones[1])
      else null
    end
  )
where primary_phone is null
  and cardinality(extracted_phones) > 0;

-- 2. Extend linkedin_outreach_whitelist to act as the full HR & Company Contact directory
alter table public.linkedin_outreach_whitelist
  alter column email drop not null;

drop index if exists public.idx_linkedin_outreach_whitelist_email_lower;
create unique index if not exists idx_linkedin_outreach_whitelist_email_lower
  on public.linkedin_outreach_whitelist (lower(email))
  where email is not null;

alter table public.linkedin_outreach_whitelist
  add column if not exists hr_name text,
  add column if not exists phone_number text,
  add column if not exists whatsapp_number text;

create index if not exists idx_linkedin_outreach_whitelist_phone
  on public.linkedin_outreach_whitelist (phone_number)
  where phone_number is not null;

create index if not exists idx_linkedin_outreach_whitelist_whatsapp
  on public.linkedin_outreach_whitelist (whatsapp_number)
  where whatsapp_number is not null;

-- 3. Disable auto-sending proposals by default (admin triggers via "Send Mail" button)
alter table public.linkedin_outreach_settings
  add column if not exists auto_send_proposals boolean not null default false;

update public.linkedin_outreach_settings
set auto_send_proposals = false
where id = 'default';
