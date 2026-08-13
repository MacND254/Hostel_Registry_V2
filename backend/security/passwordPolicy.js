export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

const COMMON_PASSWORDS = new Set([
  'password',
  'password1',
  'password123',
  'admin123',
  'student123',
  '12345678',
  '123456789',
  'qwerty123',
  'letmein',
  'welcome1',
  'hostel123',
  'warden123',
  'manager123',
]);

export function getPasswordRequirements() {
  return {
    minLength: PASSWORD_MIN_LENGTH,
    maxLength: PASSWORD_MAX_LENGTH,
    rules: [
      `At least ${PASSWORD_MIN_LENGTH} characters`,
      'At least one uppercase letter (A–Z)',
      'At least one lowercase letter (a–z)',
      'At least one number (0–9)',
      'At least one special character (!@#$%^&* etc.)',
      'No spaces',
      'Not a commonly used password',
    ],
  };
}

export function validatePassword(password, { label = 'Password' } = {}) {
  const errors = [];

  if (password === undefined || password === null || typeof password !== 'string') {
    return { valid: false, errors: [`${label} is required.`] };
  }

  const value = password;

  if (value.length < PASSWORD_MIN_LENGTH) {
    errors.push(`${label} must be at least ${PASSWORD_MIN_LENGTH} characters.`);
  }
  if (value.length > PASSWORD_MAX_LENGTH) {
    errors.push(`${label} must be no more than ${PASSWORD_MAX_LENGTH} characters.`);
  }
  if (!/[A-Z]/.test(value)) {
    errors.push(`${label} must include at least one uppercase letter.`);
  }
  if (!/[a-z]/.test(value)) {
    errors.push(`${label} must include at least one lowercase letter.`);
  }
  if (!/[0-9]/.test(value)) {
    errors.push(`${label} must include at least one number.`);
  }
  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(value)) {
    errors.push(`${label} must include at least one special character.`);
  }
  if (/\s/.test(value)) {
    errors.push(`${label} must not contain spaces.`);
  }
  if (COMMON_PASSWORDS.has(value.toLowerCase())) {
    errors.push(`${label} is too common. Choose a stronger password.`);
  }

  return { valid: errors.length === 0, errors };
}

export function assertPassword(password, options = {}) {
  const result = validatePassword(password, options);
  if (!result.valid) {
    const err = new Error(result.errors[0]);
    err.statusCode = 400;
    err.details = result.errors;
    throw err;
  }
}
