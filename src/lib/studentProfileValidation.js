import { GENDER_OPTIONS, normalizeCandidateDetails } from './candidateEligibility.js';
import {
  isAllowedAvailability,
  isAllowedRoleExperienceLevel,
  normalizeCareerText,
  parseExpectedSalary,
  parsePreferredLocations,
  parseTargetJobCategories,
} from './studentCareerPreferences.js';
import {
  isAllowedBranch,
  isAllowedDegree,
  isAllowedGraduationYear,
  parseSkillSelection,
} from './studentProfileOptions.js';
import { isValidStudentPhone, normalizeStudentPhone } from './studentPhoneAuth.js';

const parseGraduationYear = (value) => {
  const text = String(value || '').trim();
  if (!isAllowedGraduationYear(text)) {
    return null;
  }
  return Number(text);
};

const parseCertifications = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || '').trim()).filter(Boolean).slice(0, 16);
  }
  return String(value || '')
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 16);
};

export const validateStudentProfilePayload = (profile, { requireMatchingDetails = false } = {}) => {
  const fullName = String(profile.full_name || '').trim();
  const college = String(profile.college || '').trim();
  const degree = String(profile.degree || '').trim();
  const branch = String(profile.branch || '').trim();
  const graduationYear = parseGraduationYear(profile.graduation_year);
  const phone = normalizeStudentPhone(profile.phone);
  const skills = parseSkillSelection(profile.skills);
  const certifications = parseCertifications(profile.certifications);
  const targetJobCategories = parseTargetJobCategories(profile.target_job_categories);
  const primaryTargetRole = normalizeCareerText(profile.primary_target_role);
  const roleExperienceLevel = String(profile.role_experience_level || '').trim();
  const preferredLocations = parsePreferredLocations(profile.preferred_locations);
  const availability = String(profile.availability || '').trim();
  const expectedSalaryMin = parseExpectedSalary(profile.expected_salary_min);
  const expectedSalaryMax = parseExpectedSalary(profile.expected_salary_max);

  if (requireMatchingDetails && !normalizeCareerText(profile.current_city, 64)) {
    throw new Error('Enter your current city so recruiters can match your location.');
  }
  if (requireMatchingDetails && !['studying', 'completed'].includes(profile.education_status)) {
    throw new Error('Select whether you are currently studying or have completed your qualification.');
  }
  if (requireMatchingDetails && !GENDER_OPTIONS.includes(String(profile.gender || '').trim())) {
    throw new Error('Select your gender.');
  }

  if (!fullName) {
    throw new Error('Full name is required.');
  }
  if (!college) {
    throw new Error('College / university is required.');
  }
  if (!isAllowedDegree(degree)) {
    throw new Error('Select your degree from the list.');
  }
  if (!isAllowedBranch(branch)) {
    throw new Error('Select your branch from the list.');
  }
  if (!graduationYear) {
    throw new Error('Select your graduation year.');
  }
  if (!isValidStudentPhone(phone)) {
    throw new Error('Enter a valid 10-digit Indian mobile number.');
  }
  if (skills.length === 0) {
    throw new Error('Select at least one skill.');
  }
  if (typeof profile.is_fresher !== 'boolean') {
    throw new Error('Select whether you are a fresher.');
  }
  if (targetJobCategories.length === 0) {
    throw new Error('Select at least one target job category.');
  }
  if (!primaryTargetRole) {
    throw new Error('Enter the main job role you are trying for.');
  }
  if (!isAllowedRoleExperienceLevel(roleExperienceLevel)) {
    throw new Error('Select your experience in this target role.');
  }
  if (!isAllowedAvailability(availability)) {
    throw new Error('Select when you can join.');
  }
  if (preferredLocations.length === 0) {
    throw new Error('Select at least one preferred work location.');
  }
  if (
    expectedSalaryMin !== null &&
    expectedSalaryMax !== null &&
    expectedSalaryMax < expectedSalaryMin
  ) {
    throw new Error('Expected maximum salary must be greater than minimum salary.');
  }

  return {
    ...normalizeCandidateDetails(profile),
    full_name: fullName,
    college,
    degree,
    branch,
    graduation_year: graduationYear,
    phone,
    skills,
    certifications,
    is_fresher: profile.is_fresher,
    contact_email: profile.contact_email?.trim() || null,
    target_job_categories: targetJobCategories,
    primary_target_role: primaryTargetRole,
    role_experience_level: roleExperienceLevel,
    preferred_locations: preferredLocations,
    availability,
    expected_salary_min: expectedSalaryMin,
    expected_salary_max: expectedSalaryMax,
    ...(profile.resume_path ? { resume_path: String(profile.resume_path).trim() } : {}),
  };
};
