export function formatMnt(amount: number): string {
  return `₮${amount.toLocaleString('en-US')}`;
}

export function formatDate(iso: string, locale: 'en' | 'mn'): string {
  return new Date(iso).toLocaleDateString(locale === 'mn' ? 'mn-MN' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
