-- Add editable WhatsApp outreach template to settings and support WhatsApp channel logging in linkedin_outreach_emails

alter table public.linkedin_outreach_settings
  add column if not exists whatsapp_body text;

update public.linkedin_outreach_settings
set whatsapp_body = coalesce(
  whatsapp_body,
  E'Hi {{author_name}},\n\nI came across your recent hiring post on LinkedIn and wanted to introduce *JobsInVizag.in* — a dedicated local job portal connecting employers with freshers and experienced professionals in Visakhapatnam (with 9,000+ Instagram followers).\n\nWe would love to invite your organization to publish your current and upcoming job vacancies on our website completely *FREE of charge* — no subscription fees or commitments.\n\n🌐 Website: https://jobsinvizag.in\n📸 Instagram: https://www.instagram.com/jobsinvizag.in/\n\nJust share your job requirements or official apply link here, and we will take care of publishing them for Vizag candidates!\n\nBest Regards,\nKiran Kumar\nFounder | JobsInVizag.in\nkiran@jobsinvizag.in'
)
where id = 'default';

alter table public.linkedin_outreach_emails
  alter column to_email drop not null,
  add column if not exists channel text not null default 'email'
    check (channel in ('email', 'whatsapp')),
  add column if not exists to_phone text;
