import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { CATEGORY_CODES, categoryLabel } from '@/lib/catalog';
import { useLanguage } from '@/lib/i18n';
import { colors, radius, spacing, typography } from '@/constants/theme';

export type CategoryFilter = string | 'all';

const OPTIONS: CategoryFilter[] = ['all', ...CATEGORY_CODES];

type CategoryChipsProps = {
  value: CategoryFilter;
  onChange: (value: CategoryFilter) => void;
};

export function CategoryChips({ value, onChange }: CategoryChipsProps) {
  const { t, language } = useLanguage();

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {OPTIONS.map((option) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option)}
            style={({ hovered, pressed, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [
              styles.chip,
              selected && styles.chipSelected,
              hovered && !selected && styles.chipHovered,
              focused && styles.chipFocused,
              pressed && styles.chipPressed,
            ]}>
            <Text style={[styles.label, selected && styles.labelSelected]}>
              {option === 'all' ? t('cat_all') : categoryLabel(option, language)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing.xs,
    paddingVertical: 4,
  },
  chip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.neutral200,
    transitionDuration: '200ms',
    transitionProperty: ['background-color', 'border-color'],
  } as object,
  chipSelected: {
    backgroundColor: colors.neutral900,
    borderColor: colors.neutral900,
  },
  chipHovered: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryTint,
  },
  chipFocused: {
    borderColor: colors.neutral900,
    borderWidth: 2,
  },
  chipPressed: {
    transform: [{ scale: 0.97 }],
  },
  label: {
    ...typography.bodyStrong,
    color: colors.neutral900,
  },
  labelSelected: {
    color: colors.white,
  },
});
