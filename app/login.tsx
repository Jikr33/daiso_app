import { useState } from 'react';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Field } from '@/components/Field';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SegmentedControl } from '@/components/SegmentedControl';
import { TextLink } from '@/components/TextLink';
import { BackLink, ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { signInWithEmail, signInWithGoogle, signInWithPhone } from '@/lib/auth';
import { resolvePostAuthRedirect } from '@/lib/signup-form';
import { useLanguage, type TranslationKey } from '@/lib/i18n';
import { colors, radius, spacing, typography } from '@/constants/theme';

type Method = 'phone' | 'email';

const PHONE_PATTERN = /^\+?[0-9 -]{6,20}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const router = useRouter();
  // Optional ?redirect=/path returns the user to the page they came from.
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const { t } = useLanguage();
  const [method, setMethod] = useState<Method>('phone');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<TranslationKey | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setError(null);
    const value = identifier.trim();
    if (method === 'phone' && !PHONE_PATTERN.test(value)) return setError('auth_err_phone');
    if (method === 'email' && !EMAIL_PATTERN.test(value)) return setError('auth_err_email');
    if (password.length < 6) return setError('auth_err_password');

    setSubmitting(true);
    const result =
      method === 'phone' ? await signInWithPhone(value, password) : await signInWithEmail(value, password);
    setSubmitting(false);
    if (result.error) return setError(result.error);
    router.replace(resolvePostAuthRedirect(redirect) as Parameters<typeof router.replace>[0]);
  };

  const continueWithGoogle = async () => {
    setError(null);
    const result = await signInWithGoogle();
    if (result.error) setError(result.error);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <TopBar />
      <View style={styles.section}>
        <BackLink label={t('back')} onPress={() => router.back()} />
        <ScreenTitle title={t('login_title')} subtitle={t('login_subtitle')} />

        <View style={styles.card}>
          <SegmentedControl<Method>
            options={[
              { value: 'phone', label: t('auth_method_phone') },
              { value: 'email', label: t('auth_method_email') },
            ]}
            value={method}
            onChange={setMethod}
          />
          <Field
            label={method === 'phone' ? t('auth_phone_label') : t('auth_email_label')}
            value={identifier}
            onChangeText={setIdentifier}
            keyboardType={method === 'phone' ? 'phone-pad' : 'email-address'}
            placeholder={method === 'phone' ? '+976 9900 0000' : 'you@example.com'}
          />
          <Field
            label={t('auth_password')}
            value={password}
            onChangeText={setPassword}
            placeholder="••••••"
            secureTextEntry
          />
          {error ? <Text style={styles.error}>{t(error)}</Text> : null}
          <PrimaryButton
            label={submitting ? t('auth_signing_in') : t('auth_login_button')}
            onPress={submit}
            loading={submitting}
          />
          <TextLink label={t('auth_forgot_link')} onPress={() => router.push('/forgot-password')} />
        </View>

        <View style={styles.card}>
          <PrimaryButton label={t('auth_google')} onPress={continueWithGoogle} variant="outline" />
          <Text style={styles.note}>{t('auth_google_note')}</Text>
        </View>

        <TextLink label={t('auth_no_account')} onPress={() => router.replace('/signup')} />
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
    ...typography.label,
    color: colors.error,
  },
  note: {
    ...typography.bodySmall,
    color: colors.neutral500,
  },
});
