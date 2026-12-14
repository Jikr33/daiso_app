import type { TranslationKey } from '@/lib/i18n';

const STATUS_KEYS: Record<string, TranslationKey> = {
  awaiting_payment: 'status_awaiting_payment',
  payment_reported: 'status_payment_reported',
  paid: 'status_paid',
  ready_for_pickup: 'status_ready',
  out_for_delivery: 'status_out_for_delivery',
  completed: 'status_completed',
  cancelled: 'status_cancelled',
};

export function statusTranslationKey(status: string): TranslationKey {
  return STATUS_KEYS[status] ?? 'status_other';
}
