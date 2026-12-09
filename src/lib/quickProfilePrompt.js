import { EDUCATION_STATUSES, GENDER_OPTIONS } from './candidateEligibility.js';
import { normalizeCareerText } from './studentCareerPreferences.js';

/**
 * Determines which quick matching/demographic fields are still missing on an existing student profile.
 */
export const getMissingQuickProfileFields = (profile) => {
  if (!profile || typeof profile !== 'object') {
    return {
      needsPrompt: false,
      needsGender: false,
      needsCurrentCity: false,
      needsEducationStatus: false,
    };
  }

  const needsGender = !GENDER_OPTIONS.includes(String(profile.gender || '').trim());
  const needsCurrentCity = !normalizeCareerText(profile.current_city, 64);
  const needsEducationStatus = !EDUCATION_STATUSES.includes(String(profile.education_status || '').trim());

  return {
    needsPrompt: needsGender || needsCurrentCity || needsEducationStatus,
    needsGender,
    needsCurrentCity,
    needsEducationStatus,
  };
};

/**
 * Validates and normalizes the quick-prompt fields before persisting to student_profiles.
 */
export const validateQuickProfilePatch = (values = {}, missing = {}) => {
  const patch = {};

  if (missing.needsGender) {
    const gender = String(values.gender || '').trim();
    if (!GENDER_OPTIONS.includes(gender)) {
      throw new Error('Please select your gender.');
    }
    patch.gender = gender;
  }

  if (missing.needsCurrentCity) {
    const currentCity = normalizeCareerText(values.current_city, 64);
    if (!currentCity) {
      throw new Error('Please enter your current city.');
    }
    patch.current_city = currentCity;
  }

  if (missing.needsEducationStatus) {
    const educationStatus = String(values.education_status || '').trim();
    if (!EDUCATION_STATUSES.includes(educationStatus)) {
      throw new Error('Please select your education status.');
    }
    patch.education_status = educationStatus;
  }

  return patch;
};
