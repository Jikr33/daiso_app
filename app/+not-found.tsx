import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '@/components/PrimaryButton';
import { TopBar } from '@/components/ScreenHeader';
import { useLanguage } from '@/lib/i18n';
import { colors, fonts, spacing } from '@/constants/theme';

export default function NotFoundScreen() {
  const router = useRouter();
  const { t } = useLanguage();

  return (
    <View style={styles.screen}>
      <TopBar />
      <View style={styles.container}>
        <Text style={styles.title}>{t('notfound_title')}</Text>
        <Text style={styles.body}>{t('notfound_body')}</Text>
        <View style={styles.action}>
          <PrimaryButton label={t('notfound_home')} onPress={() => router.replace('/')} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
    gap: spacing.xs,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 22,
    color: colors.neutral900,
    textAlign: 'center',
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.neutral500,
    textAlign: 'center',
  },
  action: {
    marginTop: spacing.sm,
    minWidth: 220,
  },
});
