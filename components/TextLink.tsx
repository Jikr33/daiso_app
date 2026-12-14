import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, fonts } from '@/constants/theme';

export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={styles.link}>
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: {
    alignSelf: 'center',
    paddingVertical: 4,
  },
  text: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.primary,
  },
});
