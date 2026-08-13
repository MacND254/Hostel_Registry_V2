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

export function validatePassword(password: string, label = 'Password') {
  const errors: string[] = [];

  if (!password) {
    return { valid: false, errors: [`${label} is required.`] };
  }

  if (password.length < PASSWORD_MIN_LENGTH) {
    errors.push(`${label} must be at least ${PASSWORD_MIN_LENGTH} characters.`);
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    errors.push(`${label} must be no more than ${PASSWORD_MAX_LENGTH} characters.`);
  }
  if (!/[A-Z]/.test(password)) {
    errors.push(`${label} must include at least one uppercase letter.`);
  }
  if (!/[a-z]/.test(password)) {
    errors.push(`${label} must include at least one lowercase letter.`);
  }
  if (!/[0-9]/.test(password)) {
    errors.push(`${label} must include at least one number.`);
  }
  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(password)) {
    errors.push(`${label} must include at least one special character.`);
  }
  if (/\s/.test(password)) {
    errors.push(`${label} must not contain spaces.`);
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    errors.push(`${label} is too common. Choose a stronger password.`);
  }

  return { valid: errors.length === 0, errors };
}

export function getPasswordStrength(password: string): 'weak' | 'fair' | 'strong' {
  if (!password) return 'weak';
  const checks = [
    password.length >= PASSWORD_MIN_LENGTH,
    /[A-Z]/.test(password),
    /[a-z]/.test(password),
    /[0-9]/.test(password),
    /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(password),
    !COMMON_PASSWORDS.has(password.toLowerCase()),
  ];
  const score = checks.filter(Boolean).length;
  if (score >= 6) return 'strong';
  if (score >= 4) return 'fair';
  return 'weak';
}
