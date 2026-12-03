import { enrichQuickCandidate } from '../lib/quickApply.js';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js';
import { getJobDetailPath } from '../lib/jobRoutes.js';
import { normalizeApplicationStatus } from '../lib/applicationStatus.js';
import { getApplicationOutreach } from '../lib/outreachTracking.js';

export const APPLICATION_COLUMNS = `
  id,
  job_id,
  student_user_id,
  status,
  cover_note,
  resume_path,
  resume_share_token,
  profile_snapshot,
  is_starred,
  starred_at,
  admin_notes,
  recruiter_notes,
  interview_scheduled_at,
  interview_mode,
  interview_location,
  interview_instructions,
  submitted_at,
  updated_at
`;

export const mapApplication = (row) => {
  if (!row) {
    return null;
  }

  const job = row.job
    ? {
        id: row.job.id,
        slug: row.job.slug,
        title: row.job.title,
        company: row.job.company,
        status: row.job.status,
      }
    : null;

  const isStarred = Boolean(
    row.is_starred ||
      row.profile_snapshot?.is_starred ||
      row.profile_snapshot?.isStarred
  );
  const adminNotes =
    row.admin_notes ||
    row.profile_snapshot?.admin_notes ||
    row.profile_snapshot?.adminNotes ||
    '';

  const application = {
    id: row.id,
    jobId: row.job_id,
    studentUserId: row.student_user_id,
    status: normalizeApplicationStatus(row.status),
    coverNote: row.cover_note || '',
    resumePath: row.resume_path || '',
    resumeShareToken: row.resume_share_token || '',
    profileSnapshot: row.profile_snapshot || {},
    outreach: getApplicationOutreach({ profileSnapshot: row.profile_snapshot }),
    recruiterNotes: row.recruiter_notes || '',
    adminNotes,
    isStarred,
    starredAt: row.starred_at || null,
    interviewScheduledAt: row.interview_scheduled_at || null,
    interviewMode: row.interview_mode || 'in_person',
    interviewLocation: row.interview_location || '',
    interviewInstructions: row.interview_instructions || '',
    submittedAt: row.submitted_at,
    updatedAt: row.updated_at,
    job,
    jobPath: job ? getJobDetailPath(job) : null,
  };
  return enrichQuickCandidate(application, row.profile_snapshot);
};

export const fetchJobApplications = async (jobId) => {
  if (!isSupabaseConfigured || !supabase || !jobId) {
    return [];
  }

  let data;
  const res = await supabase
    .from('job_applications')
    .select(APPLICATION_COLUMNS)
    .eq('job_id', jobId)
    .order('submitted_at', { ascending: false });

  if (res.error) {
    const fallbackRes = await supabase
      .from('job_applications')
      .select(APPLICATION_COLUMNS)
      .eq('job_id', jobId)
      .order('submitted_at', { ascending: false });

    if (fallbackRes.error) {
      throw new Error(fallbackRes.error.message);
    }
    data = fallbackRes.data;
  } else {
    data = res.data;
  }

  const mapped = (data || []).map(mapApplication);

  // If any application has an incomplete snapshot, enrich from student_profiles
  const missingStudentUserIds = mapped
    .filter((app) => !app.profileSnapshot?.fullName && app.studentUserId)
    .map((app) => app.studentUserId);

  if (missingStudentUserIds.length > 0) {
    try {
      const { data: students } = await supabase
        .from('student_profiles')
        .select('user_id, full_name, phone, contact_email, college, degree, branch, graduation_year, is_fresher, skills')
        .in('user_id', missingStudentUserIds);

      if (students && students.length > 0) {
        const studentMap = new Map(students.map((s) => [s.user_id, s]));
        for (const app of mapped) {
          if (!app.profileSnapshot?.fullName && studentMap.has(app.studentUserId)) {
            const student = studentMap.get(app.studentUserId);
            app.profileSnapshot = {
              ...(app.profileSnapshot || {}),
              fullName: student.full_name || '',
              phone: student.phone || '',
              contactEmail: student.contact_email || '',
              college: student.college || '',
              degree: student.degree || '',
              branch: student.branch || '',
              graduationYear: student.graduation_year ?? null,
              isFresher: student.is_fresher !== false,
              skills: Array.isArray(student.skills) ? student.skills : (app.profileSnapshot?.skills || []),
            };
          }
        }
      }
    } catch {
      // ignore fallback
    }
  }

  return mapped;
};

export const fetchJobCandidates = async (jobId) => {
  if (!isSupabaseConfigured || !supabase || !jobId) {
    return [];
  }

  try {
    const { data, error } = await supabase.rpc('get_job_applicant_records', {
      p_job_id: jobId,
    });

    if (!error && Array.isArray(data)) {
      let appExtrasMap = new Map();
      try {
        const { data: appExtras } = await supabase
          .from('job_applications')
          .select('id,profile_snapshot,is_starred,admin_notes')
          .eq('job_id', jobId);
        if (appExtras) {
          appExtrasMap = new Map(appExtras.map((row) => [row.id, row]));
        }
      } catch {
        // ignore fallback
      }

      return data
        .map((row) => {
          const extra = appExtrasMap.get(row.id) || {};
          const isStarred = Boolean(
            extra.is_starred ||
              extra.profile_snapshot?.is_starred ||
              extra.profile_snapshot?.isStarred
          );
          const adminNotes =
            extra.admin_notes ||
            extra.profile_snapshot?.admin_notes ||
            extra.profile_snapshot?.adminNotes ||
            '';

          return {
            id: row.id,
            jobId: row.job_id,
            studentUserId: row.user_id,
            status: normalizeApplicationStatus(row.status),
            source: row.source,
            coverNote: row.cover_note || '',
            resumePath: row.resume_path || '',
            resumeShareToken: row.resume_share_token || '',
            isStarred,
            adminNotes,
            outreach: getApplicationOutreach({ profileSnapshot: extra.profile_snapshot }),
            profileSnapshot: {
              fullName: row.full_name || '',
              phone: row.phone || '',
              contactEmail: row.email || '',
              college: row.college || '',
              degree: row.degree || '',
              branch: row.branch || '',
              graduationYear: row.graduation_year ?? null,
              skills: Array.isArray(row.skills) ? row.skills : [],
              isFresher: row.is_fresher !== false,
              ...(extra.profile_snapshot?.outreach
                ? { outreach: extra.profile_snapshot.outreach }
                : {}),
            },
            recruiterNotes: row.recruiter_notes || '',
            interviewScheduledAt: row.interview_scheduled_at || null,
            interviewMode: row.interview_mode || 'in_person',
            interviewLocation: row.interview_location || '',
            interviewInstructions: row.interview_instructions || '',
            submittedAt: row.created_at,
          };
        })
        .map((candidate) => {
          const extra = appExtrasMap.get(candidate.id);
          return enrichQuickCandidate(candidate, extra?.profile_snapshot);
        });
    }
  } catch (rpcError) {
    console.warn('get_job_applicant_records RPC failed, falling back to fetchJobApplications:', rpcError);
  }

  return fetchJobApplications(jobId);
};
