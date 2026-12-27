import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { ErrorState } from '@/components/ErrorState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { BackLink, ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { fetchPaymentSettings, lookupOrder, reportPayment } from '@/lib/api';
import { formatMnt } from '@/lib/format';
import { useLanguage, type TranslationKey } from '@/lib/i18n';
import { PAY_AT_ARRIVAL_BOTH } from '@/lib/shipping';
import { colors, radius, spacing, typography } from '@/constants/theme';
import type { OrderDetails, PaymentMethod } from '@/lib/types';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'missing' }
  | { status: 'ready'; order: OrderDetails };

type MethodCardProps = {
  title: string;
  body: string;
  selected: boolean;
  onSelect: () => void;
  children?: React.ReactNode;
};

function MethodCard({ title, body, selected, onSelect, children }: MethodCardProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onSelect}
      style={({ pressed }: { pressed: boolean }) => [pressed && styles.pressed]}>
      <Card style={selected ? styles.methodCardSelected : undefined}>
        <View style={styles.methodHeader}>
          <View style={styles.methodText}>
            <Text style={styles.methodTitle}>{title}</Text>
            <Text style={styles.methodBody}>{body}</Text>
          </View>
          <View style={[styles.radio, selected && styles.radioSelected]}>
            {selected ? <View style={styles.radioDot} /> : null}
          </View>
        </View>
        {selected ? <View style={styles.methodDetail}>{children}</View> : null}
      </Card>
    </Pressable>
  );
}

export default function PaymentScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const { orderNumber, phone } = useLocalSearchParams<{ orderNumber: string; phone: string }>();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [error, setError] = useState<TranslationKey | null>(null);
  const [settingsUnavailable, setSettingsUnavailable] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    const [orderResult, settingsResult] = await Promise.all([
      lookupOrder(orderNumber, phone ?? ''),
      fetchPaymentSettings(),
    ]);
    if (orderResult.error) {
      setState({ status: 'error' });
      return;
    }
    const settingsData = settingsResult.data ?? {};
    setSettings(settingsData);
    setSettingsUnavailable(settingsResult.error !== null || Object.keys(settingsData).length === 0);
    setState(orderResult.data ? { status: 'ready', order: orderResult.data } : { status: 'missing' });
  }, [orderNumber, phone]);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.status === 'loading') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <TopBar />
        <View style={styles.section}>
          <ErrorState message={t('load_error')} onRetry={load} />
        </View>
      </ScrollView>
    );
  }

  if (state.status === 'missing') {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <TopBar />
        <View style={styles.section}>
          <ScreenTitle title={t('payment_title')} />
          <Card>
            <Text style={styles.body}>{t('confirm_not_found')}</Text>
          </Card>
        </View>
      </ScrollView>
    );
  }

  const { order } = state;

  if (order.status !== 'awaiting_payment') {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TopBar />
        <View style={styles.section}>
          <BackLink label={t('back')} onPress={() => router.back()} />
          <ScreenTitle title={t('payment_title')} />
          <Card>
            <StatusBadge status={order.status} />
            <Text style={styles.body}>
              {order.status === 'cancelled' ? t('payment_cancelled') : t('payment_already_reported')}
            </Text>
            <PrimaryButton
              label={t('orders_view')}
              onPress={() =>
                router.replace({
                  pathname: '/order/[orderNumber]',
                  params: { orderNumber: order.order_number, phone: phone ?? '' },
                })
              }
            />
          </Card>
        </View>
      </ScrollView>
    );
  }

  const submit = async () => {
    setError(null);
    if (!method) return setError('payment_err_method');
    setSubmitting(true);
    const result = await reportPayment({ orderNumber: order.order_number, phone: phone ?? '', method });
    setSubmitting(false);
    if (result.error) {
      setError(result.error === 'order_not_found' ? 'confirm_not_found' : 'err_generic');
      return;
    }
    router.replace({
      pathname: '/order/[orderNumber]',
      params: { orderNumber: order.order_number, phone: phone ?? '' },
    });
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <TopBar />
      <View style={styles.section}>
        <BackLink label={t('back')} onPress={() => router.back()} />
        <ScreenTitle title={t('payment_title')} subtitle={t('payment_subtitle')} />

        <Card style={styles.summaryCard}>
          <View style={styles.row}>
            <View style={styles.summaryIdentity}>
              <Text style={styles.label}>{t('confirm_number_label')}</Text>
              <Text style={styles.orderNumber} selectable>
                {order.order_number}
              </Text>
            </View>
            <StatusBadge status={order.status} />
          </View>
          <View style={styles.divider} />
          <View style={styles.row}>
            <Text style={styles.label}>{t('checkout_total')}</Text>
            <Text style={styles.total}>{formatMnt(order.total_mnt)}</Text>
          </View>
          <Text style={styles.note}>{t('payment_amount_note')}</Text>
          {order.fulfillment === 'delivery' ? (
            <Text style={styles.note}>{PAY_AT_ARRIVAL_BOTH}</Text>
          ) : null}
        </Card>

        {settingsUnavailable ? (
          <Card style={styles.noticeCard}>
            <Text style={styles.error}>{t('err_payment_not_configured')}</Text>
          </Card>
        ) : null}

        <Text style={styles.groupLabel}>{t('payment_method_label')}</Text>

        <MethodCard
          title={t('payment_bank')}
          body={t('payment_bank_body')}
          selected={method === 'bank_transfer'}
          onSelect={() => setMethod('bank_transfer')}>
          <Text style={styles.detailTitle}>{t('payment_bank_details')}</Text>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('payment_bank_name')}</Text>
            <Text style={styles.detailValue}>{settings.bank_name || '—'}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('payment_account_number')}</Text>
            <Text style={styles.detailValue} selectable>
              {settings.bank_account_number || '—'}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('payment_account_holder')}</Text>
            <Text style={styles.detailValue}>{settings.bank_account_holder || '—'}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('payment_reference')}</Text>
            <Text style={styles.detailValue} selectable>
              {order.order_number}
            </Text>
          </View>
          <Text style={styles.detailNote}>{t('payment_step_send')}</Text>
        </MethodCard>

        <MethodCard
          title={t('payment_qpay')}
          body={t('payment_qpay_body')}
          selected={method === 'qpay'}
          onSelect={() => setMethod('qpay')}>
          <Text style={styles.detailTitle}>{t('payment_qpay_details')}</Text>
          <Text style={styles.detailNote}>
            {settings.qpay_instructions || t('payment_qpay_placeholder')}
          </Text>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('payment_reference')}</Text>
            <Text style={styles.detailValue} selectable>
              {order.order_number}
            </Text>
          </View>
          <Text style={styles.detailNote}>{t('payment_step_send')}</Text>
        </MethodCard>

        <Card tone="muted" style={styles.comingSoon}>
          <Text style={styles.comingSoonTitle}>{t('payment_card')}</Text>
          <Text style={styles.comingSoonBody}>{t('payment_card_note')}</Text>
        </Card>

        {error ? <Text style={styles.error}>{t(error)}</Text> : null}
        <PrimaryButton
          label={submitting ? t('payment_sending') : t('payment_paid_button')}
          onPress={submit}
          loading={submitting}
        />
        <Text style={styles.note}>{t('payment_review_note')}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  content: {
    paddingBottom: spacing.xl,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
    gap: spacing.md,
  },
  section: {
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
  },
  pressed: {
    opacity: 0.9,
  },
  summaryCard: {
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  summaryIdentity: {
    flex: 1,
    gap: 2,
  },
  label: {
    ...typography.label,
    color: colors.neutral500,
  },
  orderNumber: {
    ...typography.subheading,
    fontSize: 20,
    color: colors.neutral900,
  },
  total: {
    ...typography.priceLarge,
    color: colors.primary,
  },
  divider: {
    height: 1,
    backgroundColor: colors.neutral200,
    marginVertical: spacing.xs,
  },
  body: {
    ...typography.body,
    color: colors.neutral700,
  },
  note: {
    ...typography.bodySmall,
    color: colors.neutral500,
  },
  groupLabel: {
    ...typography.eyebrow,
    color: colors.neutral500,
  },
  methodCardSelected: {
    borderColor: colors.primary,
    borderWidth: 1.5,
    backgroundColor: colors.primaryTint,
  },
  methodHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  methodText: {
    flex: 1,
    gap: 4,
  },
  methodTitle: {
    ...typography.subheading,
    fontSize: 16,
    color: colors.neutral900,
  },
  methodBody: {
    ...typography.bodySmall,
    color: colors.neutral500,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.neutral400,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    marginTop: 2,
  },
  radioSelected: {
    borderColor: colors.primary,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  methodDetail: {
    gap: 6,
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.neutral200,
  },
  detailTitle: {
    ...typography.label,
    color: colors.neutral900,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  detailLabel: {
    ...typography.bodySmall,
    color: colors.neutral500,
  },
  detailValue: {
    ...typography.bodyStrong,
    fontSize: 14,
    flexShrink: 1,
    textAlign: 'right',
    color: colors.neutral900,
  },
  detailNote: {
    ...typography.bodySmall,
    color: colors.neutral500,
  },
  comingSoon: {
    gap: 4,
  },
  comingSoonTitle: {
    ...typography.label,
    color: colors.warning,
  },
  comingSoonBody: {
    ...typography.bodySmall,
    color: colors.neutral700,
  },
  noticeCard: {
    marginVertical: spacing.sm,
    backgroundColor: colors.errorTint,
  },
  error: {
    ...typography.label,
    color: colors.error,
  },
});
