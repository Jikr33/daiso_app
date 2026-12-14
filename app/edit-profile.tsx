import { useState } from 'react';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Field } from '@/components/Field';
import { PrimaryButton } from '@/components/PrimaryButton';
import { BackLink, ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { useAuth } from '@/lib/auth';
import { saveProfile } from '@/lib/api';
import { useLanguage, type TranslationKey } from '@/lib/i18n';
import { colors, fonts, radius, spacing } from '@/constants/theme';

const PHONE_PATTERN = /^\+?[0-9 -]{6,20}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function EditProfileScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const { user, profile, refreshProfile } = useAuth();
  const [name, setName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [email, setEmail] = useState(profile?.contact_email ?? '');
  const [error, setError] = useState<TranslationKey | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setError(null);
    setSaved(false);
    if (!user) return;
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();
    if (trimmedName.length === 0) return setError('err_name_required');
    if (!PHONE_PATTERN.test(trimmedPhone)) return setError('err_phone_required');
    if (trimmedEmail.length > 0 && !EMAIL_PATTERN.test(trimmedEmail)) return setError('auth_err_email');

    setSaving(true);
    const result = await saveProfile({
      id: user.id,
      fullName: trimmedName,
      phone: trimmedPhone,
      contactEmail: trimmedEmail.length > 0 ? trimmedEmail : null,
    });
    await refreshProfile();
    setSaving(false);
    if (result.error) return setError('auth_err_generic');
    setSaved(true);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <TopBar />
      <View style={styles.section}>
        <BackLink label={t('back')} onPress={() => router.back()} />
        <ScreenTitle title={t('edit_title')} subtitle={t('edit_subtitle')} />

        <View style={styles.card}>
          <Field label={t('checkout_name')} value={name} onChangeText={setName} />
          <Field
            label={t('auth_phone_label')}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="+976 9900 0000"
          />
          <Field
            label={t('auth_email_optional')}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            placeholder="you@example.com"
          />
          {error ? <Text style={styles.error}>{t(error)}</Text> : null}
          {saved ? <Text style={styles.savedNote}>{t('edit_saved')}</Text> : null}
          <PrimaryButton label={saving ? t('auth_saving') : t('edit_save')} onPress={submit} loading={saving} />
        </View>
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
  savedNote: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.success,
  },
});
