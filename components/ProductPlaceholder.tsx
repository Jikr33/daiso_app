import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius } from '@/constants/theme';

const CODE_MARKS: Record<string, string> = {
  A: 'A',
  B: 'B',
  C: 'C',
  D: 'D',
  E: 'E',
  F: 'F',
  G: 'G',
  H: 'H',
  I: 'I',
  NEW: 'N',
};

const CODE_COLORS: Record<string, string> = {
  A: '#E8F0FE',
  B: '#FEF4E1',
  C: '#F3E8FD',
  D: '#FDECEC',
  E: '#E7F6EC',
  F: '#FFF3E0',
  G: '#E0F7FA',
  H: '#F1E8E4',
  I: '#FFF8E1',
  NEW: '#FFE4E6',
};

const DEFAULT_COLOR = '#F5F5F4';

export function ProductPlaceholder({
  category,
  compact = false,
}: {
  category?: string | null;
  compact?: boolean;
}) {
  const code = category ?? '';
  const mark = CODE_MARKS[code] ?? (code ? code.slice(0, 1) : 'D');
  const tint = CODE_COLORS[code] ?? DEFAULT_COLOR;
  return (
    <View style={[styles.container, compact && styles.compact, { backgroundColor: tint }]}>
      <View style={[styles.mark, compact && styles.compactMark]}>
        <Text style={[styles.markText, compact && styles.compactMarkText]}>{mark}</Text>
      </View>
      <Text style={[styles.wordmark, compact && styles.compactWordmark]}>DAISO</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: '100%',
    minHeight: 96,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  compact: {
    minHeight: 0,
    borderRadius: radius.sm,
    gap: 4,
  },
  mark: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactMark: {
    width: 34,
    height: 34,
  },
  markText: {
    fontFamily: fonts.extrabold,
    fontSize: 28,
    color: colors.primary,
  },
  compactMarkText: {
    fontSize: 16,
  },
  wordmark: {
    fontFamily: fonts.extrabold,
    fontSize: 13,
    letterSpacing: 2,
    color: colors.neutral900,
  },
  compactWordmark: {
    fontSize: 8,
    letterSpacing: 1,
  },
});
