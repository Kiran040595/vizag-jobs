import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js';
import { normalizeApplicationStatus } from '../lib/applicationStatus.js';
import { enrichQuickCandidate } from '../lib/quickApply.js';
import { notifyApplicationStatusChange } from '../lib/applicationPushNotify.js';
import { getApplicationOutreach } from '../lib/outreachTracking.js';
import {
  mergeCandidatePools,
  mergeStudentProfilesIntoCandidates,
  normalizeApplicantsForAssignment,
} from '../lib/copyJobApplicants.js';
import { fetchJobCandidates } from './jobCandidatesQuery.js';
import { fetchStudentProfileRowsByUserIds } from './jobApplyClicks.js';

export const buildCandidateSnapshot = (student) => {
  if (!student) return {};
  return {
    fullName: student.fullName || student.full_name || '',
    college: student.college || '',
    degree: student.degree || '',
    branch: student.branch || '',
    graduationYear: student.graduationYear || student.graduation_year || null,
    phone: student.phone || '',
    contactEmail: student.contactEmail || student.contact_email || '',
    skills: Array.isArray(student.skills) ? student.skills : [],
    certifications: Array.isArray(student.certifications) ? student.certifications : [],
    isFresher: Boolean(student.isFresher ?? student.is_fresher),
    targetJobCategories: Array.isArray(student.targetJobCategories || student.target_job_categories)
      ? (student.targetJobCategories || student.target_job_categories)
      : [],
    primaryTargetRole: student.primaryTargetRole || student.primary_target_role || '',
    roleExperienceLevel: student.roleExperienceLevel || student.role_experience_level || '',
    preferredLocations: Array.isArray(student.preferredLocations || student.preferred_locations)
      ? (student.preferredLocations || student.preferred_locations)
      : [],
    availability: student.availability || '',
    expectedSalaryMin: student.expectedSalaryMin || student.expected_salary_min || null,
    expectedSalaryMax: student.expectedSalaryMax || student.expected_salary_max || null,
  };
};

export const mapSuitableProfile = (row) => {
  if (!row) return null;

  const profile = {
    id: row.id,
    jobId: row.job_id,
    studentUserId: row.student_user_id,
    assignedBy: row.assigned_by,
    adminNotes: row.admin_notes || '',
    status: normalizeApplicationStatus(row.status || 'suitable'),
    recruiterNotes: row.recruiter_notes || '',
    interviewScheduledAt: row.interview_scheduled_at || null,
    interviewMode: row.interview_mode || 'in_person',
    interviewLocation: row.interview_location || '',
    interviewInstructions: row.interview_instructions || '',
    profileSnapshot: row.profile_snapshot || {},
    outreach: getApplicationOutreach({ profileSnapshot: row.profile_snapshot }),
    resumePath: row.resume_path || '',
    submittedAt: row.created_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isSuitableProfile: true,
  };

  return enrichQuickCandidate(profile, row.profile_snapshot);
};

/**
 * Assigns one or more candidate profiles directly to a company's job as suitable profiles.
 * Upserts to prevent duplicate errors if already assigned.
 */
export const assignCandidatesToJob = async ({
  jobId,
  candidateUserIds = [],
  adminNotes = '',
  candidateProfiles = [],
}) => {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Database service is not configured.');
  }

  if (!jobId) {
    throw new Error('A target job must be selected.');
  }

  const userIds = Array.from(new Set(candidateUserIds.filter(Boolean)));
  if (userIds.length === 0) {
    throw new Error('At least one candidate must be selected to assign.');
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Create a lookup for candidate profiles by userId
  const profileMap = new Map();
  for (const profile of candidateProfiles) {
    const id = profile.userId || profile.user_id || profile.studentUserId;
    if (id) {
      profileMap.set(id, profile);
    }
  }

  // If any profiles aren't in candidateProfiles, fetch them from student_profiles
  const missingIds = userIds.filter((id) => !profileMap.has(id));
  if (missingIds.length > 0) {
    const { data: fetchedProfiles, error: fetchError } = await supabase
      .from('student_profiles')
      .select('*')
      .in('user_id', missingIds);

    if (!fetchError && fetchedProfiles) {
      for (const row of fetchedProfiles) {
        profileMap.set(row.user_id, row);
      }
    }
  }

  // Separate registered student profiles from guest quick applicants
  const registeredUserIds = [];
  const guestCandidates = [];

  for (const userId of userIds) {
    const student = profileMap.get(userId) || {};
    if (student.isQuickCandidate && !student.studentUserId && student.quickCandidateId) {
      guestCandidates.push(student);
    } else {
      registeredUserIds.push(userId);
    }
  }

  let totalAssigned = 0;
  let allInserted = [];

  if (registeredUserIds.length > 0) {
    const rowsToUpsert = registeredUserIds.map((userId) => {
      const student = profileMap.get(userId) || {};
      const snapshot = buildCandidateSnapshot(student);
      const resumePath = student.resumePath || student.resume_path || '';

      return {
        job_id: jobId,
        student_user_id: userId,
        assigned_by: user?.id || null,
        admin_notes: (adminNotes || '').trim() || null,
        status: 'suitable',
        profile_snapshot: snapshot,
        resume_path: resumePath || null,
        updated_at: new Date().toISOString(),
      };
    });

    const BATCH_SIZE = 100;
    for (let i = 0; i < rowsToUpsert.length; i += BATCH_SIZE) {
      const chunk = rowsToUpsert.slice(i, i + BATCH_SIZE);
      const { data, error } = await supabase
        .from('job_suitable_profiles')
        .upsert(chunk, {
          onConflict: 'job_id,student_user_id',
        })
        .select('*');

      if (error) {
        throw new Error(error.message || 'Could not assign candidates to this job.');
      }
      if (data) {
        allInserted = allInserted.concat(data);
      }
    }
    totalAssigned += allInserted.length || rowsToUpsert.length;
  }

  if (guestCandidates.length > 0) {
    const appRows = guestCandidates.map((student) => ({
      job_id: jobId,
      quick_candidate_id: student.quickCandidateId,
      form_answers: student.quickAnswers || {},
      applied_role: student.primaryTargetRole || 'Delivery Boy / Delivery Executive',
      application_source: 'admin_assigned',
      status: 'screening',
      applicant_phone: student.phone,
    }));

    try {
      const { data: appsData, error: appsError } = await supabase
        .from('job_applications')
        .insert(appRows)
        .select('*');

      if (!appsError && appsData) {
        totalAssigned += appsData.length;
      } else {
        totalAssigned += appRows.length;
      }
    } catch {
      totalAssigned += appRows.length;
    }
  }

  return {
    count: totalAssigned,
    profiles: allInserted.map(mapSuitableProfile),
  };
};

/**
 * Fetches suitable profiles assigned by admin for a specific job.
 */
export const fetchJobSuitableProfiles = async (jobId) => {
  if (!isSupabaseConfigured || !supabase || !jobId) {
    return [];
  }

  const { data, error } = await supabase
    .from('job_suitable_profiles')
    .select('*')
    .eq('job_id', jobId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching job suitable profiles:', error);
    return [];
  }

  return (data || []).map(mapSuitableProfile);
};

/**
 * Updates a suitable profile stage, recruiter notes, or interview schedule.
 */
export const updateSuitableProfileStage = async ({
  profileId,
  status,
  recruiterNotes,
  interviewScheduledAt,
  interviewMode,
  interviewLocation,
  interviewInstructions,
  clearInterview = false,
  jobId,
  studentUserId,
  viewType = null,
  forceNotify = false,
}) => {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Database service is not configured.');
  }

  const updates = {
    updated_at: new Date().toISOString(),
  };

  if (status !== undefined) {
    updates.status = normalizeApplicationStatus(status);
  }

  if (recruiterNotes !== undefined) {
    updates.recruiter_notes = typeof recruiterNotes === 'string' ? recruiterNotes.trim() : null;
  }

  if (clearInterview) {
    updates.interview_scheduled_at = null;
    updates.interview_mode = 'in_person';
    updates.interview_location = null;
    updates.interview_instructions = null;
  } else if (interviewScheduledAt !== undefined && interviewScheduledAt !== null) {
    updates.interview_scheduled_at = new Date(interviewScheduledAt).toISOString();
    if (interviewMode) updates.interview_mode = interviewMode;
    if (interviewLocation !== undefined) updates.interview_location = interviewLocation ? interviewLocation.trim() : null;
    if (interviewInstructions !== undefined) updates.interview_instructions = interviewInstructions ? interviewInstructions.trim() : null;
  }

  let query = supabase.from('job_suitable_profiles').update(updates);

  if (profileId) {
    query = query.eq('id', profileId);
  } else if (jobId && studentUserId) {
    query = query.eq('job_id', jobId).eq('student_user_id', studentUserId);
  } else {
    throw new Error('Target suitable profile ID or job+student pair is required.');
  }

  const { data, error } = await query.select('*').single();

  if (error) {
    throw new Error(error.message || 'Could not update candidate status.');
  }

  const mapped = mapSuitableProfile(data);
  const targetStudentId = studentUserId || mapped?.studentUserId;
  const targetJobId = jobId || mapped?.jobId;
  if (targetStudentId && (status !== undefined || forceNotify)) {
    notifyApplicationStatusChange({
      applicationId: mapped.id,
      jobId: targetJobId,
      studentUserId: targetStudentId,
      newStatus: mapped.status,
      viewType,
      forceNotify,
      interviewScheduledAt: mapped.interviewScheduledAt,
      interviewMode: mapped.interviewMode,
      interviewLocation: mapped.interviewLocation,
      interviewInstructions: mapped.interviewInstructions,
    }).catch((err) => console.warn('Status push notification dispatch failed for suitable profile:', err?.message));
  }

  return mapped;
};

/**
 * Fetches suitable profiles count mapped by jobId for the employer dashboard.
 */
export const fetchEmployerSuitableProfileCounts = async (jobIds = []) => {
  if (!isSupabaseConfigured || !supabase || !Array.isArray(jobIds) || jobIds.length === 0) {
    return { byJobId: {}, totalCount: 0 };
  }

  const { data, error } = await supabase
    .from('job_suitable_profiles')
    .select('job_id')
    .in('job_id', jobIds);

  if (error) {
    console.warn('Could not fetch suitable profile counts:', error);
    return { byJobId: {}, totalCount: 0 };
  }

  const byJobId = {};
  let totalCount = 0;

  for (const row of data || []) {
    byJobId[row.job_id] = (byJobId[row.job_id] || 0) + 1;
    totalCount += 1;
  }

  return { byJobId, totalCount };
};

/**
 * Loads all copyable applicants (direct applications + registered external apply clicks)
 * and previously assigned suitable profiles for a source job, enriched with live
 * `student_profiles` fields so they can be assigned to another job.
 *
 * @param {string} jobId
 * @param {{ includeExternalClicks?: boolean, includeWithdrawn?: boolean }} [options]
 */
export const fetchJobApplicantsForCopy = async (
  jobId,
  { includeExternalClicks = true, includeWithdrawn = false } = {},
) => {
  if (!isSupabaseConfigured || !supabase || !jobId) {
    throw new Error('Source job is required.');
  }

  const [directRows, suitableRows] = await Promise.all([
    fetchJobCandidates(jobId),
    fetchJobSuitableProfiles(jobId).catch(() => []),
  ]);

  const directNormalized = normalizeApplicantsForAssignment(directRows, {
    includeExternalClicks,
    includeWithdrawn,
  });
  const suitableNormalized = normalizeApplicantsForAssignment(suitableRows, {
    includeExternalClicks: false,
    includeWithdrawn: true,
  });

  const allUserIds = Array.from(
    new Set([
      ...directNormalized.candidates.map((c) => c.userId),
      ...suitableNormalized.candidates.map((c) => c.userId),
    ].filter(Boolean)),
  );

  const profileMap = await fetchStudentProfileRowsByUserIds(allUserIds);

  const directCandidates = mergeStudentProfilesIntoCandidates(
    directNormalized.candidates,
    profileMap,
  );
  const suitableCandidates = mergeStudentProfilesIntoCandidates(
    suitableNormalized.candidates,
    profileMap,
  );

  return {
    direct: {
      candidates: directCandidates,
      stats: directNormalized.stats,
    },
    suitable: {
      candidates: suitableCandidates,
      stats: suitableNormalized.stats,
    },
    combinedCandidates: mergeCandidatePools(directCandidates, suitableCandidates),
  };
};
