-- Allow logging manual phone call outreach ('call') alongside 'email' and 'whatsapp'
alter table public.linkedin_outreach_emails
  drop constraint if exists linkedin_outreach_emails_channel_check;

alter table public.linkedin_outreach_emails
  add constraint linkedin_outreach_emails_channel_check
  check (channel in ('email', 'whatsapp', 'call'));
