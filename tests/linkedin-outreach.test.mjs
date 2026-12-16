/**
 * Unit & integration tests for LinkedIn lead extraction, whitelisting,
 * proposal email templates, 7-day cooldown, and batch processing.
 *
 * Run with: node --test tests/linkedin-outreach.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  cleanLeadAuthorName,
  extractEmailsFromText,
  extractLinkedInLeadFromJob,
  extractPhonesFromText,
  extractWhatsAppNumbersFromText,
  findMatchingWhitelistEntry,
  formatPhoneTelHref,
  formatWhatsAppHref,
  inferCompanyNameFromLead,
  isFollowupDue,
  isValidEmailAddress,
  isWithinCooldown,
  normalizeCompanyKey,
  summarizeContactChannels,
} from '../src/lib/linkedinLeadExtractor.js';
import {
  buildProposalEmailHtml,
  buildProposalMailUrls,
  buildWhatsAppComposeUrl,
  DEFAULT_PROPOSAL_BODY,
  DEFAULT_PROPOSAL_SUBJECT,
  DEFAULT_WHATSAPP_BODY,
  renderProposalTemplate,
} from '../src/lib/linkedinProposalTemplate.js';
import { processLinkedInLeadsBatch } from '../scripts/lib/pipeline-leads.mjs';

describe('linkedinLeadExtractor', () => {
  it('extracts valid recruiter emails and filters out noise/noreply/assets', () => {
    const postText = `
      We are hiring Python Developers in Visakhapatnam!
      Send resume to HR.Vizag@AcmeTech.in, mailto:careers@acmetech.in.
      Do not reply to noreply@linkedin.com or test@example.com or icon@2x.png or kiran@jobsinvizag.in.
    `;
    assert.deepEqual(extractEmailsFromText(postText), [
      'hr.vizag@acmetech.in',
      'careers@acmetech.in',
    ]);
    assert.equal(isValidEmailAddress('hr@company.co.in'), true);
    assert.equal(isValidEmailAddress('noreply@company.com'), false);
    assert.equal(isValidEmailAddress('logo@2x.png'), false);
  });

  it('extracts and normalizes Indian mobile and WhatsApp numbers', () => {
    const text = 'WhatsApp CV on +91 98480 12345 or https://wa.me/919123456789 or call 09848012345';
    const phones = extractPhonesFromText(text);
    const wa = extractWhatsAppNumbersFromText(text);
    assert.deepEqual(phones, ['+919123456789', '+919848012345']);
    assert.deepEqual(wa, ['+919123456789', '+919848012345']);
    assert.equal(formatWhatsAppHref('+919848012345'), 'https://wa.me/919848012345');
  });

  it('normalizes company names for repeat matching and rejects placeholders', () => {
    assert.equal(normalizeCompanyKey('Acme Tech Solutions Pvt. Ltd.'), 'acme tech solutions');
    assert.equal(normalizeCompanyKey('Acme Tech Solutions Private Limited'), 'acme tech solutions');
    assert.equal(normalizeCompanyKey('Unknown'), '');
    assert.equal(normalizeCompanyKey('Employer name shared during interview'), '');
  });

  it('separates email, company, title, description, and author from fetched LinkedIn job', () => {
    const lead = extractLinkedInLeadFromJob({
      title: 'React Developer',
      company: 'Coastal Infotech Pvt Ltd',
      location: 'Visakhapatnam',
      experience: '1-3 years',
      source_kind: 'linkedin_post',
      source_url: 'https://www.linkedin.com/posts/coastal_hiring-activity-123?utm_source=share',
      author_name: 'Priya HR',
      author_linkedin_url: 'https://www.linkedin.com/in/priya-hr',
      linkedin_post_text: 'Hiring React Developer in Vizag. Email resume to talent@coastalinfotech.in or WhatsApp 9988776655.',
    });

    assert.equal(lead.dedupe_key, 'https://www.linkedin.com/posts/coastal_hiring-activity-123');
    assert.equal(lead.source_kind, 'linkedin_post');
    assert.equal(lead.primary_email, 'talent@coastalinfotech.in');
    assert.deepEqual(lead.extracted_emails, ['talent@coastalinfotech.in']);
    assert.deepEqual(lead.extracted_phones, ['+919988776655']);
    assert.equal(lead.primary_phone, '+919988776655');
    assert.equal(lead.whatsapp_number, '+919988776655');
    assert.equal(lead.company_name, 'Coastal Infotech Pvt Ltd');
    assert.equal(lead.normalized_company_name, 'coastal infotech');
    assert.equal(lead.job_title, 'React Developer');
    assert.match(lead.job_description, /Hiring React Developer in Vizag/);
    assert.equal(lead.author_name, 'Priya HR');
    assert.equal(lead.author_linkedin_url, 'https://www.linkedin.com/in/priya-hr');
  });

  it('matches whitelist entries by email first, then normalized company name', () => {
    const whitelist = [
      { id: 'w1', company_name: 'Coastal Infotech', normalized_company_name: 'coastal infotech', email: 'hr@coastal.in', status: 'whitelisted' },
      { id: 'w2', company_name: 'Spam Consultancy', normalized_company_name: 'spam consultancy', email: 'spam@consult.in', status: 'blocked' },
    ];

    assert.equal(
      findMatchingWhitelistEntry({ primary_email: 'HR@COASTAL.IN', company_name: 'Other Name' }, whitelist)?.id,
      'w1',
    );
    assert.equal(
      findMatchingWhitelistEntry({ primary_email: 'jobs@coastal.in', company_name: 'Coastal Infotech Pvt Ltd' }, whitelist)?.id,
      'w1',
    );
    assert.equal(
      findMatchingWhitelistEntry(
        { primary_email: null, whatsapp_number: '9988776655', company_name: 'Different Name' },
        [{ id: 'w3', company_name: 'WA Co', email: null, whatsapp_number: '+919988776655', status: 'whitelisted' }],
      )?.id,
      'w3',
    );
    assert.equal(
      findMatchingWhitelistEntry({ primary_email: null, company_name: 'Spam Consultancy' }, whitelist)?.status,
      'blocked',
    );
    assert.equal(
      findMatchingWhitelistEntry({ primary_email: 'new@brandnew.io', company_name: 'Brand New Co' }, whitelist),
      null,
    );
  });

  it('enforces 7-day proposal cooldown window accurately', () => {
    const now = new Date('2026-12-11T10:00:00.000Z');
    assert.equal(isWithinCooldown(null, 7, now), false);
    assert.equal(isWithinCooldown('2026-12-05T10:00:00.000Z', 7, now), true); // 6 days ago
    assert.equal(isWithinCooldown('2026-12-04T11:00:00.000Z', 7, now), true); // 6d 23h ago
    assert.equal(isWithinCooldown('2026-12-04T09:00:00.000Z', 7, now), false); // 7d 1h ago
  });

  it('extracts obfuscated emails without matching normal English prose', () => {
    const text = `
      Walk-in interview available at our Vizag office!
      Send resume to hr [at] coastaltech [dot] com or talent(at)vizaglabs(dot)co(dot)in
      or careers at harborsoft dot in.
    `;
    assert.deepEqual(extractEmailsFromText(text), [
      'hr@coastaltech.com',
      'talent@vizaglabs.co.in',
      'careers@harborsoft.in',
    ]);
  });

  it('cleans noisy LinkedIn HR headlines and infers company names from text or corporate domain', () => {
    assert.equal(cleanLeadAuthorName('Priya Sharma | Talent Acquisition at Acme'), 'Priya Sharma');
    assert.equal(cleanLeadAuthorName('Kiran Kumar — HR Lead'), 'Kiran Kumar');
    assert.equal(cleanLeadAuthorName('Unknown'), null);

    assert.equal(
      inferCompanyNameFromLead({
        companyName: 'Unknown',
        primaryEmail: 'hr@gmail.com',
        jobDescription: 'We at Coastal Infotech are hiring React Developers in Vizag.',
      }),
      'Coastal Infotech',
    );
    assert.equal(
      inferCompanyNameFromLead({
        companyName: 'Unknown',
        primaryEmail: 'careers@vizagbytes.in',
        jobDescription: 'Hiring Node.js developer immediately.',
      }),
      'Vizagbytes',
    );
    assert.equal(
      inferCompanyNameFromLead({
        companyName: 'Unknown',
        primaryEmail: 'hr@gmail.com',
        jobDescription: 'Hiring sales executives in Visakhapatnam.',
      }),
      'Unknown',
    );
  });

  it('computes manual follow-up due status accurately', () => {
    const now = new Date('2026-12-15T10:00:00.000Z');
    assert.deepEqual(
      isFollowupDue({ status: 'whitelisted', reply_status: 'awaiting_reply', last_proposal_sent_at: null }, 7, now),
      { due: true, reason: 'never_contacted' },
    );
    assert.deepEqual(
      isFollowupDue(
        {
          status: 'whitelisted',
          reply_status: 'awaiting_reply',
          last_proposal_sent_at: '2026-12-01T10:00:00.000Z',
          last_job_detected_at: '2026-12-12T10:00:00.000Z',
        },
        7,
        now,
      ),
      { due: true, reason: 'new_job_since_last_mail' },
    );
    assert.deepEqual(
      isFollowupDue(
        {
          status: 'whitelisted',
          reply_status: 'awaiting_reply',
          last_proposal_sent_at: '2026-12-01T10:00:00.000Z',
          last_job_detected_at: '2026-11-30T10:00:00.000Z',
        },
        7,
        now,
      ),
      { due: true, reason: 'cooldown_elapsed' },
    );
    assert.deepEqual(
      isFollowupDue(
        {
          status: 'whitelisted',
          reply_status: 'awaiting_reply',
          last_proposal_sent_at: '2026-12-12T10:00:00.000Z',
        },
        7,
        now,
      ),
      { due: false, reason: null },
    );
    assert.deepEqual(
      isFollowupDue(
        { status: 'whitelisted', reply_status: 'replied', last_proposal_sent_at: '2026-12-01T10:00:00.000Z' },
        7,
        now,
      ),
      { due: false, reason: null },
    );
    assert.deepEqual(
      isFollowupDue({ status: 'paused', reply_status: 'awaiting_reply', last_proposal_sent_at: null }, 7, now),
      { due: false, reason: null },
    );
  });

  it('builds tel dial links and summarizes Called, WhatsApp, Gmail, and All channel statuses', () => {
    assert.equal(formatPhoneTelHref('98480 12345'), 'tel:+919848012345');
    assert.equal(formatPhoneTelHref('040-23456789'), 'tel:04023456789');
    assert.equal(formatPhoneTelHref('123'), null);

    const none = summarizeContactChannels([], { proposals_sent_count: 0, last_proposal_sent_at: null });
    assert.equal(none.anyContacted, false);
    assert.equal(none.allThree, false);

    const partial = summarizeContactChannels([
      { channel: 'call', send_status: 'sent', resend_email_id: 'phone_call', sent_at: '2026-12-15T10:00:00Z' },
      { channel: 'whatsapp', send_status: 'sent', resend_email_id: 'whatsapp_app', sent_at: '2026-12-15T10:05:00Z' },
      { channel: 'email', send_status: 'failed', resend_email_id: 'gmail_app', sent_at: '2026-12-15T10:10:00Z' },
    ]);
    assert.equal(partial.called, true);
    assert.equal(partial.whatsapp, true);
    assert.equal(partial.gmail, false);
    assert.equal(partial.allThree, false);

    const all = summarizeContactChannels([
      { channel: 'call', send_status: 'sent', resend_email_id: 'phone_call', sent_at: '2026-12-15T10:00:00Z' },
      { channel: 'whatsapp', send_status: 'sent', resend_email_id: 'whatsapp_app', sent_at: '2026-12-15T10:05:00Z' },
      { channel: 'email', send_status: 'sent', resend_email_id: 'gmail_app', sent_at: '2026-12-15T10:10:00Z' },
    ]);
    assert.equal(all.called, true);
    assert.equal(all.whatsapp, true);
    assert.equal(all.gmail, true);
    assert.equal(all.allThree, true);
    assert.equal(all.totalOutreach, 3);
  });
});

describe('linkedinProposalTemplate', () => {
  it('renders subject, plain text, and escaped HTML safely', () => {
    const subject = renderProposalTemplate(DEFAULT_PROPOSAL_SUBJECT, {
      company_name: 'Coastal <Infotech>',
      job_title: 'QA Engineer',
    });
    assert.equal(subject, 'Reach local Vizag candidates for QA Engineer at Coastal <Infotech> — JobsInVizag.in');

    const body = renderProposalTemplate(DEFAULT_PROPOSAL_BODY, {
      author_name: 'Priya <HR>',
      company_name: 'Coastal <Infotech>',
      job_title: 'QA Engineer',
    });
    assert.match(body, /Hi Priya <HR>,/);
    assert.match(body, /9,000\+ followers on Instagram/);
    assert.match(body, /Why JobsInVizag\.in\?/);
    assert.match(body, /kiran@jobsinvizag\.in/);

    // When HR name is missing, fall back to company name, then Hiring Team
    const companyFallback = renderProposalTemplate(DEFAULT_PROPOSAL_BODY, {
      author_name: '',
      company_name: 'Rephase',
    });
    assert.match(companyFallback, /^Hi Rephase,/);

    const genericFallback = renderProposalTemplate(DEFAULT_PROPOSAL_BODY, {
      author_name: null,
      company_name: 'Unknown',
    });
    assert.match(genericFallback, /^Hi Hiring Team,/);

    const html = buildProposalEmailHtml({ subject, bodyText: body });
    assert.match(html, /Priya &lt;HR&gt;/);
    assert.match(html, /mailto:kiran@jobsinvizag\.in/);

    const urls = buildProposalMailUrls({
      toEmail: 'hr@coastal.in',
      subject,
      bodyText: body,
    });
    assert.match(urls.mailtoUrl, /^mailto:hr@coastal\.in\?subject=/);
    assert.match(urls.mailtoUrl, /body=Hi%20Priya/);
    assert.match(urls.gmailWebUrl, /^https:\/\/mail\.google\.com\/mail\/\?view=cm&fs=1&to=hr%40coastal\.in/);
  });

  it('renders WhatsApp outreach template and builds wa.me URL cleanly', () => {
    const waText = renderProposalTemplate(DEFAULT_WHATSAPP_BODY, {
      author_name: '',
      company_name: 'Vizag Tech',
    });
    assert.match(waText, /^Hi Vizag Tech,/);
    assert.match(waText, /\*JobsInVizag\.in\*/);
    assert.match(waText, /9,000\+ Instagram followers/);
    assert.match(waText, /https:\/\/jobsinvizag\.in\/employer\/register/);
    assert.match(waText, /unlimited job/i);
    assert.doesNotMatch(waText, /take care of publishing/i);

    const waUrl = buildWhatsAppComposeUrl({
      phone: '98765 43210',
      messageText: waText,
    });
    assert.match(waUrl, /^https:\/\/wa\.me\/919876543210\?text=Hi%20Vizag%20Tech/);

    const waFormatted = buildWhatsAppComposeUrl({
      phone: '+91 91234-56789',
      messageText: 'Hello HR',
    });
    assert.equal(waFormatted, 'https://wa.me/919123456789?text=Hello%20HR');

    assert.equal(buildWhatsAppComposeUrl({ phone: '12345', messageText: waText }), '');
    assert.equal(buildWhatsAppComposeUrl({ phone: '', messageText: waText }), '');
  });
});

function createMockSupabase({
  initialLeads = [],
  initialWhitelist = [],
  cooldownDays = 7,
  autoSendProposals = false,
} = {}) {
  const leads = [...initialLeads];
  const whitelist = [...initialWhitelist];
  const emails = [];
  let seq = 1;

  const makeTableApi = (table) => {
    if (table === 'linkedin_leads') {
      return {
        select() {
          return {
            range(from, to) {
              return Promise.resolve({ data: leads.slice(from, to + 1), error: null });
            },
          };
        },
        insert(row) {
          const saved = { id: `lead-${seq++}`, ...row };
          leads.push(saved);
          return {
            select() {
              return {
                single: () => Promise.resolve({ data: saved, error: null }),
              };
            },
            then: (resolve) => resolve({ data: saved, error: null }),
          };
        },
      };
    }

    if (table === 'linkedin_outreach_whitelist') {
      return {
        select() {
          return Promise.resolve({ data: whitelist, error: null });
        },
        update(patch) {
          return {
            eq(col, val) {
              const idx = whitelist.findIndex((w) => w[col] === val);
              if (idx >= 0) Object.assign(whitelist[idx], patch);
              return Promise.resolve({ data: whitelist[idx] || null, error: null });
            },
          };
        },
      };
    }

    if (table === 'linkedin_outreach_settings') {
      return {
        select() {
          return {
            eq() {
              return {
                maybeSingle: () =>
                  Promise.resolve({
                    data: {
                      cooldown_days: cooldownDays,
                      from_email: 'kiran@jobsinvizag.in',
                      auto_send_proposals: autoSendProposals,
                    },
                    error: null,
                  }),
              };
            },
          };
        },
      };
    }

    if (table === 'linkedin_outreach_emails') {
      return {
        insert(row) {
          const saved = { id: `mail-${seq++}`, ...row };
          emails.push(saved);
          return Promise.resolve({ data: saved, error: null });
        },
      };
    }

    throw new Error(`Unexpected table: ${table}`);
  };

  return {
    from: makeTableApi,
    _state: { leads, whitelist, emails },
  };
}

describe('processLinkedInLeadsBatch', () => {
  it('separates first-time leads for review, blocks blocked companies, and tracks+emails whitelisted companies with cooldown', async () => {
    const now = new Date('2026-12-11T10:00:00.000Z');
    const mockDb = createMockSupabase({
      initialLeads: [{ dedupe_key: 'https://www.linkedin.com/posts/already-seen' }],
      initialWhitelist: [
        {
          id: 'wl-1',
          company_name: 'Trusted Vizag Tech',
          normalized_company_name: 'trusted vizag tech',
          email: 'hr@trustedvizag.in',
          status: 'whitelisted',
          last_proposal_sent_at: '2026-12-01T10:00:00.000Z', // 10 days ago (> 7d cooldown)
          proposals_sent_count: 1,
          jobs_detected_count: 1,
        },
        {
          id: 'wl-blocked',
          company_name: 'Fake Agency',
          normalized_company_name: 'fake agency',
          email: 'scam@fake.in',
          status: 'blocked',
        },
      ],
    });

    const sentProposals = [];
    const sendProposalFn = async (payload) => {
      sentProposals.push(payload);
      return { ok: true, email_id: 'resend-123' };
    };

    const fetchedJobs = [
      // 1. Already exists in linkedin_leads -> skipped
      {
        title: 'Old Role',
        company: 'Old Co',
        source_kind: 'linkedin_post',
        source_url: 'https://www.linkedin.com/posts/already-seen',
        linkedin_post_text: 'Old post',
      },
      // 2. First-time unseen company -> pending_review (no email sent!)
      {
        title: 'Java Developer',
        company: 'New Vizag Labs',
        source_kind: 'linkedin_post',
        source_url: 'https://www.linkedin.com/posts/new-vizag-labs-java',
        linkedin_post_text: 'Hiring Java Developer in Vizag. Apply at jobs@newvizaglabs.com',
      },
      // 3. Whitelisted company outside cooldown -> tracked + emailed once
      {
        title: 'Backend Engineer',
        company: 'Trusted Vizag Tech Pvt Ltd',
        source_kind: 'linkedin_post',
        source_url: 'https://www.linkedin.com/posts/trusted-backend',
        linkedin_post_text: 'Hiring Backend Engineer! Email hr@trustedvizag.in',
      },
      // 4. Second new job from same whitelisted company in same batch -> tracked, email skipped by cooldown
      {
        title: 'QA Analyst',
        company: 'Trusted Vizag Tech',
        source_kind: 'linkedin_job',
        source_url: 'https://www.linkedin.com/jobs/view/999001',
        description: 'Looking for QA Analyst in Visakhapatnam.',
      },
      // 5. Blocked company -> ignored
      {
        title: 'Data Entry',
        company: 'Fake Agency',
        source_kind: 'linkedin_post',
        source_url: 'https://www.linkedin.com/posts/fake-agency-1',
        linkedin_post_text: 'Contact scam@fake.in',
      },
    ];

    const result = await processLinkedInLeadsBatch({
      fetchedJobs,
      dryRun: false,
      supabase: mockDb,
      sendProposalFn,
      autoSendOverride: true,
      now,
      log: () => {},
    });

    assert.equal(result.stats.fetched, 5);
    assert.equal(result.stats.skippedPreSeo, 1);
    assert.equal(result.stats.leadsSaved, 1);
    assert.equal(result.stats.whitelistedMatched, 2);
    assert.equal(result.stats.proposalsSent, 1);
    assert.equal(result.stats.proposalsSkippedCooldown, 1);
    assert.equal(result.stats.leadsIgnored, 1);

    assert.equal(sentProposals.length, 1);
    assert.equal(sentProposals[0].to_email, 'hr@trustedvizag.in');
    assert.equal(sentProposals[0].action, 'new_job_followup');
    assert.equal(sentProposals[0].job_title, 'Backend Engineer');

    // Whitelisted company jobs_detected_count incremented from 1 -> 3 (for both new jobs)
    assert.equal(mockDb._state.whitelist[0].jobs_detected_count, 3);
    // Cooldown log recorded for 2nd job from Trusted Vizag Tech
    assert.equal(mockDb._state.emails.length, 1);
    assert.equal(mockDb._state.emails[0].send_status, 'skipped_cooldown');

    // Pending lead extracted email cleanly
    const pendingLead = mockDb._state.leads.find((l) => l.review_status === 'pending_review');
    assert.equal(pendingLead.primary_email, 'jobs@newvizaglabs.com');
    assert.equal(pendingLead.company_name, 'New Vizag Labs');
  });

  it('does not auto-send emails when auto_send_proposals is false (manual Send Mail mode)', async () => {
    const mockDb = createMockSupabase({
      autoSendProposals: false,
      initialWhitelist: [
        {
          id: 'wl-1',
          company_name: 'Trusted Vizag Tech',
          normalized_company_name: 'trusted vizag tech',
          email: 'hr@trustedvizag.in',
          status: 'whitelisted',
          last_proposal_sent_at: null,
          proposals_sent_count: 0,
          jobs_detected_count: 1,
        },
      ],
    });
    let sendCount = 0;
    const result = await processLinkedInLeadsBatch({
      fetchedJobs: [
        {
          title: 'Frontend Dev',
          company: 'Trusted Vizag Tech',
          author_name: 'Kiran HR',
          source_kind: 'linkedin_post',
          source_url: 'https://www.linkedin.com/posts/trusted-frontend',
          linkedin_post_text: 'Send CV on WhatsApp 9988776655 or hr@trustedvizag.in',
        },
      ],
      dryRun: false,
      supabase: mockDb,
      sendProposalFn: async () => {
        sendCount += 1;
        return { ok: true };
      },
      log: () => {},
    });

    assert.equal(sendCount, 0);
    assert.equal(result.stats.proposalsSent, 0);
    assert.equal(result.stats.whitelistedMatched, 1);
    assert.equal(mockDb._state.whitelist[0].jobs_detected_count, 2);
    assert.equal(mockDb._state.whitelist[0].hr_name, 'Kiran HR');
    assert.equal(mockDb._state.whitelist[0].whatsapp_number, '+919988776655');
  });
});
