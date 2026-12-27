import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { ErrorState } from '@/components/ErrorState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ProductImage } from '@/components/ProductImage';
import { QuantityStepper } from '@/components/QuantityStepper';
import { ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { useCart } from '@/lib/cart';
import { useCatalog } from '@/lib/products-store';
import { inStock, priceMnt } from '@/lib/catalog';
import { clampQuantity, maxPurchasable } from '@/lib/quantity';
import { useFavorites } from '@/lib/favorites-store';
import { formatMnt } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { colors, radius, spacing, typography } from '@/constants/theme';
import type { Product } from '@/lib/types';

/**
 * Favorites page (DAISO-REWRITE-08-FAVORITES). Lists the favorited products
 * with a stock-clamped quantity stepper (contract 05 rules), add-to-cart,
 * quick checkout and per-item remove. Empty favorites show an empty card.
 */
export default function FavoritesScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const { ids, remove } = useFavorites();
  const { addItem } = useCart();
  const { products, status, rate, rateStatus, refresh } = useCatalog();
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  const lines = useMemo<{ product: Product; quantity: number }[]>(
    () =>
      ids.flatMap((productId) => {
        const product = products.find((candidate) => candidate.product_id === productId);
        if (!product) return [];
        const max = Math.max(maxPurchasable(product), 1);
        const quantity = clampQuantity(product, quantities[productId] ?? 1) || 1;
        return [{ product, quantity: Math.min(quantity, max) }];
      }),
    [ids, products, quantities],
  );
  const priceReady = rateStatus === 'ready' && rate !== null;
  const loading = status !== 'ready' && status !== 'error' && products.length === 0 && ids.length > 0;
  const failed = status === 'error' && products.length === 0 && ids.length > 0;

  if (ids.length === 0) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <TopBar />
        <View style={styles.section}>
          <ScreenTitle title={t('favorites_title')} />
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>{t('favorites_empty')}</Text>
            <Text style={styles.emptyBody}>{t('favorites_empty_body')}</Text>
            <View style={styles.emptyButton}>
              <PrimaryButton
                label={t('cart_continue')}
                onPress={() => router.navigate('/shop')}
                variant="outline"
              />
            </View>
          </Card>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <TopBar />
      <View style={styles.section}>
        <ScreenTitle title={t('favorites_title')} />

        {loading ? (
          <ActivityIndicator color={colors.primary} style={styles.loader} />
        ) : failed ? (
          <ErrorState message={t('load_error')} onRetry={refresh} />
        ) : (
          <>
            {lines.map(({ product, quantity }) => {
              const name = product.name;
              const stocked = inStock(product);
              return (
                <Card key={product.product_id} style={styles.line}>
                  <View style={styles.thumb}>
                    <ProductImage category={product.categoryLargeCd} imageUrl={product.image} compact />
                  </View>
                  <View style={styles.lineBody}>
                    <Text style={styles.lineName} numberOfLines={2}>
                      {name}
                    </Text>
                    {!stocked ? <Text style={styles.lineOut}>{t('out_of_stock')}</Text> : null}
                    <Text style={styles.linePrice}>
                      {priceReady ? formatMnt(priceMnt(product, rate)) : t('price_loading')}
                    </Text>
                    <View style={styles.lineActions}>
                      <QuantityStepper
                        label={name}
                        value={quantity}
                        min={1}
                        // DAISO-REWRITE-05 stock rules: max = min(1000, known
                        // quantity); sold-out rows keep the stepper visible.
                        max={Math.max(maxPurchasable(product), 1)}
                        onChange={(next) =>
                          setQuantities((current) => ({
                            ...current,
                            [product.product_id]: clampQuantity(product, next) || 1,
                          }))
                        }
                      />
                      <Text
                        accessibilityRole="button"
                        accessibilityLabel={`${t('favorites_remove')} ${name}`}
                        onPress={() => remove(product.product_id)}
                        style={styles.remove}>
                        {t('favorites_remove')}
                      </Text>
                    </View>
                    <View style={styles.addToCartRow}>
                      <PrimaryButton
                        label={t('add_to_cart')}
                        onPress={() => addItem(product.product_id, quantity)}
                        disabled={!stocked}
                        variant="outline"
                      />
                    </View>
                  </View>
                </Card>
              );
            })}

            <Card style={styles.summary}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>{t('cart_subtotal')}</Text>
                <Text style={styles.summaryValue}>
                  {priceReady
                    ? formatMnt(
                        lines.reduce(
                          (sum, line) => sum + priceMnt(line.product, rate) * line.quantity,
                          0,
                        ),
                      )
                    : t('price_loading')}
                </Text>
              </View>
              <Text style={styles.summaryNote}>{t('favorites_checkout_note')}</Text>
              <PrimaryButton
                label={t('cart_checkout')}
                onPress={() => {
                  // Quick checkout: staged favorites land in the cart, then the
                  // existing checkout (server revalidates quantities).
                  lines.forEach(({ product, quantity }) => addItem(product.product_id, quantity));
                  router.push('/checkout');
                }}
                disabled={lines.length === 0 || !priceReady || lines.some((line) => !inStock(line.product))}
              />
            </Card>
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
    maxWidth: 800,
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
  emptyCard: {
    padding: spacing.md,
    alignItems: 'center',
    gap: spacing.xs,
  },
  emptyTitle: {
    ...typography.subheading,
    color: colors.neutral900,
  },
  emptyBody: {
    ...typography.body,
    color: colors.neutral500,
    textAlign: 'center',
  },
  emptyButton: {
    marginTop: spacing.xs,
    minWidth: 220,
  },
  line: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.xs + 4,
  },
  thumb: {
    width: 96,
    height: 96,
    borderRadius: radius.sm,
    backgroundColor: colors.neutral100,
    overflow: 'hidden',
  },
  lineBody: {
    flex: 1,
    gap: 4,
  },
  lineName: {
    ...typography.bodyStrong,
    fontSize: 16,
    color: colors.neutral900,
  },
  linePrice: {
    ...typography.bodyStrong,
    fontSize: 15,
    color: colors.neutral900,
  },
  lineOut: {
    ...typography.label,
    color: colors.error,
  },
  lineActions: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  remove: {
    ...typography.label,
    color: colors.error,
    paddingVertical: spacing.xs,
  },
  addToCartRow: {
    marginTop: spacing.xs,
    maxWidth: 220,
  },
  summary: {
    gap: spacing.xs,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    ...typography.subheading,
    fontSize: 16,
    color: colors.neutral700,
  },
  summaryValue: {
    ...typography.priceLarge,
    fontSize: 18,
    color: colors.neutral900,
  },
  summaryNote: {
    ...typography.bodySmall,
    color: colors.neutral500,
    marginBottom: spacing.xs,
  },
});
