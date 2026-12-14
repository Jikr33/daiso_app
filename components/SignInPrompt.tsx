import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '@/components/PrimaryButton';
import { useLanguage } from '@/lib/i18n';
import { colors, fonts, radius, spacing } from '@/constants/theme';

export function SignInPrompt() {
  const router = useRouter();
  const { t } = useLanguage();

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{t('prompt_title')}</Text>
      <Text style={styles.body}>{t('prompt_body')}</Text>
      <PrimaryButton label={t('account_login')} onPress={() => router.push('/login')} />
      <PrimaryButton label={t('account_signup')} onPress={() => router.push('/signup')} variant="outline" />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutral200,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 18,
    color: colors.neutral900,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.neutral500,
  },
});
