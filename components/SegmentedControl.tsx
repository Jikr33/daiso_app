import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { colors, fonts, radius, spacing } from '@/constants/theme';

type SegmentedControlProps<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

export function SegmentedControl<T extends string>({ options, value, onChange }: SegmentedControlProps<T>) {
  const { width } = useWindowDimensions();
  const compact = width < 400;

  return (
    <View style={styles.track} accessibilityRole="radiogroup">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [
              styles.segment,
              compact && styles.segmentCompact,
              selected && styles.segmentSelected,
              hovered && !selected && styles.segmentHovered,
            ]}>
            <Text style={[styles.label, compact && styles.labelCompact, selected && styles.labelSelected]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: colors.neutral100,
    borderRadius: radius.pill,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    transitionDuration: '200ms',
    transitionProperty: ['background-color'],
  } as object,
  segmentSelected: {
    backgroundColor: colors.white,
    shadowColor: colors.neutral900,
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  segmentCompact: {
    minHeight: 36,
  },
  segmentHovered: {
    backgroundColor: colors.neutral200,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.neutral500,
  },
  labelSelected: {
    color: colors.neutral900,
  },
  labelCompact: {
    fontSize: 13,
  },
});
