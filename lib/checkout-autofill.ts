import type { Profile } from '@/lib/types';

export type ContactFields = {
  name: string;
  phone: string;
};

/**
 * Contact autofill for checkout (DAISO-REWRITE-04-CONTACT-AUTOFILL).
 *
 * Profile is the source of truth for a signed-in user's contact details, but
 * it often arrives after the first render (auth loads async). We only fill a
 * field when the user has not typed into it yet (current value is empty) so a
 * late profile load never overwrites real input or a restored draft.
 */
export function contactAutofillFromProfile(
  profile: Pick<Profile, 'full_name' | 'phone' | 'contact_email'> | null | undefined,
): ContactFields | null {
  if (!profile) return null;
  const name = profile.full_name?.trim() ?? '';
  const phone = profile.phone?.trim() ?? '';
  if (name.length === 0 && phone.length === 0) return null;
  return { name, phone };
}

/** Merge autofill into current fields without overwriting non-empty values. */
export function mergeContactAutofill(
  current: ContactFields,
  autofill: ContactFields | null,
): ContactFields {
  if (!autofill) return current;
  return {
    name: current.name.trim().length > 0 ? current.name : autofill.name,
    phone: current.phone.trim().length > 0 ? current.phone : autofill.phone,
  };
}
