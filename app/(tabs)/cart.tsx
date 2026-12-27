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
import { maxPurchasable } from '@/lib/quantity';
import { formatMnt } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { colors, radius, spacing, typography } from '@/constants/theme';
import type { Product } from '@/lib/types';

type CartLine = { product: Product; quantity: number; variantId: string | null };

export default function CartScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const { items, setQuantity, removeItem } = useCart();
  const { products, status, rate, rateStatus, refresh } = useCatalog();

  const lines: CartLine[] = items.flatMap((item) => {
    const product = products.find((candidate) => candidate.product_id === item.productId);
    return product ? [{ product, quantity: item.quantity, variantId: item.variantId ?? null }] : [];
  });
  const priceReady = rateStatus === 'ready' && rate !== null;
  const subtotal = priceReady
    ? lines.reduce((sum, line) => sum + priceMnt(line.product, rate) * line.quantity, 0)
    : null;
  const loading = status !== 'ready' && status !== 'error' && products.length === 0 && items.length > 0;
  const failed = status === 'error' && products.length === 0 && items.length > 0;

  if (items.length === 0) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <TopBar />
        <View style={styles.section}>
          <ScreenTitle title={t('cart_title')} />
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>{t('cart_empty')}</Text>
            <Text style={styles.emptyBody}>{t('cart_empty_body')}</Text>
            <View style={styles.emptyButton}>
              <PrimaryButton label={t('cart_continue')} onPress={() => router.navigate('/shop')} variant="outline" />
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
        <ScreenTitle title={t('cart_title')} />

        {loading ? (
          <ActivityIndicator color={colors.primary} style={styles.loader} />
        ) : failed ? (
          <ErrorState message={t('load_error')} onRetry={refresh} />
        ) : (
          <>
            {lines.map(({ product, quantity, variantId }) => {
              const name = product.name;
              return (
                <Card key={`${product.product_id}:${variantId ?? ''}`} style={styles.line}>
                  <View style={styles.thumb}>
                    <ProductImage category={product.categoryLargeCd} imageUrl={product.image} compact />
                  </View>
                  <View style={styles.lineBody}>
                    <Text style={styles.lineName} numberOfLines={2}>
                      {name}
                    </Text>
                    {!inStock(product) ? <Text style={styles.lineOut}>{t('out_of_stock')}</Text> : null}
                    <View style={styles.priceRow}>
                      <Text style={styles.linePrice}>
                        {priceReady ? `${formatMnt(priceMnt(product, rate))} × ${quantity}` : t('price_loading')}
                      </Text>
                      <Text style={styles.lineTotal}>
                        {priceReady ? formatMnt(priceMnt(product, rate) * quantity) : '…'}
                      </Text>
                    </View>
                    <View style={styles.lineActions}>
                      <QuantityStepper
                        label={name}
                        value={quantity}
                        min={1}
                        // DAISO-REWRITE-05: clamp to the server's stock for
                        // this product; sold-out lines keep the stepper at 1
                        // so the row stays visible with its out-of-stock note.
                        max={Math.max(maxPurchasable(product), 1)}
                        onChange={(next) => setQuantity(product.product_id, next, variantId)}
                      />
                      <Text
                        accessibilityRole="button"
                        onPress={() => removeItem(product.product_id, variantId)}
                        style={styles.remove}>
                        {t('cart_remove')}
                      </Text>
                    </View>
                  </View>
                </Card>
              );
            })}

            <Card style={styles.summary}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>{t('cart_subtotal')}</Text>
                <Text style={styles.summaryValue}>
                  {subtotal === null ? t('price_loading') : formatMnt(subtotal)}
                </Text>
              </View>
              <Text style={styles.summaryNote}>{t('cart_shipping_note')}</Text>
              <PrimaryButton
                label={t('cart_checkout')}
                onPress={() => router.push('/checkout')}
                // Sold-out lines block checkout; the server revalidates
                // quantities again in place_order (checkout maps
                // invalid_quantity), so the client display is never trusted.
                disabled={
                  lines.length === 0 || !priceReady || lines.some((line) => !inStock(line.product))
                }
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
    ...typography.bodySmall,
    color: colors.neutral500,
  },
  lineTotal: {
    ...typography.bodyStrong,
    fontSize: 15,
    color: colors.neutral900,
  },
  lineOut: {
    ...typography.label,
    color: colors.error,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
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
    color: colors.primary,
    paddingVertical: spacing.xs,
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
