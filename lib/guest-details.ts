import { readJson, removeKey, writeJson } from '@/lib/storage';
import type { Fulfillment, FreightType } from '@/lib/types';

const GUEST_DETAILS_KEY = 'daisomall.guestDetails';

export type GuestDetails = {
  name: string;
  phone: string;
  fulfillment: Fulfillment;
  pickupStore: string;
  address: string;
  freightType: FreightType | null;
};

export function getGuestDetails(): GuestDetails | null {
  return readJson<GuestDetails | null>(GUEST_DETAILS_KEY, null);
}

export function saveGuestDetails(details: GuestDetails): void {
  writeJson(GUEST_DETAILS_KEY, details);
}

export function clearGuestDetails(): void {
  removeKey(GUEST_DETAILS_KEY);
}
