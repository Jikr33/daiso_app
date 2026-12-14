import { useState } from 'react';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Field } from '@/components/Field';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SegmentedControl } from '@/components/SegmentedControl';
import { BackLink, ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { submitSupportRequest } from '@/lib/api';
import { useLanguage, type TranslationKey } from '@/lib/i18n';
import { colors, radius, spacing, typography } from '@/constants/theme';

type RequestType = 'cancel' | 'return' | 'other';

const CHANNELS: { key: TranslationKey }[] = [
  { key: 'channel_kakao' },
  { key: 'channel_email' },
  { key: 'channel_facebook' },
  { key: 'channel_instagram' },
];

const FAQS: { q: TranslationKey; a: TranslationKey }[] = [
  { q: 'faq1_q', a: 'faq1_a' },
  { q: 'faq2_q', a: 'faq2_a' },
  { q: 'faq3_q', a: 'faq3_a' },
];

const PHONE_PATTERN = /^\+?[0-9 -]{6,20}$/;

export default function SupportScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const [requestType, setRequestType] = useState<RequestType>('cancel');
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<{ phone?: boolean; message?: boolean }>({});
  const [serverError, setServerError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    setServerError(false);
    const nextErrors = {
      phone: !PHONE_PATTERN.test(phone.trim()),
      message: message.trim().length === 0,
    };
    setErrors(nextErrors);
    if (nextErrors.phone || nextErrors.message) return;

    setSubmitting(true);
    const result = await submitSupportRequest({
      orderNumber: orderNumber.trim(),
      phone: phone.trim(),
      requestType,
      message: message.trim(),
    });
    setSubmitting(false);

    if (result.error) {
      setServerError(true);
      return;
    }
    setSent(true);
  };

  const resetForm = () => {
    setOrderNumber('');
    setMessage('');
    setSent(false);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <TopBar />
      <View style={styles.section}>
        <BackLink label={t('back')} onPress={() => router.back()} />
        <ScreenTitle title={t('support_title')} subtitle={t('support_subtitle')} />

        <Text style={styles.heading}>{t('support_channels')}</Text>
        <View style={styles.channels}>
          {CHANNELS.map((channel) => (
            <View key={channel.key} style={styles.channel}>
              <Text style={styles.channelName}>{t(channel.key)}</Text>
              <Text style={styles.channelPending}>{t('channel_pending')}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.heading}>{t('support_faq')}</Text>
        <View style={styles.card}>
          {FAQS.map((faq) => (
            <View key={faq.q} style={styles.faq}>
              <Text style={styles.faqQuestion}>{t(faq.q)}</Text>
              <Text style={styles.faqAnswer}>{t(faq.a)}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.heading}>{t('request_title')}</Text>
        {sent ? (
          <View style={styles.card}>
            <Text style={styles.successTitle}>{t('request_sent')}</Text>
            <Text style={styles.faqAnswer}>{t('request_sent_body')}</Text>
            <PrimaryButton label={t('request_send_another')} onPress={resetForm} variant="outline" />
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.label}>{t('request_type')}</Text>
            <SegmentedControl<RequestType>
              options={[
                { value: 'cancel', label: t('type_cancel') },
                { value: 'return', label: t('type_return') },
                { value: 'other', label: t('type_other') },
              ]}
              value={requestType}
              onChange={setRequestType}
            />
            <Field
              label={t('request_order_number')}
              value={orderNumber}
              onChangeText={setOrderNumber}
              maxLength={40}
            />
            <Field
              label={t('request_phone')}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              maxLength={20}
              error={errors.phone ? t('err_phone_required') : null}
            />
            <Field
              label={t('request_message')}
              value={message}
              onChangeText={setMessage}
              multiline
              maxLength={1000}
              error={errors.message ? t('request_message_required') : null}
            />
            {serverError ? <Text style={styles.error}>{t('err_generic')}</Text> : null}
            <PrimaryButton
              label={submitting ? t('request_sending') : t('request_submit')}
              onPress={submit}
              loading={submitting}
            />
          </View>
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
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
    gap: spacing.md,
  },
  section: {
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
  },
  heading: {
    ...typography.subheading,
    fontSize: 18,
    color: colors.neutral900,
    marginTop: spacing.xs,
  },
  channels: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  channel: {
    flexBasis: 150,
    flexGrow: 1,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutral200,
    padding: spacing.sm,
    gap: 4,
  },
  channelName: {
    ...typography.bodyStrong,
    color: colors.neutral900,
  },
  channelPending: {
    ...typography.bodySmall,
    color: colors.neutral500,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutral200,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  faq: {
    gap: 4,
    paddingVertical: spacing.xs,
  },
  faqQuestion: {
    ...typography.bodyStrong,
    color: colors.neutral900,
  },
  faqAnswer: {
    ...typography.bodySmall,
    fontSize: 14,
    color: colors.neutral700,
  },
  label: {
    ...typography.label,
    color: colors.neutral700,
  },
  successTitle: {
    ...typography.subheading,
    fontSize: 18,
    color: colors.success,
  },
  error: {
    ...typography.label,
    color: colors.error,
  },
});
