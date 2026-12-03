import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  buildBulkWhatsAppItemUrl,
  buildDefaultContactPrefix,
  buildVCardContacts,
  buildVCardFilename,
  escapeVCardValue,
  extractOutreachCandidate,
  renderBulkWhatsAppMessage,
} from '../src/lib/bulkWhatsAppOutreach.js';

const sampleJob = {
  id: 'job-101',
  title: 'Java Developer (Fresher)',
  company: 'Vizag Tech Labs',
  group_link: 'https://chat.whatsapp.com/AbCdEf123456',
};

const sampleApplications = [
  {
    id: 'app-1',
    studentUserId: 'stu-1',
    status: 'applied',
    profileSnapshot: {
      fullName: 'Rahul, Sharma',
      phone: '9876543210',
      contactEmail: 'rahul@example.com',
      degree: 'B.Tech',
      branch: 'CSE',
      college: 'AUCE',
    },
  },
  {
    id: 'app-2',
    studentUserId: 'stu-2',
    status: 'screened',
    isSuitableProfile: true,
    profileSnapshot: {
      fullName: 'Priya Devi',
      phone: '+91 91234-56789',
      contactEmail: 'priya@example.com',
      degree: 'MCA',
    },
    interviewScheduledAt: '2026-12-10T10:30:00.000Z',
    interviewMode: 'virtual',
    interviewLocation: 'https://meet.google.com/abc-defg-hij',
    interviewInstructions: 'Join 10 mins early',
  },
  {
    id: 'app-3',
    studentUserId: 'stu-3',
    status: 'applied',
    profileSnapshot: {
      fullName: 'Duplicate Phone Student',
      phone: '9876543210',
    },
  },
  {
    id: 'app-4',
    studentUserId: 'stu-4',
    status: 'applied',
    profileSnapshot: {
      fullName: 'Missing Phone Student',
      phone: '',
    },
  },
  {
    id: 'app-5',
    studentUserId: 'stu-5',
    status: 'applied',
    profileSnapshot: {
      fullName: 'Invalid Phone Student',
      phone: '12345',
    },
  },
];

test('extractOutreachCandidate normalizes phone digits, group link, and flags missing phones', () => {
  const c1 = extractOutreachCandidate(sampleApplications[0], sampleJob);
  assert.equal(c1.name, 'Rahul, Sharma');
  assert.equal(c1.firstName, 'Rahul,');
  assert.equal(c1.digits, '919876543210');
  assert.equal(c1.e164Phone, '+919876543210');
  assert.equal(c1.hasValidPhone, true);
  assert.equal(c1.groupLink, 'https://chat.whatsapp.com/AbCdEf123456');

  const c4 = extractOutreachCandidate(sampleApplications[3], sampleJob);
  assert.equal(c4.hasValidPhone, false);
  assert.equal(c4.e164Phone, '');

  const c5 = extractOutreachCandidate(sampleApplications[4], sampleJob);
  assert.equal(c5.hasValidPhone, false);
});

test('buildDefaultContactPrefix and buildVCardFilename produce clean labels', () => {
  assert.equal(buildDefaultContactPrefix(sampleJob), 'VJ - Java Developer Fre - ');
  assert.equal(buildDefaultContactPrefix(null), 'VJ - ');
  assert.equal(buildVCardFilename(sampleJob), 'java-developer-fresher-whatsapp-contacts.vcf');
  assert.equal(buildVCardFilename(null), 'selected-applicants-whatsapp-contacts.vcf');
});

test('escapeVCardValue escapes commas, semicolons, backslashes, and newlines', () => {
  assert.equal(
    escapeVCardValue('A\\B, C; D\nE'),
    'A\\\\B\\, C\\; D\\nE',
  );
});

test('buildVCardContacts builds valid vCard 3.0 entries, deduplicates phones, and counts skipped rows', () => {
  const result = buildVCardContacts(sampleApplications, {
    job: sampleJob,
    prefix: 'VJ - Java - ',
  });

  assert.equal(result.exportedCount, 2);
  assert.equal(result.duplicatePhoneCount, 1);
  assert.equal(result.skippedNoPhoneCount, 2);
  assert.match(result.vcardText, /BEGIN:VCARD\r\nVERSION:3\.0\r\n/);
  assert.match(result.vcardText, /FN:VJ - Java - Rahul\\, Sharma\r\n/);
  assert.match(result.vcardText, /TEL;TYPE=CELL:\+919876543210\r\n/);
  assert.match(result.vcardText, /TEL;TYPE=CELL:\+919123456789\r\n/);
  assert.match(result.vcardText, /EMAIL;TYPE=INTERNET:rahul@example\.com\r\n/);
  assert.match(result.vcardText, /ORG:Vizag Tech Labs\r\n/);
  assert.equal((result.vcardText.match(/BEGIN:VCARD/g) || []).length, 2);
});

test('renderBulkWhatsAppMessage supports group_invite, shortlisted, interview_pass, and custom placeholders', () => {
  const c1 = extractOutreachCandidate(sampleApplications[0], sampleJob);
  const c2 = extractOutreachCandidate(sampleApplications[1], sampleJob);

  const inviteMsg = renderBulkWhatsAppMessage('group_invite', {
    candidate: c1,
    job: sampleJob,
  });
  assert.match(inviteMsg, /Hello Rahul, Sharma,/);
  assert.match(inviteMsg, /https:\/\/chat\.whatsapp\.com\/AbCdEf123456/);
  assert.match(inviteMsg, /— Jobs In Vizag Team/);

  const shortlistedMsg = renderBulkWhatsAppMessage('shortlisted', {
    candidate: c2,
    job: sampleJob,
    groupLink: '',
  });
  assert.match(shortlistedMsg, /shortlisted for \*Java Developer \(Fresher\)\*/);
  assert.match(shortlistedMsg, /https:\/\/chat\.whatsapp\.com\/AbCdEf123456/);
  assert.match(shortlistedMsg, /— Jobs In Vizag Team/);

  const batchInterviewMsg = renderBulkWhatsAppMessage('interview_pass', {
    candidate: c1,
    job: sampleJob,
    batchInterview: {
      date: 'Mon, 7 Dec 2026',
      time: '11:00 AM',
      mode: 'in_person',
      location: 'MVP Colony Office, Vizag',
      instructions: 'Carry 2 resumes',
    },
  });
  assert.match(batchInterviewMsg, /INTERVIEW PASS/);
  assert.match(batchInterviewMsg, /Mon, 7 Dec 2026/);
  assert.match(batchInterviewMsg, /11:00 AM/);
  assert.match(batchInterviewMsg, /MVP Colony Office, Vizag/);

  const individualInterviewMsg = renderBulkWhatsAppMessage('interview_pass', {
    candidate: c2,
    job: sampleJob,
    batchInterview: {
      date: 'Ignored fallback',
      location: 'Ignored venue',
    },
  });
  assert.match(individualInterviewMsg, /https:\/\/meet\.google\.com\/abc-defg-hij/);
  assert.match(individualInterviewMsg, /Join 10 mins early/);

  const customMsg = renderBulkWhatsAppMessage('custom', {
    candidate: c1,
    job: sampleJob,
    customText: 'Hi {name}, join {company} ({jobTitle}) at {groupLink}',
  });
  assert.equal(
    customMsg,
    'Hi Rahul, Sharma, join Vizag Tech Labs (Java Developer (Fresher)) at https://chat.whatsapp.com/AbCdEf123456',
  );
});

test('buildBulkWhatsAppItemUrl produces wa.me URL for reachable candidates and null otherwise', () => {
  const c1 = extractOutreachCandidate(sampleApplications[0], sampleJob);
  const c4 = extractOutreachCandidate(sampleApplications[3], sampleJob);

  const url = buildBulkWhatsAppItemUrl('group_invite', {
    candidate: c1,
    job: sampleJob,
  });
  assert.ok(url?.startsWith('https://wa.me/919876543210?text='));

  const missingUrl = buildBulkWhatsAppItemUrl('group_invite', {
    candidate: c4,
    job: sampleJob,
  });
  assert.equal(missingUrl, null);
});
