import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { Field } from '@/components/Field';
import { OrderTimeline } from '@/components/OrderTimeline';
import { PrimaryButton } from '@/components/PrimaryButton';
import { BackLink, ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { lookupOrder } from '@/lib/api';
import { formatDate, formatMnt } from '@/lib/format';
import { useLanguage, type TranslationKey } from '@/lib/i18n';
import { colors, spacing, typography } from '@/constants/theme';
import type { OrderDetails } from '@/lib/types';

export default function TrackOrderScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const params = useLocalSearchParams<{ orderNumber?: string; phone?: string }>();
  const [orderNumber, setOrderNumber] = useState(params.orderNumber ?? '');
  const [phone, setPhone] = useState(params.phone ?? '');
  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [error, setError] = useState<TranslationKey | null>(null);
  const [searching, setSearching] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const search = async () => {
    setError(null);
    setNotFound(false);
    setOrder(null);
    if (orderNumber.trim().length < 6) return setError('track_err_number');
    if (phone.trim().length < 6) return setError('track_err_phone');

    setSearching(true);
    const result = await lookupOrder(orderNumber.trim(), phone.trim());
    setSearching(false);
    if (result.error) return setError('err_generic');
    if (!result.data) return setNotFound(true);
    setOrder(result.data);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <TopBar />
      <View style={styles.section}>
        <BackLink label={t('back')} onPress={() => router.back()} />
        <ScreenTitle title={t('track_title')} subtitle={t('track_subtitle')} />

        <Card>
          <Field
            label={t('track_order_number')}
            value={orderNumber}
            onChangeText={setOrderNumber}
            placeholder="DM260101-XXXXXX"
          />
          <Field
            label={t('track_phone')}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="+976 9900 0000"
          />
          {error ? <Text style={styles.error}>{t(error)}</Text> : null}
          <PrimaryButton
            label={searching ? t('track_searching') : t('track_search')}
            onPress={search}
            loading={searching}
          />
        </Card>

        {notFound ? (
          <Card>
            <Text style={styles.body}>{t('confirm_not_found')}</Text>
          </Card>
        ) : null}

        {order ? (
          <>
            <Card>
              <View style={styles.row}>
                <Text style={styles.orderNumber}>{order.order_number}</Text>
                <StatusBadge status={order.status} />
              </View>
              <Text style={styles.meta}>{formatDate(order.created_at, language === 'ko' ? 'en' : language)}</Text>
              <View style={styles.divider} />
              <OrderTimeline status={order.status} fulfillment={order.fulfillment} />
            </Card>

            <Card>
              <View style={styles.row}>
                <Text style={styles.label}>{t('checkout_items_total')}</Text>
                <Text style={styles.value}>{formatMnt(order.subtotal_mnt)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>{t('checkout_total')}</Text>
                <Text style={styles.total}>{formatMnt(order.total_mnt)}</Text>
              </View>
              <View style={styles.divider} />
              <PrimaryButton
                label={t('orders_view')}
                onPress={() =>
                  router.push({
                    pathname: '/order/[orderNumber]',
                    params: { orderNumber: order.order_number, phone: phone.trim() },
                  })
                }
                variant="outline"
              />
              {order.status === 'awaiting_payment' ? (
                <PrimaryButton
                  label={t('payment_pay_now')}
                  onPress={() =>
                    router.push({
                      pathname: '/payment/[orderNumber]',
                      params: { orderNumber: order.order_number, phone: phone.trim() },
                    })
                  }
                />
              ) : null}
            </Card>
          </>
        ) : null}

        {searching ? <ActivityIndicator color={colors.primary} style={styles.loader} /> : null}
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
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
    gap: spacing.md,
  },
  section: {
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  orderNumber: {
    ...typography.subheading,
    flexShrink: 1,
    color: colors.neutral900,
  },
  meta: {
    ...typography.bodySmall,
    color: colors.neutral500,
  },
  label: {
    ...typography.bodySmall,
    color: colors.neutral500,
  },
  value: {
    ...typography.bodyStrong,
    fontSize: 14,
    color: colors.neutral900,
  },
  total: {
    ...typography.priceLarge,
    color: colors.primary,
  },
  body: {
    ...typography.body,
    color: colors.neutral700,
  },
  divider: {
    height: 1,
    backgroundColor: colors.neutral200,
    marginVertical: spacing.xs,
  },
  error: {
    ...typography.label,
    color: colors.error,
  },
  loader: {
    paddingVertical: spacing.sm,
  },
});
