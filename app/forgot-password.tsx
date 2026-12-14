import { useState } from 'react';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Field } from '@/components/Field';
import { PrimaryButton } from '@/components/PrimaryButton';
import { BackLink, ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { sendPasswordReset, setNewPassword, useAuth } from '@/lib/auth';
import { useLanguage, type TranslationKey } from '@/lib/i18n';
import { colors, fonts, radius, spacing } from '@/constants/theme';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const { recovering, setRecovering } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<TranslationKey | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const sendEmail = async () => {
    setError(null);
    if (!EMAIL_PATTERN.test(email.trim())) return setError('auth_err_email');
    setSubmitting(true);
    const result = await sendPasswordReset(email.trim());
    setSubmitting(false);
    if (result.error) return setError(result.error);
    setSent(true);
  };

  const savePassword = async () => {
    setError(null);
    if (password.length < 6) return setError('auth_err_password');
    setSubmitting(true);
    const result = await setNewPassword(password);
    setSubmitting(false);
    if (result.error) return setError(result.error);
    setRecovering(false);
    router.replace('/(tabs)/account');
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <TopBar />
      <View style={styles.section}>
        <BackLink label={t('back')} onPress={() => router.back()} />
        {recovering ? (
          <>
            <ScreenTitle title={t('auth_reset_title')} subtitle={t('auth_reset_subtitle')} />
            <View style={styles.card}>
              <Field label={t('auth_new_password')} value={password} onChangeText={setPassword} hint={t('auth_password_hint')} secureTextEntry />
              {error ? <Text style={styles.error}>{t(error)}</Text> : null}
              <PrimaryButton label={t('auth_reset_save')} onPress={savePassword} loading={submitting} />
            </View>
          </>
        ) : sent ? (
          <View style={styles.card}>
            <ScreenTitle title={t('auth_reset_sent')} />
            <Text style={styles.body}>{t('auth_reset_sent_body')}</Text>
          </View>
        ) : (
          <>
            <ScreenTitle title={t('auth_forgot_title')} subtitle={t('auth_forgot_subtitle')} />
            <View style={styles.card}>
              <Field
                label={t('auth_email_label')}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                placeholder="you@example.com"
              />
              {error ? <Text style={styles.error}>{t(error)}</Text> : null}
              <PrimaryButton label={t('auth_forgot_send')} onPress={sendEmail} loading={submitting} />
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingBottom: spacing.xl,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
    gap: spacing.md,
  },
  section: {
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutral200,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  error: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.error,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.neutral700,
  },
});
