/**
 * Signup form logic (DAISO-REWRITE-03-SIGNUP-AUTO-LOGIN-FIELDS).
 *
 * Pure functions only so validation and the post-signup session decision are
 * unit-testable without React Native or the Supabase client.
 */

export type SignupMethod = 'phone' | 'email';

export type SignupFormInput = {
  method: SignupMethod;
  name: string;
  phone: string;
  email: string;
  password: string;
};

export type SignupFieldErrorKey =
  | 'err_name_required'
  | 'auth_err_phone'
  | 'auth_err_email'
  | 'auth_err_password';

export type SignupValidation =
  | { ok: true }
  | { ok: false; field: 'name' | 'phone' | 'email' | 'password'; errorKey: SignupFieldErrorKey };

export const PHONE_PATTERN = /^\+?[0-9 -]{6,20}$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSignupForm(input: SignupFormInput): SignupValidation {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const email = input.email.trim();
  if (name.length === 0) {
    return { ok: false, field: 'name', errorKey: 'err_name_required' };
  }
  if (!PHONE_PATTERN.test(phone)) {
    return { ok: false, field: 'phone', errorKey: 'auth_err_phone' };
  }
  const emailRequired = input.method === 'email' || email.length > 0;
  if (emailRequired && !EMAIL_PATTERN.test(email)) {
    return { ok: false, field: 'email', errorKey: 'auth_err_email' };
  }
  if (input.password.length < 6) {
    return { ok: false, field: 'password', errorKey: 'auth_err_password' };
  }
  return { ok: true };
}

export type SignupDetails = {
  fullName: string;
  phone: string;
  contactEmail: string | null;
};

export function signupDetailsFromForm(input: SignupFormInput): SignupDetails {
  return {
    fullName: input.name.trim(),
    phone: input.phone.trim(),
    contactEmail: input.email.trim().length > 0 ? input.email.trim() : null,
  };
}

/**
 * Post-signup session decision. Supabase signUp returns `session` when the
 * project allows immediate login (confirmation disabled/optional) and `null`
 * when confirmation is required by policy. Neither case blocks signup: with a
 * session we save the profile row under the authenticated user; without one
 * the user still proceeds (profile heals after later confirmation + sign-in).
 */
export function planSignupPostAuth(data: {
  user: unknown;
  session: unknown;
}): { saveProfile: boolean } {
  return { saveProfile: !!data.session && !!data.user };
}

/**
 * Whitelist for the post-login redirect. Only in-app routes are allowed:
 * the value must start with a single '/' and must not be protocol-like.
 */
export function resolvePostAuthRedirect(redirect: unknown): string {
  if (typeof redirect !== 'string') return '/(tabs)/account';
  const value = redirect.trim();
  if (value.length === 0 || value.length > 128) return '/(tabs)/account';
  if (!value.startsWith('/') || value.startsWith('//')) return '/(tabs)/account';
  return value;
}
