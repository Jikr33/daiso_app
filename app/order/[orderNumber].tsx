import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { ErrorState } from '@/components/ErrorState';
import { OrderTimeline } from '@/components/OrderTimeline';
import { PrimaryButton } from '@/components/PrimaryButton';
import { BackLink, ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { lookupOrder } from '@/lib/api';
import { formatDate, formatMnt } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { methodLabel, PAY_AT_ARRIVAL_BOTH, shippingMethodForFreight } from '@/lib/shipping';
import { colors, spacing, typography } from '@/constants/theme';
import type { OrderDetails } from '@/lib/types';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'missing' }
  | { status: 'ready'; order: OrderDetails };

export default function OrderDetailsScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const { orderNumber, phone } = useLocalSearchParams<{ orderNumber: string; phone: string }>();
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    const result = await lookupOrder(orderNumber, phone ?? '');
    if (result.error) {
      setState({ status: 'error' });
      return;
    }
    setState(result.data ? { status: 'ready', order: result.data } : { status: 'missing' });
  }, [orderNumber, phone]);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.status === 'loading') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} />
        <Text style={styles.muted}>{t('confirm_loading')}</Text>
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
          <BackLink label={t('back')} onPress={() => router.back()} />
          <ScreenTitle title={t('order_title')} />
          <Card>
            <Text style={styles.muted}>{t('confirm_not_found')}</Text>
            <PrimaryButton label={t('confirm_back_home')} onPress={() => router.replace('/')} variant="outline" />
          </Card>
        </View>
      </ScrollView>
    );
  }

  const { order } = state;
  const isDelivery = order.fulfillment === 'delivery';
  // The order snapshot stores the chosen method as freight_type; resolve it to
  // the Cream-derived bilingual method name (lib/shipping.ts).
  const shippingMethod = shippingMethodForFreight(order.freight_type);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <TopBar />
      <View style={styles.section}>
        <BackLink label={t('back')} onPress={() => router.back()} />
        <ScreenTitle title={t('order_title')} subtitle={t('confirm_thanks')} />

        <Card style={styles.summaryCard}>
          <View style={styles.summaryTop}>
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
            <Text style={styles.meta}>{t('confirm_date')}</Text>
            <Text style={styles.metaStrong}>{formatDate(order.created_at, language === 'ko' ? 'en' : language)}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.meta}>{t('checkout_total')}</Text>
            <Text style={styles.total}>{formatMnt(order.total_mnt)}</Text>
          </View>
          <Text style={styles.muted}>{t('confirm_keep')}</Text>
        </Card>

        <Card>
          <Text style={styles.cardTitle}>{t('order_timeline_title')}</Text>
          <OrderTimeline status={order.status} fulfillment={order.fulfillment} />
        </Card>

        <Card>
          <Text style={styles.cardTitle}>{t('confirm_items')}</Text>
          {order.items.map((item, index) => (
            <View key={`${item.product_id}-${index}`} style={styles.row}>
              <Text style={styles.itemName}>
                {item.name} × {item.quantity}
              </Text>
              <Text style={styles.itemPrice}>{formatMnt(item.line_total_mnt)}</Text>
            </View>
          ))}
          <View style={styles.divider} />
          <View style={styles.row}>
            <Text style={styles.meta}>{t('checkout_items_total')}</Text>
            <Text style={styles.itemPrice}>{formatMnt(order.subtotal_mnt)}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.meta}>{t('checkout_shipping')}</Text>
            <Text style={styles.itemPrice}>
              {!isDelivery
                ? t('checkout_shipping_pickup')
                : order.shipping_fee_mnt === null
                  ? t('checkout_fee_tbc')
                  : order.shipping_fee_mnt > 0
                    ? formatMnt(order.shipping_fee_mnt)
                    : t('checkout_pay_at_arrival')}
            </Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.totalLabel}>{t('checkout_total')}</Text>
            <Text style={styles.total}>{formatMnt(order.total_mnt)}</Text>
          </View>
        </Card>

        <Card>
          <Text style={styles.cardTitle}>{isDelivery ? t('confirm_deliver_to') : t('confirm_pickup_at')}</Text>
          <Text style={styles.body}>{isDelivery ? order.delivery_address : order.pickup_store}</Text>
          {isDelivery && shippingMethod ? (
            <View style={styles.row}>
              <Text style={styles.meta}>{t('confirm_freight')}</Text>
              <Text style={styles.metaStrong}>{methodLabel(shippingMethod, language)}</Text>
            </View>
          ) : null}
          {isDelivery ? (
            <Text style={styles.muted}>{PAY_AT_ARRIVAL_BOTH}</Text>
          ) : null}
        </Card>

        {order.status === 'awaiting_payment' ? (
          <Card tone="tint">
            <Text style={styles.cardTitle}>{t('payment_title')}</Text>
            <Text style={styles.body}>{t('order_pay_hint')}</Text>
            <PrimaryButton
              label={t('payment_pay_now')}
              onPress={() =>
                router.push({
                  pathname: '/payment/[orderNumber]',
                  params: { orderNumber: order.order_number, phone: phone ?? '' },
                })
              }
            />
          </Card>
        ) : null}

        <View style={styles.actions}>
          <PrimaryButton label={t('confirm_back_home')} onPress={() => router.replace('/')} />
          <PrimaryButton label={t('confirm_support')} onPress={() => router.push('/support')} variant="outline" />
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
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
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
  summaryCard: {
    gap: spacing.xs,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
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
    fontFamily: typography.title.fontFamily,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: 0.4,
    color: colors.neutral900,
  },
  meta: {
    ...typography.bodySmall,
    color: colors.neutral500,
  },
  metaStrong: {
    ...typography.bodyStrong,
    fontSize: 14,
    color: colors.neutral900,
  },
  muted: {
    ...typography.bodySmall,
    color: colors.neutral500,
  },
  cardTitle: {
    ...typography.subheading,
    color: colors.neutral900,
    marginBottom: 2,
  },
  body: {
    ...typography.body,
    color: colors.neutral700,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.xs,
  },
  itemName: {
    ...typography.body,
    flex: 1,
    color: colors.neutral900,
  },
  itemPrice: {
    ...typography.bodyStrong,
    fontSize: 14,
    color: colors.neutral900,
  },
  divider: {
    height: 1,
    backgroundColor: colors.neutral200,
    marginVertical: spacing.xs,
  },
  totalLabel: {
    ...typography.subheading,
    color: colors.neutral900,
  },
  total: {
    ...typography.priceLarge,
    color: colors.primary,
  },
  actions: {
    gap: spacing.xs,
  },
});
