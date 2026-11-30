import { normalizeApplicationStatus } from './applicationStatus.js';

const SOURCE_PRIORITY = {
  application: 3,
  suitable_profile: 2,
  external_click: 1,
};

const pickFirstNonEmpty = (...values) => {
  for (const value of values) {
    if (typeof value === 'string') {
      if (value.trim()) return value.trim();
    } else if (value !== null && value !== undefined && value !== '') {
      return value;
    }
  }
  return '';
};

const pickFirstArray = (...values) => {
  for (const value of values) {
    if (Array.isArray(value) && value.length > 0) {
      return value;
    }
  }
  return [];
};

const resolveSourceType = (item) => {
  if (!item) return 'application';
  if (item.isSuitableProfile) return 'suitable_profile';
  const normalizedStatus = normalizeApplicationStatus(item.status);
  if (
    item.isExternal ||
    item.source === 'external_click' ||
    normalizedStatus === 'external_click'
  ) {
    return 'external_click';
  }
  return 'application';
};

/**
 * Normalizes job applicant records (direct applications, registered external apply clicks,
 * modal applicant items, or suitable profiles) into the canonical candidate object shape
 * expected by `AssignCandidatesDialog` and `assignCandidatesToJob`.
 *
 * @param {Array<object>} applications
 * @param {{ includeExternalClicks?: boolean, includeWithdrawn?: boolean }} [options]
 */
export const normalizeApplicantsForAssignment = (
  applications = [],
  { includeExternalClicks = true, includeWithdrawn = false } = {},
) => {
  const stats = {
    totalInput: Array.isArray(applications) ? applications.length : 0,
    assignableCount: 0,
    withdrawnCount: 0,
    guestQuickCount: 0,
    anonymousClickCount: 0,
    duplicateCount: 0,
    totalSkipped: 0,
  };

  if (!Array.isArray(applications) || applications.length === 0) {
    return { candidates: [], stats };
  }

  const byUserId = new Map();

  for (const item of applications) {
    if (!item) continue;

    const raw = item.rawApplication && typeof item.rawApplication === 'object'
      ? item.rawApplication
      : item;
    const snapshot = raw.profileSnapshot || item.profileSnapshot || {};
    const status = normalizeApplicationStatus(raw.status || item.status);
    const sourceType = resolveSourceType(item);

    if (sourceType === 'external_click' && !includeExternalClicks) {
      continue;
    }

    if (status === 'withdrawn' && !includeWithdrawn) {
      stats.withdrawnCount += 1;
      continue;
    }

    const studentUserId =
      raw.studentUserId ||
      item.studentUserId ||
      raw.userId ||
      item.userId ||
      raw.user_id ||
      item.user_id ||
      null;

    if (!studentUserId) {
      if (sourceType === 'external_click') {
        stats.anonymousClickCount += 1;
      } else {
        stats.guestQuickCount += 1;
      }
      continue;
    }

    const candidate = {
      userId: studentUserId,
      studentUserId,
      fullName: pickFirstNonEmpty(
        snapshot.fullName,
        snapshot.full_name,
        item.fullName,
        raw.fullName,
        'Candidate',
      ),
      phone: pickFirstNonEmpty(snapshot.phone, item.phone, raw.phone),
      contactEmail: pickFirstNonEmpty(
        snapshot.contactEmail,
        snapshot.email,
        item.email,
        item.contactEmail,
        raw.contactEmail,
      ),
      college: pickFirstNonEmpty(snapshot.college, item.college, raw.college),
      degree: pickFirstNonEmpty(snapshot.degree, item.degree, raw.degree),
      branch: pickFirstNonEmpty(snapshot.branch, item.branch, raw.branch),
      graduationYear:
        snapshot.graduationYear ??
        snapshot.graduation_year ??
        item.graduationYear ??
        null,
      skills: pickFirstArray(snapshot.skills, item.skills, raw.skills),
      certifications: pickFirstArray(
        snapshot.certifications,
        item.certifications,
        raw.certifications,
      ),
      isFresher:
        typeof snapshot.isFresher === 'boolean'
          ? snapshot.isFresher
          : typeof item.isFresher === 'boolean'
            ? item.isFresher
            : true,
      primaryTargetRole: pickFirstNonEmpty(
        snapshot.primaryTargetRole,
        snapshot.primary_target_role,
        item.primaryTargetRole,
        raw.appliedRole,
      ),
      roleExperienceLevel: pickFirstNonEmpty(
        snapshot.roleExperienceLevel,
        snapshot.role_experience_level,
        item.roleExperienceLevel,
      ),
      targetJobCategories: pickFirstArray(
        snapshot.targetJobCategories,
        snapshot.target_job_categories,
        item.targetJobCategories,
      ),
      preferredLocations: pickFirstArray(
        snapshot.preferredLocations,
        snapshot.preferred_locations,
        item.preferredLocations,
      ),
      availability: pickFirstNonEmpty(snapshot.availability, item.availability),
      expectedSalaryMin:
        snapshot.expectedSalaryMin ??
        snapshot.expected_salary_min ??
        item.expectedSalaryMin ??
        null,
      expectedSalaryMax:
        snapshot.expectedSalaryMax ??
        snapshot.expected_salary_max ??
        item.expectedSalaryMax ??
        null,
      resumePath: pickFirstNonEmpty(raw.resumePath, item.resumePath, snapshot.resumePath),
      sourceApplicationStatus: status,
      sourceType,
    };

    if (byUserId.has(studentUserId)) {
      stats.duplicateCount += 1;
      const existing = byUserId.get(studentUserId);
      if (SOURCE_PRIORITY[sourceType] > SOURCE_PRIORITY[existing.sourceType]) {
        byUserId.set(studentUserId, {
          ...existing,
          ...candidate,
          skills: pickFirstArray(candidate.skills, existing.skills),
          resumePath: pickFirstNonEmpty(candidate.resumePath, existing.resumePath),
        });
      }
      continue;
    }

    byUserId.set(studentUserId, candidate);
  }

  const candidates = Array.from(byUserId.values());
  stats.assignableCount = candidates.length;
  stats.totalSkipped =
    stats.withdrawnCount + stats.guestQuickCount + stats.anonymousClickCount;

  return { candidates, stats };
};

/**
 * Enriches normalized candidate objects with live `student_profiles` rows so
 * copied Suitable Profile snapshots retain target roles, certifications,
 * preferred locations, and resume paths.
 *
 * @param {Array<object>} candidates
 * @param {Map<string, object>} profileMap
 */
export const mergeStudentProfilesIntoCandidates = (candidates = [], profileMap = new Map()) => {
  if (!Array.isArray(candidates) || candidates.length === 0) {
    return [];
  }
  if (!(profileMap instanceof Map) || profileMap.size === 0) {
    return candidates;
  }

  return candidates.map((candidate) => {
    const profile = profileMap.get(candidate.userId || candidate.studentUserId);
    if (!profile) {
      return candidate;
    }

    return {
      ...candidate,
      fullName: pickFirstNonEmpty(candidate.fullName, profile.full_name, profile.fullName, 'Candidate'),
      phone: pickFirstNonEmpty(candidate.phone, profile.phone),
      contactEmail: pickFirstNonEmpty(
        candidate.contactEmail,
        profile.contact_email,
        profile.contactEmail,
      ),
      college: pickFirstNonEmpty(candidate.college, profile.college),
      degree: pickFirstNonEmpty(candidate.degree, profile.degree),
      branch: pickFirstNonEmpty(candidate.branch, profile.branch),
      graduationYear:
        candidate.graduationYear ??
        profile.graduation_year ??
        profile.graduationYear ??
        null,
      skills: pickFirstArray(candidate.skills, profile.skills),
      certifications: pickFirstArray(candidate.certifications, profile.certifications),
      isFresher:
        typeof profile.is_fresher === 'boolean'
          ? profile.is_fresher
          : typeof profile.isFresher === 'boolean'
            ? profile.isFresher
            : candidate.isFresher,
      primaryTargetRole: pickFirstNonEmpty(
        candidate.primaryTargetRole,
        profile.primary_target_role,
        profile.primaryTargetRole,
      ),
      roleExperienceLevel: pickFirstNonEmpty(
        candidate.roleExperienceLevel,
        profile.role_experience_level,
        profile.roleExperienceLevel,
      ),
      targetJobCategories: pickFirstArray(
        candidate.targetJobCategories,
        profile.target_job_categories,
        profile.targetJobCategories,
      ),
      preferredLocations: pickFirstArray(
        candidate.preferredLocations,
        profile.preferred_locations,
        profile.preferredLocations,
      ),
      availability: pickFirstNonEmpty(candidate.availability, profile.availability),
      expectedSalaryMin:
        candidate.expectedSalaryMin ??
        profile.expected_salary_min ??
        profile.expectedSalaryMin ??
        null,
      expectedSalaryMax:
        candidate.expectedSalaryMax ??
        profile.expected_salary_max ??
        profile.expectedSalaryMax ??
        null,
      resumePath: pickFirstNonEmpty(
        candidate.resumePath,
        profile.resume_path,
        profile.resumePath,
      ),
    };
  });
};

/**
 * Deduplicates and merges two normalized candidate arrays by `userId`.
 *
 * @param {Array<object>} primaryCandidates
 * @param {Array<object>} secondaryCandidates
 */
export const mergeCandidatePools = (primaryCandidates = [], secondaryCandidates = []) => {
  const byId = new Map();
  for (const item of primaryCandidates || []) {
    const id = item?.userId || item?.studentUserId;
    if (id && !byId.has(id)) {
      byId.set(id, item);
    }
  }
  for (const item of secondaryCandidates || []) {
    const id = item?.userId || item?.studentUserId;
    if (id && !byId.has(id)) {
      byId.set(id, item);
    }
  }
  return Array.from(byId.values());
};

/**
 * Formats a concise success notice after copying job applicants to a target job.
 */
export const buildCopyApplicantsNotice = ({
  count,
  sourceJobTitle = '',
  targetJobTitle = 'target job',
  targetCompany = '',
}) => {
  const candidateNoun = count === 1 ? 'applicant' : 'applicants';
  const fromPart = sourceJobTitle ? ` from "${sourceJobTitle}"` : '';
  const targetPart = targetCompany
    ? `${targetCompany} (${targetJobTitle})`
    : targetJobTitle;
  return `🌟 Copied ${count} ${candidateNoun}${fromPart} to ${targetPart} as Suitable Profiles!`;
};
