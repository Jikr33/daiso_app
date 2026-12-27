import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ChevronRight, PackageOpen } from 'lucide-react-native';
import { Card } from '@/components/Card';
import { ErrorState } from '@/components/ErrorState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { BackLink, ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { fetchMyOrders, invalidateMyOrders } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { getGuestId } from '@/lib/identity';
import { formatDate, formatMnt } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { colors, radius, spacing, typography } from '@/constants/theme';
import type { MyOrder } from '@/lib/types';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; orders: MyOrder[]; stale: boolean };

/**
 * My Orders (DAISO-REWRITE-02-MY-ORDERS-REFRESH).
 *
 * Rewritten: the previous screen cleared the list into a full-screen loader on
 * every focus, had a dead useCallback that never invalidated the cache after
 * sign-in (app/my-orders.tsx:64-67 in the old file), and had no pull-to-refresh
 * or stale-cache handling. Now: focus refresh is cache-aware, pull-to-refresh
 * and the manual refresh button force a network refresh while previous data
 * stays visible, a stale banner shows when only cached data is available, and
 * the cache is invalidated when the identity changes (sign-in/out).
 */
export default function MyOrdersScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const { user, profile } = useAuth();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);

  // Identity for orders refresh: signed-in users use their real user id;
  // signed-out guests use the stable per-device guest id.
  const identity = useCallback(
    () => ({ userId: user?.id ?? null, guestId: user ? null : getGuestId() }),
    [user],
  );

  const hasLoadedRef = useRef(false);
  const load = useCallback(
    async (force: boolean) => {
      if (!hasLoadedRef.current) setState({ status: 'loading' });
      const result = await fetchMyOrders(identity(), force);
      hasLoadedRef.current = true;
      if (result.error || result.data === null) {
        // Keep previously loaded orders visible when a forced refresh fails;
        // only show the error screen when there is nothing to show.
        setState((prev) => (prev.status === 'ready' ? prev : { status: 'error' }));
        return;
      }
      setState({ status: 'ready', orders: result.data, stale: result.stale });
    },
    [identity],
  );

  // Focus refresh: cache-aware (60s TTL in lib/api.ts), so returning from
  // checkout refreshes quickly without hammering the RPC.
  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  const forceRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load(true);
    } finally {
      setRefreshing(false);
    }
  }, [load]);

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

  // Identity changed (sign-in/sign-out): drop the cached list so the next
  // focus refresh fetches under the new identity instead of the old one's rows.
  const identityKey = user?.id ?? 'guest';
  const [lastIdentityKey, setLastIdentityKey] = useState(identityKey);
  if (lastIdentityKey !== identityKey) {
    setLastIdentityKey(identityKey);
    invalidateMyOrders();
  }

  const orders = state.status === 'ready' ? state.orders : [];
  const stale = state.status === 'ready' ? state.stale : false;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={forceRefresh} tintColor={colors.primary} />
      }
    >
      <TopBar />
      <View style={styles.section}>
        <BackLink label={t('back')} onPress={() => router.back()} />
        <ScreenTitle title={t('orders_title')} subtitle={t('orders_subtitle')} />

        <Pressable
          onPress={forceRefresh}
          style={styles.refreshRow}
          accessibilityRole="button"
          accessibilityLabel={t('orders_refresh')}
        >
          <Text style={styles.refreshText}>{t('orders_refresh')}</Text>
        </Pressable>

        {state.status === 'loading' ? (
          <ActivityIndicator color={colors.primary} style={styles.loader} />
        ) : state.status === 'error' ? (
          <ErrorState message={t('load_error')} onRetry={forceRefresh} />
        ) : orders.length === 0 ? (
          <Card style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <PackageOpen size={26} color={colors.primary} strokeWidth={2} />
            </View>
            <Text style={styles.empty}>{t('orders_empty')}</Text>
            <PrimaryButton label={t('cart_continue')} onPress={() => router.replace('/(tabs)/shop')} />
          </Card>
        ) : (
          <>
            {stale ? (
              <Card tone="tint" style={styles.staleCard}>
                <Text style={styles.staleText}>{t('orders_stale')}</Text>
              </Card>
            ) : null}
            {orders.map((order) => {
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
                      {formatDate(order.created_at, language === 'ko' ? 'en' : language)} ·{' '}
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
            })}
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
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
    gap: spacing.md,
  },
  section: {
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
  },
  refreshRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.xs,
  },
  refreshText: {
    ...typography.bodySmall,
    color: colors.primary,
  },
  loader: {
    paddingVertical: spacing.lg,
  },
  pressed: {
    opacity: 0.9,
  },
  staleCard: {
    paddingVertical: spacing.sm,
  },
  staleText: {
    ...typography.bodySmall,
    color: colors.neutral700,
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
