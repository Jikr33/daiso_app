export const colors = {
  primary: '#D61F26',
  primaryPressed: '#B3161C',
  primaryTint: '#FDECEC',
  secondary: '#1F2937',
  accent: '#F5A524',
  accentTint: '#FEF4E1',
  success: '#15803D',
  successTint: '#E7F6EC',
  warning: '#B45309',
  warningTint: '#FEF3C7',
  error: '#B91C1C',
  errorTint: '#FDECEC',
  white: '#FFFFFF',
  background: '#FAF8F6',
  surface: '#FFFFFF',
  neutral50: '#FAFAF9',
  neutral100: '#F5F5F4',
  neutral200: '#E7E5E4',
  neutral400: '#A8A29E',
  neutral500: '#57534E',
  neutral700: '#44403C',
  neutral900: '#1C1917',
};

export const spacing = {
  xs: 8,
  sm: 16,
  md: 24,
  lg: 32,
  xl: 48,
};

export const radius = {
  sm: 8,
  md: 16,
  lg: 24,
  pill: 999,
};

export const fonts = {
  regular: 'Manrope-Regular',
  medium: 'Manrope-Medium',
  semibold: 'Manrope-SemiBold',
  bold: 'Manrope-Bold',
  extrabold: 'Manrope-ExtraBold',
};

/** Shared text roles. Screens should compose these instead of re-declaring
 * font family, size and line height per file. */
export const typography = {
  eyebrow: {
    fontFamily: fonts.bold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  hero: {
    fontFamily: fonts.extrabold,
    fontSize: 34,
    lineHeight: 41,
  },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 28,
    lineHeight: 34,
  },
  heading: {
    fontFamily: fonts.bold,
    fontSize: 22,
    lineHeight: 28,
  },
  subheading: {
    fontFamily: fonts.bold,
    fontSize: 17,
    lineHeight: 23,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  bodyStrong: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    lineHeight: 21,
  },
  bodySmall: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    lineHeight: 20,
  },
  caption: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 16,
  },
  price: {
    fontFamily: fonts.bold,
    fontSize: 16,
    lineHeight: 22,
  },
  priceLarge: {
    fontFamily: fonts.extrabold,
    fontSize: 22,
    lineHeight: 28,
  },
} as const;

/** Semantic colors so screens do not reach into raw neutrals for meaning. */
export const semantic = {
  textPrimary: colors.neutral900,
  textSecondary: colors.neutral500,
  textMuted: colors.neutral400,
  textInverse: colors.white,
  border: colors.neutral200,
  borderStrong: colors.neutral400,
  surface: colors.surface,
  surfaceMuted: colors.neutral50,
  focus: colors.primary,
  status: {
    awaiting_payment: { background: colors.warningTint, foreground: colors.warning },
    payment_reported: { background: '#E0E7FF', foreground: '#3730A3' },
    paid: { background: colors.successTint, foreground: colors.success },
    ready_for_pickup: { background: '#DBEAFE', foreground: '#1D4ED8' },
    out_for_delivery: { background: '#E0F2FE', foreground: '#0369A1' },
    completed: { background: colors.successTint, foreground: colors.success },
    cancelled: { background: colors.errorTint, foreground: colors.error },
    other: { background: colors.neutral100, foreground: colors.neutral700 },
  },
} as const;

/** Elevation presets. Web maps these to box shadows, native to elevation. */
export const shadows = {
  card: {
    shadowColor: colors.neutral900,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  raised: {
    shadowColor: colors.neutral900,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 6,
  },
} as const;
