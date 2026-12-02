import assert from 'node:assert/strict';
import {
  EMPLOYER_INDUSTRY_OPTIONS,
  EMPLOYER_LOCATION_OPTIONS,
  isValidEmployerPhone,
  normalizeEmployerPhone,
} from '../src/lib/employerProfileOptions.js';
import {
  employerSearchBlob,
  mapEmployerProfileRow,
} from '../src/lib/adminEmployerProfile.js';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMissingSchemaColumn } from '../src/lib/postgrestErrors.js';
import { classifyEmployerSignupError } from '../src/lib/employerSignupErrors.js';

// 1. Validate Industry & Location Options
assert.ok(EMPLOYER_INDUSTRY_OPTIONS.length >= 8);
assert.ok(EMPLOYER_INDUSTRY_OPTIONS.includes('IT & Software / Tech'));
assert.ok(EMPLOYER_INDUSTRY_OPTIONS.includes('Manufacturing & Industrial / Steel'));
assert.ok(EMPLOYER_INDUSTRY_OPTIONS.includes('Pharma, Biotech & Healthcare'));

assert.ok(EMPLOYER_LOCATION_OPTIONS.length >= 8);
assert.ok(EMPLOYER_LOCATION_OPTIONS.includes('Rushikonda IT SEZ / Madhurawada'));
assert.ok(EMPLOYER_LOCATION_OPTIONS.includes('Gajuwaka / Auto Nagar'));
assert.ok(EMPLOYER_LOCATION_OPTIONS.includes('Dwaraka Nagar / RTC Complex'));

// 2. Validate Phone Helpers
assert.equal(isValidEmployerPhone('9876543210'), true);
assert.equal(isValidEmployerPhone('+919876543210'), true);
assert.equal(isValidEmployerPhone('98765'), false);
assert.equal(isValidEmployerPhone(''), false);

assert.equal(normalizeEmployerPhone('9876543210'), '9876543210');
assert.equal(normalizeEmployerPhone('+91 98765-43210'), '9876543210');
assert.equal(normalizeEmployerPhone('919876543210'), '9876543210');

// 3. Validate Profile Row Mapping with Industry & Location
const dbRow = {
  user_id: '12345678-1234-1234-1234-123456789abc',
  company_name: 'Rushikonda Tech Labs',
  contact_name: 'Sunil Varma',
  contact_email: 'sunil@rushikonda.tech',
  phone: '9848011223',
  industry: 'IT & Software / Tech',
  location: 'Rushikonda IT SEZ / Madhurawada',
  website: 'https://rushikonda.tech',
  company_logo_url: '',
  is_active: true,
  created_at: '2026-09-19T10:00:00.000Z',
  updated_at: '2026-09-19T10:00:00.000Z',
};

const mapped = mapEmployerProfileRow(dbRow, { total: 5, pending: 2, published: 3 });
assert.equal(mapped.companyName, 'Rushikonda Tech Labs');
assert.equal(mapped.contactName, 'Sunil Varma');
assert.equal(mapped.phone, '9848011223');
assert.equal(mapped.industry, 'IT & Software / Tech');
assert.equal(mapped.location, 'Rushikonda IT SEZ / Madhurawada');
assert.equal(mapped.profileComplete, true);
assert.equal(mapped.jobStats.pending, 2);

// 4. Validate Search Blob Matching
const blob = employerSearchBlob(mapped);
assert.ok(blob.includes('rushikonda tech labs'));
assert.ok(blob.includes('sunil varma'));
assert.ok(blob.includes('it & software'));
assert.ok(blob.includes('madhurawada'));

// 5. Production schema drift must be recognized narrowly so the optional
// LinkedIn column can be omitted without hiding unrelated database failures.
const missingLinkedinColumn = {
  code: 'PGRST204',
  message: "Could not find the 'linkedin_url' column of 'employer_profiles' in the schema cache",
};
assert.equal(isMissingSchemaColumn(missingLinkedinColumn, 'employer_profiles', 'linkedin_url'), true);
assert.equal(isMissingSchemaColumn(missingLinkedinColumn, 'companies', 'linkedin_url'), false);
assert.equal(isMissingSchemaColumn({ code: '42501', message: 'permission denied' }, 'employer_profiles', 'linkedin_url'), false);

// 6. Expected duplicate-account & validation errors must not trigger production bug alerts
const alreadyRegistered = classifyEmployerSignupError(new Error('User already registered'));
assert.equal(alreadyRegistered.isExpectedUserError, true);
assert.equal(alreadyRegistered.isAlreadyRegistered, true);
assert.match(alreadyRegistered.displayMessage, /already exists/i);

const codeAlreadyExists = classifyEmployerSignupError({ code: 'user_already_exists', message: 'User already registered' });
assert.equal(codeAlreadyExists.isExpectedUserError, true);
assert.equal(codeAlreadyExists.isAlreadyRegistered, true);

const weakPassword = classifyEmployerSignupError(new Error('Password should be at least 6 characters.'));
assert.equal(weakPassword.isExpectedUserError, true);
assert.equal(weakPassword.isAlreadyRegistered, false);

const unexpectedNetworkError = classifyEmployerSignupError(new Error('Failed to fetch'));
assert.equal(unexpectedNetworkError.isExpectedUserError, false);
assert.equal(unexpectedNetworkError.isAlreadyRegistered, false);

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const registerPageSrc = readFileSync(path.join(repoRoot, 'src/pages/EmployerRegisterPage.jsx'), 'utf8');
assert.match(registerPageSrc, /classifyEmployerSignupError/);
assert.match(registerPageSrc, /if \(!isExpectedUserError\)/);
assert.match(registerPageSrc, /Sign in to your employer account/);

console.log('employer-registration.test.mjs: ALL TESTS PASSED! OK');
