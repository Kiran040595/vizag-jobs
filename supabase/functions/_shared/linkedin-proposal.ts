export const DEFAULT_PROPOSAL_SUBJECT =
  'Reach local Vizag candidates for {{job_title}} at {{company_name}} — JobsInVizag.in';

export const DEFAULT_PROPOSAL_BODY = [
  'Hi {{company_name}} Hiring Team,',
  '',
  'I saw your recent LinkedIn hiring update for {{job_title}} in Visakhapatnam.',
  '',
  'I run JobsInVizag.in — a dedicated local job portal connecting Vizag & Andhra Pradesh employers directly with pre-registered local graduates and experienced professionals.',
  '',
  'We would love to help {{company_name}} get direct, relevant Vizag applications for {{job_title}} at zero initial cost:',
  '- Free employer account & job listing on JobsInVizag.in',
  '- Direct applicant resumes & WhatsApp/email alerts',
  '- Local SEO visibility for Visakhapatnam job seekers',
  '',
  'Would you like me to publish your opening or set up a quick free employer profile for {{company_name}}?',
  '',
  'You can reply directly to this email or reach me at kiran@jobsinvizag.in.',
  '',
  'Warm regards,',
  'Kiran Kumar',
  'Founder, JobsInVizag.in',
  'https://jobsinvizag.in',
].join('\n');

export const DEFAULT_FOLLOWUP_SUBJECT =
  'New opening noticed: {{job_title}} at {{company_name}} — feature free on JobsInVizag.in';

export const DEFAULT_FOLLOWUP_BODY = [
  'Hi {{company_name}} Hiring Team,',
  '',
  'We noticed your new LinkedIn job posting for {{job_title}} in Visakhapatnam.',
  '',
  'As a follow-up from JobsInVizag.in, we can list {{job_title}} for {{company_name}} and route local Vizag candidates directly to your hiring inbox—completely free to get started.',
  '',
  'Just reply "Yes" to this email with your preferred apply link or contact details and we will take care of the rest.',
  '',
  'Warm regards,',
  'Kiran Kumar',
  'Founder, JobsInVizag.in',
  'https://jobsinvizag.in',
].join('\n');

const escapeHtml = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function renderProposalTemplate(
  template: string,
  vars: {
    company_name?: string | null;
    job_title?: string | null;
    author_name?: string | null;
    post_url?: string | null;
    source_url?: string | null;
  } = {},
): string {
  const rawCo = String(vars.company_name || '').trim();
  const companyName = rawCo && rawCo.toLowerCase() !== 'unknown' ? rawCo : 'your team';
  const jobTitle = String(vars.job_title || '').trim() || 'your open position';
  const authorName = String(vars.author_name || '').trim() || 'Hiring Team';
  const postUrl = String(vars.post_url || vars.source_url || '').trim();

  return String(template || '')
    .replace(/\{\{\s*company_name\s*\}\}/gi, companyName)
    .replace(/\{\{\s*job_title\s*\}\}/gi, jobTitle)
    .replace(/\{\{\s*author_name\s*\}\}/gi, authorName)
    .replace(/\{\{\s*post_url\s*\}\}/gi, postUrl);
}

export function buildProposalEmailHtml({
  subject,
  bodyText,
}: {
  subject: string;
  bodyText: string;
}): string {
  const paragraphs = String(bodyText || '')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  const htmlBlocks = paragraphs
    .map((block) => {
      const lines = block.split('\n').map((l) => l.trim());
      if (lines.every((l) => l.startsWith('- '))) {
        const items = lines
          .map((l) => `<li style="margin:4px 0;">${escapeHtml(l.slice(2))}</li>`)
          .join('');
        return `<ul style="margin:12px 0;padding-left:20px;color:#334155;">${items}</ul>`;
      }
      return `<p style="margin:0 0 12px;line-height:1.6;color:#1e293b;">${lines
        .map(escapeHtml)
        .join('<br/>')}</p>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#f8fafc;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;padding:24px;">
    <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;padding:24px;">
      <div style="margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid #f1f5f9;">
        <span style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#0891b2;">JobsInVizag.in</span>
        <span style="font-size:12px;color:#64748b;"> · Visakhapatnam Local Hiring Partner</span>
      </div>
      ${htmlBlocks || `<p style="margin:0;">${escapeHtml(subject)}</p>`}
      <div style="margin-top:20px;padding-top:14px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
        Sent from <a href="mailto:kiran@jobsinvizag.in" style="color:#0891b2;text-decoration:none;">kiran@jobsinvizag.in</a> ·
        <a href="https://jobsinvizag.in" style="color:#0891b2;text-decoration:none;">https://jobsinvizag.in</a>
      </div>
    </div>
  </div>
</body>
</html>`;
}
