import { StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '@/components/PrimaryButton';
import { useLanguage } from '@/lib/i18n';
import { colors, fonts, spacing } from '@/constants/theme';

type ErrorStateProps = {
  message: string;
  onRetry: () => void;
};

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  const { t } = useLanguage();

  return (
    <View style={styles.wrap}>
      <Text style={styles.message}>{message}</Text>
      <View style={styles.button}>
        <PrimaryButton label={t('retry')} onPress={onRetry} variant="outline" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  message: {
    fontFamily: fonts.medium,
    fontSize: 16,
    color: colors.error,
    textAlign: 'center',
  },
  button: {
    minWidth: 180,
  },
});
