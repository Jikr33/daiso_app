import { describe, expect, it } from 'vitest';
import {
  planSignupPostAuth,
  resolvePostAuthRedirect,
  signupDetailsFromForm,
  validateSignupForm,
} from '@/lib/signup-form';

const valid = {
  method: 'email' as const,
  name: ' Bat ',
  phone: '+976 9900 0000',
  email: 'user@example.com',
  password: 'secret1',
};

describe('validateSignupForm (DAISO-REWRITE-03)', () => {
  it('accepts a valid minimal form (name/phone/email/password)', () => {
    expect(validateSignupForm(valid)).toEqual({ ok: true });
  });

  it('rejects empty name with err_name_required', () => {
    expect(validateSignupForm({ ...valid, name: '   ' })).toEqual({
      ok: false,
      field: 'name',
      errorKey: 'err_name_required',
    });
  });

  it('rejects bad phone with auth_err_phone', () => {
    expect(validateSignupForm({ ...valid, phone: 'abc' })).toEqual({
      ok: false,
      field: 'phone',
      errorKey: 'auth_err_phone',
    });
  });

  it('requires a valid email when method is email', () => {
    expect(validateSignupForm({ ...valid, email: 'nope' })).toEqual({
      ok: false,
      field: 'email',
      errorKey: 'auth_err_email',
    });
  });

  it('allows empty optional email on the phone method but validates a filled one', () => {
    expect(validateSignupForm({ ...valid, method: 'phone', email: '' })).toEqual({ ok: true });
    expect(validateSignupForm({ ...valid, method: 'phone', email: 'bad' }) ).toEqual({
      ok: false,
      field: 'email',
      errorKey: 'auth_err_email',
    });
  });

  it('rejects short passwords with auth_err_password', () => {
    expect(validateSignupForm({ ...valid, password: '12345' })).toEqual({
      ok: false,
      field: 'password',
      errorKey: 'auth_err_password',
    });
    expect(validateSignupForm({ ...valid, password: '123456' })).toEqual({ ok: true });
  });
});

describe('planSignupPostAuth (auto-session decision)', () => {
  it('saves the profile when the server issued a session right after signup', () => {
    expect(planSignupPostAuth({ user: { id: 'u1' }, session: { access_token: 'x' } })).toEqual({
      saveProfile: true,
    });
  });

  it('does NOT block signup when confirmation is required (no session yet)', () => {
    // The old code returned auth_err_confirm here and stopped the flow.
    expect(planSignupPostAuth({ user: { id: 'u1' }, session: null })).toEqual({
      saveProfile: false,
    });
  });
});

describe('signupDetailsFromForm', () => {
  it('trims fields and drops an empty optional email', () => {
    expect(signupDetailsFromForm({ ...valid, email: '  ' })).toEqual({
      fullName: 'Bat',
      phone: '+976 9900 0000',
      contactEmail: null,
    });
  });
});

describe('resolvePostAuthRedirect', () => {
  it('keeps in-app routes', () => {
    expect(resolvePostAuthRedirect('/order/ABC')).toBe('/order/ABC');
    expect(resolvePostAuthRedirect('  /(tabs)/shop  ')).toBe('/(tabs)/shop');
  });

  it('falls back to the account tab for missing/unsafe values', () => {
    expect(resolvePostAuthRedirect(undefined)).toBe('/(tabs)/account');
    expect(resolvePostAuthRedirect('')).toBe('/(tabs)/account');
    expect(resolvePostAuthRedirect('https://evil.example')).toBe('/(tabs)/account');
    expect(resolvePostAuthRedirect('//evil.example')).toBe('/(tabs)/account');
    expect(resolvePostAuthRedirect(42)).toBe('/(tabs)/account');
  });
});
