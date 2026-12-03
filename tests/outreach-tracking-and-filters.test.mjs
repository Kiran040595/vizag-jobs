import assert from 'node:assert/strict';
import { test } from 'node:test';

import { filterApplications } from '../src/lib/applicationFilters.js';
import {
  getApplicationOutreach,
  getOutreachBadges,
  matchesOutreachFilter,
  mergeVcfOutreach,
  mergeWhatsappOutreach,
  summarizeOutreachCounts,
} from '../src/lib/outreachTracking.js';

test('mergeWhatsappOutreach and mergeVcfOutreach accumulate distinct templates and VCF state cleanly', () => {
  let outreach = getApplicationOutreach({});
  assert.deepEqual(outreach.whatsappTemplatesSent, []);
  assert.equal(outreach.vcfDownloaded, false);

  outreach = mergeWhatsappOutreach(outreach, 'group_invite', '2026-12-03T03:00:00.000Z');
  outreach = mergeWhatsappOutreach(outreach, 'group_invite', '2026-12-03T03:05:00.000Z');
  outreach = mergeWhatsappOutreach(outreach, 'shortlisted', '2026-12-03T03:10:00.000Z');
  outreach = mergeVcfOutreach(outreach, '2026-12-03T03:15:00.000Z');

  assert.deepEqual(outreach.whatsappTemplatesSent, ['group_invite', 'shortlisted']);
  assert.equal(outreach.lastWhatsappTemplate, 'shortlisted');
  assert.equal(outreach.whatsappSentCount, 3);
  assert.equal(outreach.vcfDownloaded, true);
  assert.equal(outreach.vcfDownloadCount, 1);

  const badges = getOutreachBadges({ outreach });
  assert.deepEqual(
    badges.map((b) => b.label),
    ['Group Invite Sent', 'Shortlist Msg Sent', 'VCF Downloaded'],
  );
});

test('outreach filters separate new applicants from already-messaged or VCF-downloaded ones without changing status', () => {
  const candidates = [
    {
      id: 'app-1',
      status: 'interview_scheduled',
      submittedAt: '2026-12-01T10:00:00.000Z',
      profileSnapshot: {
        fullName: 'Existing Interviewed Student',
        outreach: mergeWhatsappOutreach({}, 'group_invite', '2026-12-01T12:00:00.000Z'),
      },
    },
    {
      id: 'app-2',
      status: 'screened',
      submittedAt: '2026-12-02T10:00:00.000Z',
      profileSnapshot: {
        fullName: 'Shortlisted With VCF & Custom',
        outreach: mergeVcfOutreach(
          mergeWhatsappOutreach({}, 'custom', '2026-12-02T12:00:00.000Z'),
          '2026-12-02T13:00:00.000Z',
        ),
      },
    },
    {
      id: 'app-3',
      status: 'applied',
      submittedAt: '2026-12-03T10:00:00.000Z',
      profileSnapshot: {
        fullName: 'Brand New Applicant',
      },
    },
    {
      id: 'app-4',
      status: 'screened',
      submittedAt: '2026-12-03T11:00:00.000Z',
      profileSnapshot: {
        fullName: 'Newly Shortlisted Needs Outreach',
      },
    },
  ];

  // Filter: brand new / needs outreach (no WhatsApp & no VCF)
  const needsOutreach = filterApplications(candidates, { outreach: 'not_contacted_outreach' });
  assert.deepEqual(
    needsOutreach.map((c) => c.id),
    ['app-4', 'app-3'],
  );

  // Combine Status + Outreach: shortlisted (screened) who have NOT been sent any WhatsApp yet
  const shortlistedPendingWhatsapp = filterApplications(candidates, {
    status: 'screened',
    outreach: 'whatsapp_not_sent',
  });
  assert.deepEqual(
    shortlistedPendingWhatsapp.map((c) => c.id),
    ['app-4'],
  );

  // Filter: Group Invite Sent keeps interview_scheduled status intact
  const groupInviteSent = filterApplications(candidates, { outreach: 'whatsapp_group_invite' });
  assert.deepEqual(
    groupInviteSent.map((c) => c.id),
    ['app-1'],
  );
  assert.equal(groupInviteSent[0].status, 'interview_scheduled');

  // Filter: Group Invite Not Sent Yet (useful to invite only new/other applicants without duplicates)
  const missingGroupInvite = filterApplications(candidates, {
    outreach: 'whatsapp_group_invite_missing',
  });
  assert.deepEqual(
    missingGroupInvite.map((c) => c.id),
    ['app-4', 'app-3', 'app-2'],
  );

  // Filter: VCF Downloaded & Not Downloaded
  assert.deepEqual(
    filterApplications(candidates, { outreach: 'vcf_downloaded' }).map((c) => c.id),
    ['app-2'],
  );
  assert.deepEqual(
    filterApplications(candidates, { outreach: 'vcf_not_downloaded' }).map((c) => c.id),
    ['app-4', 'app-3', 'app-1'],
  );

  // Filter: Custom Msg Sent
  assert.equal(matchesOutreachFilter(candidates[1], 'whatsapp_custom'), true);
  assert.equal(matchesOutreachFilter(candidates[0], 'whatsapp_custom'), false);

  // Summary counts
  const counts = summarizeOutreachCounts(candidates);
  assert.equal(counts.total, 4);
  assert.equal(counts.needsOutreach, 2);
  assert.equal(counts.whatsappSentAny, 2);
  assert.equal(counts.groupInviteSent, 1);
  assert.equal(counts.customSent, 1);
  assert.equal(counts.vcfDownloaded, 1);
});
