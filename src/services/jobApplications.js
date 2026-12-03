import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js';
import {
  APPLICATION_STATUSES,
  normalizeApplicationStatus,
} from '../lib/applicationStatus.js';
import { createResumeSignedUrl, saveResumePathOnProfile, uploadStudentResume } from './studentResume.js';
import { fetchStudentProfile } from './studentJobs.js';
import { mapHiringProgressRow } from '../lib/hiringProgress.js';
import { notifyApplicationStatusChange } from '../lib/applicationPushNotify.js';
import {
  getApplicationOutreach,
  mergeVcfOutreach,
  mergeWhatsappOutreach,
} from '../lib/outreachTracking.js';
import {
  APPLICATION_COLUMNS,
  fetchJobApplications,
  fetchJobCandidates,
  mapApplication,
} from './jobCandidatesQuery.js';

export { fetchJobApplications, fetchJobCandidates };

const APPLICATION_STATUSES_SET = new Set(APPLICATION_STATUSES);

const buildProfileSnapshot = (profile) => ({
  fullName: profile.full_name || '',
  college: profile.college || '',
  degree: profile.degree || '',
  branch: profile.branch || '',
  graduationYear: profile.graduation_year || null,
  phone: profile.phone || '',
  contactEmail: profile.contact_email || '',
  skills: Array.isArray(profile.skills) ? profile.skills : [],
  certifications: Array.isArray(profile.certifications) ? profile.certifications : [],
  isFresher: Boolean(profile.is_fresher),
  targetJobCategories: Array.isArray(profile.target_job_categories)
    ? profile.target_job_categories
    : [],
  primaryTargetRole: profile.primary_target_role || '',
  roleExperienceLevel: profile.role_experience_level || '',
  preferredLocations: Array.isArray(profile.preferred_locations)
    ? profile.preferred_locations
    : [],
  availability: profile.availability || '',
  expectedSalaryMin: profile.expected_salary_min || null,
  expectedSalaryMax: profile.expected_salary_max || null,
});

export const fetchMyApplicationForJob = async (jobId) => {
  if (!isSupabaseConfigured || !supabase || !jobId) {
    return null;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data, error } = await supabase
    .from('job_applications')
    .select(APPLICATION_COLUMNS)
    .eq('job_id', jobId)
    .eq('student_user_id', user.id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return mapApplication(data);
};

const COUNT_CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutes

let countCache = {
  userId: null,
  count: 0,
  expiresAt: 0,
};

let inFlightCountPromise = null;
const countListeners = new Set();

export const subscribeAppliedJobsCount = (listener) => {
  countListeners.add(listener);
  return () => {
    countListeners.delete(listener);
  };
};

export const getCachedAppliedJobsCount = (userId) => {
  if (userId && countCache.userId === userId && Date.now() < countCache.expiresAt) {
    return countCache.count;
  }
  return null;
};

export const setCachedAppliedJobsCount = (userId, count) => {
  countCache = {
    userId,
    count: Number(count) || 0,
    expiresAt: Date.now() + COUNT_CACHE_TTL_MS,
  };
  countListeners.forEach((fn) => {
    try {
      fn(countCache.count);
    } catch {
      // ignore
    }
  });
};

export const invalidateAppliedJobsCount = (userId = null) => {
  if (!userId || countCache.userId === userId) {
    countCache = {
      userId: null,
      count: 0,
      expiresAt: 0,
    };
  }
  inFlightCountPromise = null;
};

export const fetchMyApplicationsCount = async (userId = null, options = {}) => {
  const { forceRefresh = false } = options;

  if (!isSupabaseConfigured || !supabase) {
    return 0;
  }

  let resolvedUserId = userId;
  if (!resolvedUserId) {
    const { data: sessionData } = await supabase.auth.getSession();
    resolvedUserId = sessionData?.session?.user?.id || null;
  }

  if (!resolvedUserId) {
    return 0;
  }

  if (!forceRefresh) {
    const cached = getCachedAppliedJobsCount(resolvedUserId);
    if (cached !== null) {
      return cached;
    }
    if (inFlightCountPromise) {
      return inFlightCountPromise;
    }
  }

  inFlightCountPromise = (async () => {
    try {
      const { count, error } = await supabase
        .from('job_applications')
        .select('id', { count: 'exact', head: true })
        .eq('student_user_id', resolvedUserId);

      if (error) {
        console.warn('[jobApplications] Failed to fetch count:', error.message);
        return 0;
      }

      const total = count ?? 0;
      setCachedAppliedJobsCount(resolvedUserId, total);
      return total;
    } finally {
      inFlightCountPromise = null;
    }
  })();

  return inFlightCountPromise;
};

export const fetchMyApplications = async () => {
  if (!isSupabaseConfigured || !supabase) {
    return [];
  }

  let user;
  const { data: sessionData } = await supabase.auth.getSession();
  if (sessionData?.session?.user) {
    user = sessionData.session.user;
  } else {
    const { data } = await supabase.auth.getUser();
    user = data?.user || null;
  }

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from('job_applications')
    .select(`
      ${APPLICATION_COLUMNS},
      job:jobs (
        id,
        slug,
        title,
        company,
        status
      )
    `)
    .eq('student_user_id', user.id)
    .order('submitted_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  const mapped = (data || []).map(mapApplication);
  setCachedAppliedJobsCount(user.id, mapped.length);
  return mapped;
};

export const fetchJobApplicationCounts = async (jobIds = []) => {
  const stats = await fetchJobApplicationStats(jobIds);
  return stats.byJobId;
};

/** Aggregate application counts across jobs (per job + per status). */
export const fetchJobApplicationStats = async (jobIds = []) => {
  const empty = { total: 0, byJobId: {}, byStatus: {} };

  if (!isSupabaseConfigured || !supabase || jobIds.length === 0) {
    return empty;
  }

  const { data, error } = await supabase
    .from('job_applications')
    .select('job_id, status')
    .in('job_id', jobIds)
    .neq('status', 'withdrawn');

  if (error) {
    throw new Error(error.message);
  }

  return (data || []).reduce(
    (stats, row) => {
      const status = normalizeApplicationStatus(row.status);
      stats.total += 1;
      stats.byJobId[row.job_id] = (stats.byJobId[row.job_id] || 0) + 1;
      stats.byStatus[status] = (stats.byStatus[status] || 0) + 1;
      return stats;
    },
    { total: 0, byJobId: {}, byStatus: {} },
  );
};

export const submitJobApplication = async ({ jobId, coverNote, resumeFile, existingResumePath }) => {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.');
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error('You must be signed in as a student.');
  }

  const profile = await fetchStudentProfile();
  if (!profile) {
    throw new Error('Complete your student profile before applying.');
  }

  let resumePath = '';
  if (resumeFile) {
    resumePath = await uploadStudentResume(resumeFile, user.id);
    await saveResumePathOnProfile(resumePath);
  } else if (existingResumePath) {
    resumePath = existingResumePath;
  }

  const trimmedCover = String(coverNote || '').trim();

  const { data, error } = await supabase
    .from('job_applications')
    .insert({
      job_id: jobId,
      student_user_id: user.id,
      cover_note: trimmedCover || null,
      resume_path: resumePath || null,
      profile_snapshot: buildProfileSnapshot(profile),
      status: 'applied',
    })
    .select(APPLICATION_COLUMNS)
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('You have already applied for this job.');
    }
    throw new Error(error.message);
  }

  invalidateAppliedJobsCount(user.id);
  return mapApplication(data);
};

export const updateCandidatePipelineStage = async ({
  applicationId,
  jobId,
  studentUserId,
  status,
  viewType = null,
  forceNotify = false,
  recruiterNotes = null,
  interviewScheduledAt = null,
  interviewMode = null,
  interviewLocation = null,
  interviewInstructions = null,
  clearInterview = false,
}) => {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.');
  }

  const normalizedStatus = status ? normalizeApplicationStatus(status) : null;
  if (normalizedStatus && !APPLICATION_STATUSES_SET.has(normalizedStatus)) {
    throw new Error('Invalid application status.');
  }

  if (jobId) {
    try {
      const { data, error } = await supabase.rpc('update_job_applicant_stage', {
        p_job_id: jobId,
        p_candidate_id: applicationId || null,
        p_student_user_id: studentUserId || null,
        p_status: normalizedStatus || null,
        p_recruiter_notes: recruiterNotes,
        p_interview_scheduled_at: interviewScheduledAt ? new Date(interviewScheduledAt).toISOString() : null,
        p_interview_mode: interviewMode || null,
        p_interview_location: interviewLocation || null,
        p_interview_instructions: interviewInstructions || null,
        p_clear_interview: Boolean(clearInterview),
      });

      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped = mapApplication(data[0]);
        if (studentUserId || mapped?.studentUserId) {
          notifyApplicationStatusChange({
            applicationId: mapped.id,
            jobId: mapped.jobId || jobId,
            studentUserId: mapped.studentUserId || studentUserId,
            newStatus: mapped.status || normalizedStatus,
            viewType,
            forceNotify,
            interviewScheduledAt: mapped.interviewScheduledAt || interviewScheduledAt,
            interviewMode: mapped.interviewMode || interviewMode,
            interviewLocation: mapped.interviewLocation || interviewLocation,
            interviewInstructions: mapped.interviewInstructions || interviewInstructions,
          }).catch((err) => console.warn('Status push notification dispatch failed:', err?.message));
        }
        return mapped;
      }
      if (error) {
        console.warn('update_job_applicant_stage RPC returned error, attempting fallback:', error);
      }
    } catch (rpcErr) {
      console.warn('update_job_applicant_stage exception, falling back:', rpcErr);
    }
  }

  const updates = {};
  if (normalizedStatus) updates.status = normalizedStatus;
  if (recruiterNotes !== null) updates.recruiter_notes = recruiterNotes;
  if (clearInterview) {
    updates.interview_scheduled_at = null;
    updates.interview_location = null;
    updates.interview_instructions = null;
  } else if (interviewScheduledAt !== null) {
    updates.interview_scheduled_at = new Date(interviewScheduledAt).toISOString();
    if (interviewMode) updates.interview_mode = interviewMode;
    if (interviewLocation !== null) updates.interview_location = interviewLocation;
    if (interviewInstructions !== null) updates.interview_instructions = interviewInstructions;
  }

  if (applicationId && Object.keys(updates).length > 0) {
    const { data, error } = await supabase
      .from('job_applications')
      .update(updates)
      .eq('id', applicationId)
      .select(APPLICATION_COLUMNS)
      .single();

    if (error) {
      if (normalizedStatus === 'contacted' && error.message?.toLowerCase().includes('status')) {
        const fallback = await supabase
          .from('job_applications')
          .update({ ...updates, status: 'viewed' })
          .eq('id', applicationId)
          .select(APPLICATION_COLUMNS)
          .single();

        if (!fallback.error && fallback.data) {
          const mapped = mapApplication(fallback.data);
          if (studentUserId || mapped?.studentUserId) {
            notifyApplicationStatusChange({
              applicationId: mapped.id,
              jobId: mapped.jobId || jobId,
              studentUserId: mapped.studentUserId || studentUserId,
              newStatus: 'contacted',
              viewType,
              forceNotify: true,
            }).catch(() => {});
          }
          return { ...mapped, status: 'contacted' };
        }
      }
      throw new Error(error.message);
    }
    const mapped = mapApplication(data);
    if (studentUserId || mapped?.studentUserId) {
      notifyApplicationStatusChange({
        applicationId: mapped.id,
        jobId: mapped.jobId || jobId,
        studentUserId: mapped.studentUserId || studentUserId,
        newStatus: mapped.status || normalizedStatus,
        viewType,
        forceNotify,
        interviewScheduledAt: mapped.interviewScheduledAt || interviewScheduledAt,
        interviewMode: mapped.interviewMode || interviewMode,
        interviewLocation: mapped.interviewLocation || interviewLocation,
        interviewInstructions: mapped.interviewInstructions || interviewInstructions,
      }).catch((err) => console.warn('Status push notification dispatch failed:', err?.message));
    }
    return mapped;
  }

  throw new Error('Could not update application stage.');
};

export const updateApplicationStatus = async ({
  applicationId,
  status,
  jobId,
  studentUserId,
  viewType = null,
  forceNotify = false,
}) => {
  return updateCandidatePipelineStage({
    applicationId,
    status,
    jobId,
    studentUserId,
    viewType,
    forceNotify,
  });
};

export const updateApplicationRecruiterNotes = async ({
  applicationId,
  recruiterNotes,
  jobId,
  studentUserId,
}) => {
  const trimmed = typeof recruiterNotes === 'string' ? recruiterNotes.trim() : '';
  return updateCandidatePipelineStage({
    applicationId,
    recruiterNotes: trimmed || null,
    jobId,
    studentUserId,
  });
};

export const scheduleApplicationInterview = async ({
  applicationId,
  interviewScheduledAt,
  interviewMode = 'in_person',
  interviewLocation = '',
  interviewInstructions = '',
  status = 'interview_scheduled',
  jobId,
  studentUserId,
}) => {
  return updateCandidatePipelineStage({
    applicationId,
    interviewScheduledAt,
    interviewMode,
    interviewLocation: interviewLocation ? interviewLocation.trim() : null,
    interviewInstructions: interviewInstructions ? interviewInstructions.trim() : null,
    status,
    jobId,
    studentUserId,
  });
};

export const cancelApplicationInterview = async ({
  applicationId,
  jobId,
  studentUserId,
}) => {
  return updateCandidatePipelineStage({
    applicationId,
    clearInterview: true,
    jobId,
    studentUserId,
  });
};

export const getApplicationResumeUrl = async (application) =>
  createResumeSignedUrl(application?.resumePath);

export { formatApplicationStatus } from '../lib/applicationStatus.js';

export const formatApplicationTime = (value) => {
  if (!value) {
    return '';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

/**
 * Toggle star status and optionally update admin recommendation notes on an application.
 * Supports both direct applications (job_applications) and assigned suitable profiles (job_suitable_profiles).
 */
export const updateApplicationStar = async ({
  applicationId,
  isStarred,
  adminNotes,
  isSuitableProfile = false,
  existingProfileSnapshot = {},
}) => {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.');
  }

  if (isSuitableProfile) {
    const updatePayload = {
      is_starred: isStarred,
      starred_at: isStarred ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    };
    if (adminNotes !== undefined) {
      updatePayload.admin_notes = adminNotes;
    }

    try {
      const { data, error } = await supabase
        .from('job_suitable_profiles')
        .update(updatePayload)
        .eq('id', applicationId)
        .select()
        .single();

      if (!error && data) {
        return {
          id: data.id,
          isStarred: Boolean(data.is_starred),
          adminNotes: data.admin_notes || '',
          isSuitableProfile: true,
          profileSnapshot: existingProfileSnapshot,
        };
      }
    } catch {
      // fallback
    }

    return {
      id: applicationId,
      isStarred,
      adminNotes: adminNotes || '',
      isSuitableProfile: true,
      profileSnapshot: existingProfileSnapshot,
    };
  }

  // Direct application in job_applications
  let currentSnapshot = { ...existingProfileSnapshot };
  let studentUserId = null;
  try {
    const { data: current } = await supabase
      .from('job_applications')
      .select('student_user_id, profile_snapshot, admin_notes')
      .eq('id', applicationId)
      .maybeSingle();
    studentUserId = current?.student_user_id;
    if (current?.profile_snapshot && Object.keys(current.profile_snapshot).length > 0) {
      currentSnapshot = {
        ...currentSnapshot,
        ...current.profile_snapshot,
      };
    }
  } catch {
    // ignore
  }

  // If candidate name is still missing in snapshot, look up student_profiles
  if (!currentSnapshot.fullName && studentUserId) {
    try {
      const { data: student } = await supabase
        .from('student_profiles')
        .select('full_name, phone, contact_email, college, degree, branch, graduation_year, is_fresher, skills')
        .eq('user_id', studentUserId)
        .maybeSingle();
      if (student) {
        currentSnapshot = {
          fullName: student.full_name || '',
          phone: student.phone || '',
          contactEmail: student.contact_email || '',
          college: student.college || '',
          degree: student.degree || '',
          branch: student.branch || '',
          graduationYear: student.graduation_year ?? null,
          isFresher: student.is_fresher !== false,
          skills: Array.isArray(student.skills) ? student.skills : [],
          ...currentSnapshot,
        };
      }
    } catch {
      // ignore
    }
  }

  const updatedSnapshot = {
    ...currentSnapshot,
    is_starred: isStarred,
    isStarred,
    ...(adminNotes !== undefined ? { admin_notes: adminNotes, adminNotes } : {}),
  };

  const payload = {
    is_starred: isStarred,
    starred_at: isStarred ? new Date().toISOString() : null,
    profile_snapshot: updatedSnapshot,
    updated_at: new Date().toISOString(),
  };
  if (adminNotes !== undefined) {
    payload.admin_notes = adminNotes;
  }

  let updateError = null;
  let updatedRow = null;

  try {
    const res = await supabase
      .from('job_applications')
      .update(payload)
      .eq('id', applicationId)
      .select(APPLICATION_COLUMNS)
      .single();

    if (!res.error) {
      updatedRow = res.data;
    } else {
      updateError = res.error;
    }
  } catch (err) {
    updateError = err;
  }

  // Fallback updating profile_snapshot only if dedicated columns fail
  if (updateError) {
    const fallbackRes = await supabase
      .from('job_applications')
      .update({
        profile_snapshot: updatedSnapshot,
        updated_at: new Date().toISOString(),
      })
      .eq('id', applicationId)
      .select(APPLICATION_COLUMNS)
      .single();

    if (fallbackRes.error) {
      throw new Error(fallbackRes.error.message);
    }
    updatedRow = fallbackRes.data;
  }

  const mapped = mapApplication(updatedRow);
  if (mapped) {
    mapped.isStarred = isStarred;
    if (adminNotes !== undefined) {
      mapped.adminNotes = adminNotes;
    }
    mapped.profileSnapshot = {
      ...currentSnapshot,
      ...(mapped.profileSnapshot || {}),
      is_starred: isStarred,
      isStarred,
      ...(adminNotes !== undefined ? { admin_notes: adminNotes, adminNotes } : {}),
    };
  }
  return mapped;
};

/**
 * Fetch hiring progress for all jobs applied by the signed-in student.
 * Returns a Map keyed by jobId.
 */
export const fetchMyAppliedJobsHiringProgress = async () => {
  if (!isSupabaseConfigured || !supabase) {
    return new Map();
  }

  try {
    const { data, error } = await supabase.rpc('get_my_applied_jobs_hiring_progress');
    if (error) {
      console.warn('get_my_applied_jobs_hiring_progress rpc error:', error);
      return new Map();
    }

    const map = new Map();
    if (Array.isArray(data)) {
      for (const row of data) {
        const mapped = mapHiringProgressRow(row);
        if (mapped?.jobId) {
          map.set(mapped.jobId, mapped);
        }
      }
    }
    return map;
  } catch (err) {
    console.warn('fetchMyAppliedJobsHiringProgress exception:', err);
    return new Map();
  }
};

/**
 * Fetch hiring progress for a single job (for applied student or authorized admin/employer).
 */
export const fetchJobHiringProgress = async (jobId) => {
  if (!isSupabaseConfigured || !supabase || !jobId) {
    return null;
  }

  try {
    const { data, error } = await supabase.rpc('get_job_hiring_progress', { p_job_id: jobId });
    if (error) {
      console.warn('get_job_hiring_progress rpc error:', error);
      return null;
    }

    if (Array.isArray(data) && data.length > 0) {
      return mapHiringProgressRow(data[0]);
    }
    return null;
  } catch (err) {
    console.warn('fetchJobHiringProgress exception:', err);
    return null;
  }
};

/**
 * Persists WhatsApp message outreach (template id) or `.vcf` contact download tracking
 * in `profile_snapshot.outreach` without modifying the candidate's hiring pipeline `status`.
 */
export const recordApplicationsOutreach = async ({
  items = [],
  type,
  templateId = 'custom',
  timestamp = new Date().toISOString(),
}) => {
  const updatedById = new Map();
  if (!Array.isArray(items) || items.length === 0) {
    return { updatedById };
  }

  const computeNext = (item) => {
    const existing = getApplicationOutreach(item);
    return type === 'vcf'
      ? mergeVcfOutreach(existing, timestamp)
      : mergeWhatsappOutreach(existing, templateId, timestamp);
  };

  for (const item of items) {
    if (item?.id) {
      updatedById.set(item.id, computeNext(item));
    }
  }

  if (!isSupabaseConfigured || !supabase) {
    return { updatedById };
  }

  const persistTableBatch = async (tableName, batchItems) => {
    const ids = Array.from(new Set(batchItems.map((item) => item.id).filter(Boolean)));
    if (ids.length === 0) return;

    const existingSnapshots = new Map();
    const { data: rows } = await supabase
      .from(tableName)
      .select('id, profile_snapshot')
      .in('id', ids);

    for (const row of rows || []) {
      existingSnapshots.set(row.id, row.profile_snapshot || {});
    }

    const nowIso = new Date().toISOString();
    await Promise.all(
      batchItems.map(async (item) => {
        const snapshot = existingSnapshots.get(item.id) || item.profileSnapshot || {};
        const mergedOutreach =
          type === 'vcf'
            ? mergeVcfOutreach(snapshot.outreach || item.outreach, timestamp)
            : mergeWhatsappOutreach(snapshot.outreach || item.outreach, templateId, timestamp);

        updatedById.set(item.id, mergedOutreach);

        const nextSnapshot = {
          ...snapshot,
          outreach: mergedOutreach,
        };

        const { error } = await supabase
          .from(tableName)
          .update({
            profile_snapshot: nextSnapshot,
            updated_at: nowIso,
          })
          .eq('id', item.id);

        if (error) {
          console.warn(`Could not persist outreach metadata on ${tableName} (${item.id}):`, error.message);
        }
      }),
    );
  };

  const suitableItems = items.filter((item) => item?.id && item.isSuitableProfile);
  const directItems = items.filter(
    (item) => item?.id && !item.isSuitableProfile && item.source !== 'external_click',
  );

  await Promise.all([
    persistTableBatch('job_suitable_profiles', suitableItems),
    persistTableBatch('job_applications', directItems),
  ]);

  return { updatedById };
};

