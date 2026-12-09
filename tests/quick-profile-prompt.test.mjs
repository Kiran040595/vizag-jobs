import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getMissingQuickProfileFields,
  validateQuickProfilePatch,
} from '../src/lib/quickProfilePrompt.js';

test('getMissingQuickProfileFields detects missing gender, current_city, and education_status', () => {
  assert.deepEqual(getMissingQuickProfileFields(null), {
    needsPrompt: false,
    needsGender: false,
    needsCurrentCity: false,
    needsEducationStatus: false,
  });

  assert.deepEqual(
    getMissingQuickProfileFields({
      gender: '',
      current_city: 'Visakhapatnam',
      education_status: 'completed',
    }),
    {
      needsPrompt: true,
      needsGender: true,
      needsCurrentCity: false,
      needsEducationStatus: false,
    },
  );

  assert.deepEqual(
    getMissingQuickProfileFields({
      gender: null,
      current_city: '',
      education_status: null,
    }),
    {
      needsPrompt: true,
      needsGender: true,
      needsCurrentCity: true,
      needsEducationStatus: true,
    },
  );

  assert.deepEqual(
    getMissingQuickProfileFields({
      gender: 'female',
      current_city: 'Visakhapatnam',
      education_status: 'studying',
    }),
    {
      needsPrompt: false,
      needsGender: false,
      needsCurrentCity: false,
      needsEducationStatus: false,
    },
  );
});

test('validateQuickProfilePatch validates only missing fields and returns clean update payload', () => {
  const onlyGenderMissing = {
    needsGender: true,
    needsCurrentCity: false,
    needsEducationStatus: false,
  };

  assert.throws(
    () => validateQuickProfilePatch({ gender: '' }, onlyGenderMissing),
    /select your gender/i,
  );
  assert.throws(
    () => validateQuickProfilePatch({ gender: 'invalid' }, onlyGenderMissing),
    /select your gender/i,
  );
  assert.deepEqual(
    validateQuickProfilePatch({ gender: 'male' }, onlyGenderMissing),
    { gender: 'male' },
  );

  const allMissing = {
    needsGender: true,
    needsCurrentCity: true,
    needsEducationStatus: true,
  };

  assert.throws(
    () => validateQuickProfilePatch({ gender: 'female', current_city: '  ' }, allMissing),
    /current city/i,
  );
  assert.throws(
    () => validateQuickProfilePatch({ gender: 'female', current_city: 'Vizag', education_status: '' }, allMissing),
    /education status/i,
  );
  assert.deepEqual(
    validateQuickProfilePatch(
      { gender: 'prefer_not_to_say', current_city: '  Visakhapatnam  ', education_status: 'completed' },
      allMissing,
    ),
    {
      gender: 'prefer_not_to_say',
      current_city: 'Visakhapatnam',
      education_status: 'completed',
    },
  );
});
