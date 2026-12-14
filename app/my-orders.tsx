import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ChevronRight, PackageOpen } from 'lucide-react-native';
import { Card } from '@/components/Card';
import { ErrorState } from '@/components/ErrorState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { BackLink, ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { fetchMyOrders } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate, formatMnt } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { colors, radius, spacing, typography } from '@/constants/theme';
import type { MyOrder } from '@/lib/types';

export default function MyOrdersScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const { profile } = useAuth();
  const [orders, setOrders] = useState<MyOrder[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  const load = useCallback(async () => {
    setState('loading');
    const result = await fetchMyOrders();
    if (result.error || result.data === null) {
      setState('error');
      return;
    }
    setOrders(result.data);
    setState('ready');
  }, []);

  // Refetch every time the screen gets focus (e.g. after placing an order).
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const openOrder = (order: MyOrder) => {
    if (profile?.phone) {
      router.push({
        pathname: '/order/[orderNumber]',
        params: { orderNumber: order.order_number, phone: profile.phone },
      });
      return;
    }
    router.push({ pathname: '/track', params: { orderNumber: order.order_number } });
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <TopBar />
      <View style={styles.section}>
        <BackLink label={t('back')} onPress={() => router.back()} />
        <ScreenTitle title={t('orders_title')} subtitle={t('orders_subtitle')} />

        {state === 'loading' ? (
          <ActivityIndicator color={colors.primary} style={styles.loader} />
        ) : state === 'error' ? (
          <ErrorState message={t('load_error')} onRetry={load} />
        ) : orders.length === 0 ? (
          <Card style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <PackageOpen size={26} color={colors.primary} strokeWidth={2} />
            </View>
            <Text style={styles.empty}>{t('orders_empty')}</Text>
            <PrimaryButton label={t('cart_continue')} onPress={() => router.replace('/(tabs)/shop')} />
          </Card>
        ) : (
          orders.map((order) => {
            const visibleItems = order.order_items.slice(0, 2);
            const hiddenCount = order.order_items.length - visibleItems.length;

            return (
              <Pressable
                key={order.order_number}
                accessibilityRole="button"
                accessibilityLabel={`${t('orders_view')} ${order.order_number}`}
                onPress={() => openOrder(order)}
                style={({ pressed }: { pressed: boolean }) => [pressed && styles.pressed]}>
                <Card style={styles.orderCard}>
                  <View style={styles.row}>
                    <Text style={styles.orderNumber}>{order.order_number}</Text>
                    <StatusBadge status={order.status} />
                  </View>

                  <Text style={styles.meta}>
                    {formatDate(order.created_at, language)} ·{' '}
                    {order.fulfillment === 'delivery' ? t('checkout_delivery') : t('checkout_pickup')}
                  </Text>

                  <View style={styles.items}>
                    {visibleItems.map((item, index) => (
                      <Text key={`${item.product_name}-${index}`} style={styles.item} numberOfLines={1}>
                        {item.product_name} × {item.quantity}
                      </Text>
                    ))}
                    {hiddenCount > 0 ? (
                      <Text style={styles.more}>{`+${hiddenCount}`}</Text>
                    ) : null}
                  </View>

                  <View style={styles.footer}>
                    <Text style={styles.total}>{formatMnt(order.total_mnt)}</Text>
                    <View style={styles.viewLink}>
                      <Text style={styles.viewText}>{t('orders_view')}</Text>
                      <ChevronRight size={16} color={colors.primary} strokeWidth={2.5} />
                    </View>
                  </View>
                </Card>
              </Pressable>
            );
          })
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
  loader: {
    paddingVertical: spacing.lg,
  },
  pressed: {
    opacity: 0.9,
  },
  orderCard: {
    gap: spacing.xs,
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
  items: {
    gap: 2,
  },
  item: {
    ...typography.body,
    color: colors.neutral700,
  },
  more: {
    ...typography.caption,
    color: colors.neutral500,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    marginTop: 4,
  },
  total: {
    ...typography.price,
    color: colors.neutral900,
  },
  viewLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewText: {
    ...typography.label,
    color: colors.primary,
  },
  emptyCard: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    ...typography.body,
    color: colors.neutral500,
    textAlign: 'center',
  },
});
