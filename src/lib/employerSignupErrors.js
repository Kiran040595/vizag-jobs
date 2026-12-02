const EXPECTED_SIGNUP_ERROR_CODES = new Set([
  'user_already_exists',
  'email_exists',
  'weak_password',
  'validation_failed',
  'over_email_send_rate_limit',
  'over_request_rate_limit',
]);

const EXPECTED_SIGNUP_ERROR_PATTERNS = [
  /user already registered/i,
  /already been registered/i,
  /already exists/i,
  /password should be at least/i,
  /unable to validate email address/i,
  /email rate limit exceeded/i,
  /for security purposes, you can only request this after/i,
];

/**
 * Classify Supabase employer signup errors so expected user-validation outcomes
 * (duplicate email, weak password, rate limits) stay out of production bug logs
 * while unexpected infrastructure or schema failures continue to report.
 */
export function classifyEmployerSignupError(error) {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : String(error?.message || error?.error_description || '');
  const code = String(error?.code || '').toLowerCase();

  const isAlreadyRegistered =
    code === 'user_already_exists' ||
    code === 'email_exists' ||
    /user already registered|already been registered|already exists/i.test(message);

  const isExpectedUserError =
    isAlreadyRegistered ||
    EXPECTED_SIGNUP_ERROR_CODES.has(code) ||
    EXPECTED_SIGNUP_ERROR_PATTERNS.some((pattern) => pattern.test(message));

  if (isAlreadyRegistered) {
    return {
      isExpectedUserError: true,
      isAlreadyRegistered: true,
      displayMessage:
        'An account with this email already exists. Please sign in to your employer account or reset your password.',
    };
  }

  return {
    isExpectedUserError,
    isAlreadyRegistered: false,
    displayMessage: message.trim() || 'Could not create account.',
  };
}
