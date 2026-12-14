import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing } from '@/constants/theme';

type QuantityStepperProps = {
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  label: string;
};

export function QuantityStepper({ value, min = 1, max = 99, onChange, label }: QuantityStepperProps) {
  return (
    <View style={styles.wrap} accessibilityRole="adjustable" accessibilityLabel={label}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="-"
        disabled={value <= min}
        onPress={() => onChange(value - 1)}
        style={({ hovered, pressed }: { pressed: boolean; hovered?: boolean }) => [styles.button, hovered && styles.buttonHovered, pressed && styles.buttonPressed, value <= min && styles.buttonDisabled]}>
        <Text style={styles.buttonText}>-</Text>
      </Pressable>
      <Text style={styles.value}>{value}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="+"
        disabled={value >= max}
        onPress={() => onChange(value + 1)}
        style={({ hovered, pressed }: { pressed: boolean; hovered?: boolean }) => [styles.button, hovered && styles.buttonHovered, pressed && styles.buttonPressed, value >= max && styles.buttonDisabled]}>
        <Text style={styles.buttonText}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.neutral200,
    backgroundColor: colors.white,
    overflow: 'hidden',
  },
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    transitionDuration: '150ms',
    transitionProperty: ['background-color'],
  } as object,
  buttonHovered: {
    backgroundColor: colors.neutral100,
  },
  buttonPressed: {
    backgroundColor: colors.neutral200,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonText: {
    fontFamily: fonts.bold,
    fontSize: 20,
    color: colors.neutral900,
  },
  value: {
    minWidth: spacing.md,
    textAlign: 'center',
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.neutral900,
  },
});
