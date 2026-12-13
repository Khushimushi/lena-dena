// Client-side checks that mirror the server's zod rules.
// They give instant feedback; the server still validates everything,
// because anyone can call the API directly.

const EMAIL_RE = /^\S+@\S+\.\S+$/;

export function validatePassword(password) {
  if (!password || password.length < 8) return 'Password must be at least 8 characters';
  // bcrypt only uses the first 72 bytes; accented letters/emoji take 2-4 bytes each.
  if (new TextEncoder().encode(password).length > 72) {
    return 'Password must be at most 72 bytes (fewer if you use accents or emoji)';
  }
  if (!/[A-Za-z]/.test(password)) return 'Password must contain a letter';
  if (!/\d/.test(password)) return 'Password must contain a number';
  return '';
}

export function validateLogin({ email, password }) {
  const errors = {};
  if (!EMAIL_RE.test(email || '')) errors.email = 'Email is not valid';
  if (!password) errors.password = 'Password is required';
  return errors;
}
