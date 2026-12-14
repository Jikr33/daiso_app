import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';
import { PrimaryButton } from '@/components/PrimaryButton';
import { BackLink, ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { useLanguage, type TranslationKey } from '@/lib/i18n';
import { colors, fonts, radius, spacing } from '@/constants/theme';

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;

export default function VerifyPhoneScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const [code, setCode] = useState('');
  const [error, setError] = useState<TranslationKey | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const [verifying, setVerifying] = useState(false);
  const inputRef = useRef<TextInputInstance>(null);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const resend = () => {
    setSecondsLeft(RESEND_SECONDS);
    setError(null);
  };

  const verify = async () => {
    if (code.length !== CODE_LENGTH) {
      setError('verify_err_length');
      return;
    }
    setVerifying(true);
    await new Promise((resolve) => setTimeout(resolve, 800));
    setVerifying(false);
    setError('verify_err_code');
  };

  return (
    <View style={styles.screen}>
      <TopBar />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <BackLink label={t('back')} onPress={() => router.back()} />
          <ScreenTitle title={t('verify_title')} subtitle={t('verify_subtitle')} />

          <View style={styles.card}>
            <Text style={styles.body}>{t('verify_body')}</Text>
            <Text style={styles.note}>{t('verify_not_connected')}</Text>
            <Text
              style={styles.codeInput}
              onPress={() => inputRef.current?.focus()}
              accessibilityElementsHidden>
              {code.padEnd(CODE_LENGTH, '·')}
            </Text>
            <TextInput
              ref={inputRef}
              value={code}
              onChangeText={(value) => {
                setError(null);
                setCode(value.replace(/\D/g, '').slice(0, CODE_LENGTH));
              }}
              keyboardType="number-pad"
              style={styles.hiddenInput}
              maxLength={CODE_LENGTH}
            />
            {error ? <Text style={styles.error}>{t(error)}</Text> : null}
            <PrimaryButton
              label={verifying ? t('verify_checking') : t('verify_button')}
              onPress={verify}
              loading={verifying}
              disabled={code.length !== CODE_LENGTH}
            />
            {secondsLeft > 0 ? (
              <Text style={styles.note}>{`${t('verify_resend_wait')} ${secondsLeft}s`}</Text>
            ) : (
              <PrimaryButton label={t('verify_resend')} onPress={resend} variant="outline" />
            )}
          </View>
        </View>
      </ScrollView>
    </View>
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
  body: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.neutral700,
  },
  note: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.neutral500,
  },
  codeInput: {
    fontFamily: fonts.extrabold,
    fontSize: 30,
    letterSpacing: 10,
    color: colors.neutral900,
    textAlign: 'center',
    paddingVertical: spacing.xs,
  },
  hiddenInput: {
    height: 0,
    opacity: 0,
  },
  error: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.error,
  },
});
