import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, shadows, spacing } from '@/constants/theme';

type CardTone = 'default' | 'muted' | 'tint' | 'accent';

const TONE_BACKGROUND: Record<CardTone, string> = {
  default: colors.surface,
  muted: colors.neutral50,
  tint: colors.primaryTint,
  accent: colors.accentTint,
};

type CardProps = {
  children: ReactNode;
  tone?: CardTone;
  padded?: boolean;
  elevated?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** One surface for every panel in the app: same radius, border, padding and
 * optional elevation. Keeps screens from drifting apart visually. */
export function Card({ children, tone = 'default', padded = true, elevated = false, style }: CardProps) {
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: TONE_BACKGROUND[tone] },
        padded && styles.padded,
        elevated && shadows.card,
        style,
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutral200,
    overflow: 'hidden',
  },
  padded: {
    padding: spacing.sm,
    gap: spacing.xs,
  },
});
