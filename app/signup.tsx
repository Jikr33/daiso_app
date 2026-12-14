import { useState } from 'react';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Field } from '@/components/Field';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SegmentedControl } from '@/components/SegmentedControl';
import { TextLink } from '@/components/TextLink';
import { BackLink, ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { useAuth, signInWithGoogle, signUpWithEmail, signUpWithPhone } from '@/lib/auth';
import { useLanguage, type TranslationKey } from '@/lib/i18n';
import { colors, radius, spacing, typography } from '@/constants/theme';

type Method = 'phone' | 'email';

const PHONE_PATTERN = /^\+?[0-9 -]{6,20}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignupScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const { refreshProfile } = useAuth();
  const [method, setMethod] = useState<Method>('phone');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<TranslationKey | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setError(null);
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();
    if (trimmedName.length === 0) return setError('err_name_required');
    if (!PHONE_PATTERN.test(trimmedPhone)) return setError('err_phone_required');
    if (method === 'email' && !EMAIL_PATTERN.test(trimmedEmail)) return setError('auth_err_email');
    if (method === 'phone' && trimmedEmail.length > 0 && !EMAIL_PATTERN.test(trimmedEmail)) {
      return setError('auth_err_email');
    }
    if (password.length < 6) return setError('auth_err_password');

    const details = {
      fullName: trimmedName,
      phone: trimmedPhone,
      contactEmail: trimmedEmail.length > 0 ? trimmedEmail : null,
    };

    setSubmitting(true);
    const result =
      method === 'phone'
        ? await signUpWithPhone(details, password)
        : await signUpWithEmail(trimmedEmail, details, password);
    if (result.error) {
      setSubmitting(false);
      return setError(result.error);
    }
    await refreshProfile();
    setSubmitting(false);
    router.replace('/(tabs)/account');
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
        <ScreenTitle title={t('signup_title')} subtitle={t('signup_subtitle')} />

        <View style={styles.card}>
          <SegmentedControl<Method>
            options={[
              { value: 'phone', label: t('auth_method_phone') },
              { value: 'email', label: t('auth_method_email') },
            ]}
            value={method}
            onChange={setMethod}
          />
          <Field label={t('checkout_name')} value={name} onChangeText={setName} />
          <Field
            label={t('auth_phone_label')}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="+976 9900 0000"
            hint={t('auth_phone_hint')}
          />
          <Field
            label={method === 'email' ? t('auth_email_label') : t('auth_email_optional')}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            placeholder="you@example.com"
            hint={method === 'phone' ? t('auth_email_hint') : undefined}
          />
          <Field label={t('auth_new_password')} value={password} onChangeText={setPassword} hint={t('auth_password_hint')} secureTextEntry />
          {error ? <Text style={styles.error}>{t(error)}</Text> : null}
          <PrimaryButton
            label={submitting ? t('auth_creating') : t('auth_signup_button')}
            onPress={submit}
            loading={submitting}
          />
        </View>

        <View style={styles.card}>
          <PrimaryButton label={t('auth_google')} onPress={continueWithGoogle} variant="outline" />
          <Text style={styles.note}>{t('auth_google_note')}</Text>
        </View>

        <TextLink label={t('auth_have_account')} onPress={() => router.replace('/login')} />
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
