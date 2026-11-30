import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

process.env.VITE_SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://dummy.supabase.co';
process.env.VITE_SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || 'dummy-key';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { supabase } = await import('../src/lib/supabaseClient.js');
const {
  normalizeApplicantsForAssignment,
  mergeStudentProfilesIntoCandidates,
  mergeCandidatePools,
  buildCopyApplicantsNotice,
} = await import('../src/lib/copyJobApplicants.js');
const {
  assignCandidatesToJob,
  fetchJobApplicantsForCopy,
} = await import('../src/services/jobSuitableProfiles.js');

test('normalizeApplicantsForAssignment normalizes registered applicants, deduplicates, and counts skipped rows', () => {
  const input = [
    {
      id: 'app-1',
      studentUserId: 'stu-1',
      status: 'applied',
      resumePath: 'stu-1/resume.pdf',
      profileSnapshot: {
        fullName: 'Ananya Rao',
        phone: '9876543210',
        contactEmail: 'ananya@example.com',
        degree: 'B.Tech',
        branch: 'CSE',
        graduationYear: 2025,
        skills: ['React', 'SQL'],
      },
    },
    {
      // Duplicate external click for stu-1 should be deduplicated in favor of direct app
      id: 'click-1',
      studentUserId: 'stu-1',
      status: 'external_click',
      source: 'external_click',
      profileSnapshot: { fullName: 'Ananya Rao' },
    },
    {
      // Registered student external apply click (distinct user)
      id: 'click-2',
      studentUserId: 'stu-2',
      status: 'external_click',
      source: 'external_click',
      profileSnapshot: {
        fullName: 'Kiran Kumar',
        phone: '9988776655',
        degree: 'B.Sc',
      },
    },
    {
      // Withdrawn applicant should be skipped by default
      id: 'app-3',
      studentUserId: 'stu-3',
      status: 'withdrawn',
      profileSnapshot: { fullName: 'Withdrawn Student' },
    },
    {
      // Guest quick-apply lead without studentUserId
      id: 'app-4',
      studentUserId: null,
      quickCandidateId: 'qc-4',
      status: 'applied',
      profileSnapshot: { fullName: 'Guest Rider', phone: '+919848011223' },
    },
    {
      // Anonymous external apply click
      id: 'click-5',
      studentUserId: null,
      isExternal: true,
      status: 'external_click',
      fullName: 'External Visitor',
    },
  ];

  const { candidates, stats } = normalizeApplicantsForAssignment(input);

  assert.equal(candidates.length, 2);
  assert.equal(candidates[0].userId, 'stu-1');
  assert.equal(candidates[0].sourceType, 'application');
  assert.equal(candidates[0].resumePath, 'stu-1/resume.pdf');
  assert.deepEqual(candidates[0].skills, ['React', 'SQL']);

  assert.equal(candidates[1].userId, 'stu-2');
  assert.equal(candidates[1].sourceType, 'external_click');

  assert.equal(stats.totalInput, 6);
  assert.equal(stats.assignableCount, 2);
  assert.equal(stats.duplicateCount, 1);
  assert.equal(stats.withdrawnCount, 1);
  assert.equal(stats.guestQuickCount, 1);
  assert.equal(stats.anonymousClickCount, 1);
  assert.equal(stats.totalSkipped, 3);
});

test('normalizeApplicantsForAssignment supports JobApplicantsModal rawApplication items and includeWithdrawn option', () => {
  const modalItems = [
    {
      id: 'modal-1',
      isExternal: false,
      fullName: 'Priya Sharma',
      phone: '9123456789',
      email: 'priya@example.com',
      status: 'screened',
      resumePath: 'stu-9/cv.pdf',
      rawApplication: {
        id: 'app-9',
        studentUserId: 'stu-9',
        status: 'screened',
        resumePath: 'stu-9/cv.pdf',
        profileSnapshot: {
          fullName: 'Priya Sharma',
          degree: 'MCA',
        },
      },
    },
    {
      id: 'modal-2',
      studentUserId: 'stu-10',
      status: 'withdrawn',
      fullName: 'Ramesh',
    },
  ];

  const defaultResult = normalizeApplicantsForAssignment(modalItems);
  assert.equal(defaultResult.candidates.length, 1);
  assert.equal(defaultResult.candidates[0].userId, 'stu-9');

  const withWithdrawn = normalizeApplicantsForAssignment(modalItems, {
    includeWithdrawn: true,
  });
  assert.equal(withWithdrawn.candidates.length, 2);
});

test('mergeStudentProfilesIntoCandidates enriches missing profile fields and mergeCandidatePools deduplicates', () => {
  const baseCandidates = [
    {
      userId: 'stu-1',
      studentUserId: 'stu-1',
      fullName: 'Ananya Rao',
      phone: '9876543210',
      skills: [],
      primaryTargetRole: '',
      resumePath: '',
    },
  ];

  const profileMap = new Map([
    [
      'stu-1',
      {
        user_id: 'stu-1',
        full_name: 'Ananya Rao DB',
        primary_target_role: 'Frontend Developer',
        skills: ['React', 'TypeScript'],
        preferred_locations: ['Visakhapatnam'],
        certifications: ['AWS Cloud Practitioner'],
        availability: 'immediate',
        resume_path: 'stu-1/latest.pdf',
        is_fresher: true,
      },
    ],
  ]);

  const enriched = mergeStudentProfilesIntoCandidates(baseCandidates, profileMap);
  assert.equal(enriched[0].fullName, 'Ananya Rao');
  assert.equal(enriched[0].primaryTargetRole, 'Frontend Developer');
  assert.deepEqual(enriched[0].skills, ['React', 'TypeScript']);
  assert.deepEqual(enriched[0].preferredLocations, ['Visakhapatnam']);
  assert.equal(enriched[0].resumePath, 'stu-1/latest.pdf');

  const merged = mergeCandidatePools(enriched, [
    { userId: 'stu-1', fullName: 'Duplicate' },
    { userId: 'stu-2', fullName: 'Second Candidate' },
  ]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].fullName, 'Ananya Rao');
  assert.equal(merged[1].userId, 'stu-2');
});

test('fetchJobApplicantsForCopy loads direct applicants, suitable profiles, and enriches from student_profiles', async () => {
  const originalRpc = supabase.rpc;
  const originalFrom = supabase.from;

  supabase.rpc = async (fnName, params) => {
    assert.equal(fnName, 'get_job_applicant_records');
    assert.equal(params.p_job_id, 'source-job-1');
    return {
      data: [
        {
          id: 'app-1',
          source: 'internal',
          job_id: 'source-job-1',
          user_id: 'stu-101',
          status: 'applied',
          full_name: 'Sai Kiran',
          phone: '9848000001',
          email: 'sai@example.com',
          college: 'AU',
          degree: 'B.Tech',
          branch: 'ECE',
          graduation_year: 2025,
          skills: ['Embedded C'],
          is_fresher: true,
          resume_path: 'stu-101/cv.pdf',
          created_at: '2026-11-20T10:00:00Z',
        },
        {
          id: 'click-anon',
          source: 'external_click',
          job_id: 'source-job-1',
          user_id: null,
          status: 'external_click',
          full_name: 'External Visitor',
          created_at: '2026-11-21T10:00:00Z',
        },
      ],
      error: null,
    };
  };

  supabase.from = (table) => {
    if (table === 'job_applications') {
      return {
        select: () => ({
          eq: async () => ({ data: [], error: null }),
        }),
      };
    }
    if (table === 'job_suitable_profiles') {
      return {
        select: () => ({
          eq: () => ({
            order: async () => ({
              data: [
                {
                  id: 'sp-1',
                  job_id: 'source-job-1',
                  student_user_id: 'stu-202',
                  status: 'suitable',
                  profile_snapshot: {
                    fullName: 'Divya Sri',
                    degree: 'MBA',
                  },
                  created_at: '2026-11-22T10:00:00Z',
                },
              ],
              error: null,
            }),
          }),
        }),
      };
    }
    if (table === 'student_profiles') {
      return {
        select: () => ({
          in: async (_col, ids) => ({
            data: ids.map((id) => ({
              user_id: id,
              primary_target_role: id === 'stu-101' ? 'Embedded Engineer' : 'HR Executive',
              preferred_locations: ['Visakhapatnam'],
              resume_path: `${id}/profile.pdf`,
            })),
            error: null,
          }),
        }),
      };
    }
    throw new Error(`Unexpected table: ${table}`);
  };

  try {
    const result = await fetchJobApplicantsForCopy('source-job-1');
    assert.equal(result.direct.candidates.length, 1);
    assert.equal(result.direct.candidates[0].userId, 'stu-101');
    assert.equal(result.direct.candidates[0].primaryTargetRole, 'Embedded Engineer');
    assert.equal(result.direct.stats.anonymousClickCount, 1);

    assert.equal(result.suitable.candidates.length, 1);
    assert.equal(result.suitable.candidates[0].userId, 'stu-202');
    assert.equal(result.suitable.candidates[0].primaryTargetRole, 'HR Executive');

    assert.equal(result.combinedCandidates.length, 2);
  } finally {
    supabase.rpc = originalRpc;
    supabase.from = originalFrom;
  }
});

test('copied applicants can be assigned to target job via assignCandidatesToJob', async () => {
  const originalFrom = supabase.from;
  const originalAuth = supabase.auth;
  const insertedPayloads = [];

  supabase.auth = {
    getUser: async () => ({ data: { user: { id: 'admin-1' } } }),
  };

  supabase.from = (table) => {
    assert.equal(table, 'job_suitable_profiles');
    return {
      upsert: (chunk, opts) => {
        insertedPayloads.push({ chunk, opts });
        return {
          select: async () => ({
            data: chunk.map((row, idx) => ({ id: `sp-${idx}`, ...row })),
            error: null,
          }),
        };
      },
    };
  };

  try {
    const { candidates } = normalizeApplicantsForAssignment([
      {
        id: 'app-a',
        studentUserId: 'stu-a',
        status: 'screened',
        resumePath: 'stu-a/cv.pdf',
        profileSnapshot: {
          fullName: 'Meghana',
          phone: '9848011111',
          degree: 'B.Com',
          skills: ['Tally', 'Excel'],
        },
      },
    ]);

    const res = await assignCandidatesToJob({
      jobId: 'target-job-2',
      candidateUserIds: candidates.map((c) => c.userId),
      adminNotes: 'Copied from Accounts Executive vacancy',
      candidateProfiles: candidates,
    });

    assert.equal(res.count, 1);
    assert.equal(insertedPayloads.length, 1);
    assert.equal(insertedPayloads[0].opts.onConflict, 'job_id,student_user_id');
    assert.equal(insertedPayloads[0].chunk[0].job_id, 'target-job-2');
    assert.equal(insertedPayloads[0].chunk[0].student_user_id, 'stu-a');
    assert.equal(insertedPayloads[0].chunk[0].resume_path, 'stu-a/cv.pdf');
    assert.equal(insertedPayloads[0].chunk[0].profile_snapshot.fullName, 'Meghana');
  } finally {
    supabase.from = originalFrom;
    supabase.auth = originalAuth;
  }
});

test('buildCopyApplicantsNotice formats user-facing confirmation cleanly', () => {
  const msg = buildCopyApplicantsNotice({
    count: 14,
    sourceJobTitle: 'Telecaller',
    targetJobTitle: 'Voice Support Executive',
    targetCompany: 'Jain Infotech',
  });
  assert.match(msg, /Copied 14 applicants from "Telecaller" to Jain Infotech \(Voice Support Executive\) as Suitable Profiles!/);
});

test('UI wiring exposes Copy Applicants flow in AssignCandidatesDialog, AdminJobApplicationsPage, AdminJobsPage, and JobApplicantsModal', () => {
  const dialogSrc = readFileSync(path.join(repoRoot, 'src/components/admin/AssignCandidatesDialog.jsx'), 'utf8');
  assert.match(dialogSrc, /excludeJobId/);
  assert.match(dialogSrc, /Copy Job Applicants to Another Job/);
  assert.match(dialogSrc, /aria-labelledby=\{titleId\}/);
  assert.match(dialogSrc, /closedby=/);

  const adminAppsSrc = readFileSync(path.join(repoRoot, 'src/pages/AdminJobApplicationsPage.jsx'), 'utf8');
  assert.match(adminAppsSrc, /Copy Applicants to Job/);
  assert.match(adminAppsSrc, /Suitable Profiles/);
  assert.match(adminAppsSrc, /<AssignCandidatesDialog/);

  const adminJobsSrc = readFileSync(path.join(repoRoot, 'src/pages/AdminJobsPage.jsx'), 'utf8');
  assert.match(adminJobsSrc, /fetchJobApplicantsForCopy/);
  assert.match(adminJobsSrc, /Copy Applicants/);
  assert.match(adminJobsSrc, /<AssignCandidatesDialog/);

  const modalSrc = readFileSync(path.join(repoRoot, 'src/components/admin/JobApplicantsModal.jsx'), 'utf8');
  assert.match(modalSrc, /Copy to Job|Copy to Another Job/);
  assert.match(modalSrc, /<AssignCandidatesDialog/);
});
