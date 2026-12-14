import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius } from '@/constants/theme';
import type { Category } from '@/lib/types';

const CATEGORY_MARKS: Record<Category, string> = {
  kitchen: 'K',
  stationery: 'S',
  beauty: 'B',
  home: 'H',
  toys: 'T',
};

const CATEGORY_COLORS: Record<Category, string> = {
  kitchen: '#FDECEC',
  stationery: '#E8F0FE',
  beauty: '#F3E8FD',
  home: '#E7F6EC',
  toys: '#FEF4E1',
};

export function ProductPlaceholder({ category, compact = false }: { category: Category; compact?: boolean }) {
  return (
    <View style={[styles.container, compact && styles.compact, { backgroundColor: CATEGORY_COLORS[category] }]}>
      <View style={[styles.mark, compact && styles.compactMark]}>
        <Text style={[styles.markText, compact && styles.compactMarkText]}>{CATEGORY_MARKS[category]}</Text>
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
