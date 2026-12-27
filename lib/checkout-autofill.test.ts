import { describe, expect, it } from 'vitest';
import { contactAutofillFromProfile, mergeContactAutofill } from '@/lib/checkout-autofill';

describe('contactAutofillFromProfile (DAISO-REWRITE-04)', () => {
  it('returns name and phone from a signed-in profile', () => {
    expect(
      contactAutofillFromProfile({ full_name: 'Jane Doe', phone: '+97699000000', contact_email: 'j@x.mn' }),
    ).toEqual({ name: 'Jane Doe', phone: '+97699000000' });
  });

  it('returns null when there is no profile or no usable contact fields', () => {
    expect(contactAutofillFromProfile(null)).toBeNull();
    expect(contactAutofillFromProfile(undefined)).toBeNull();
    expect(contactAutofillFromProfile({ full_name: '  ', phone: null, contact_email: null })).toBeNull();
  });

  it('keeps a usable name even when phone is missing', () => {
    expect(contactAutofillFromProfile({ full_name: 'Jane', phone: null, contact_email: null })).toEqual({
      name: 'Jane',
      phone: '',
    });
  });
});

describe('mergeContactAutofill', () => {
  it('fills empty fields but never overwrites user-entered values', () => {
    expect(
      mergeContactAutofill({ name: '', phone: '' }, { name: 'Jane', phone: '+97699000000' }),
    ).toEqual({ name: 'Jane', phone: '+97699000000' });
    expect(
      mergeContactAutofill({ name: 'Typed', phone: '' }, { name: 'Jane', phone: '+97699000000' }),
    ).toEqual({ name: 'Typed', phone: '+97699000000' });
    expect(
      mergeContactAutofill({ name: 'Typed', phone: '+97611112222' }, { name: 'Jane', phone: '+97699000000' }),
    ).toEqual({ name: 'Typed', phone: '+97611112222' });
  });

  it('is a no-op when there is no autofill source', () => {
    const current = { name: '', phone: '' };
    expect(mergeContactAutofill(current, null)).toBe(current);
  });
});
