import { useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { ErrorState } from '@/components/ErrorState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ProductImage } from '@/components/ProductImage';
import { QuantityStepper } from '@/components/QuantityStepper';
import { ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { useCart } from '@/lib/cart';
import { formatMnt } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { useProducts } from '@/hooks/useProducts';
import { colors, radius, spacing, typography } from '@/constants/theme';
import type { Product } from '@/lib/types';

type CartLine = { product: Product; quantity: number };

export default function CartScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const { items, setQuantity, removeItem } = useCart();
  const { status, products, reload } = useProducts();

  const lines: CartLine[] = items.flatMap((item) => {
    const product = products.find((candidate) => candidate.id === item.productId);
    return product ? [{ product, quantity: item.quantity }] : [];
  });
  const subtotal = lines.reduce((sum, line) => sum + line.product.price_mnt * line.quantity, 0);
  const loading = status === 'loading' && products.length === 0 && items.length > 0;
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
          <ErrorState message={t('load_error')} onRetry={reload} />
        ) : (
          <>
            {lines.map(({ product, quantity }) => {
              const name = language === 'mn' ? product.name_mn : product.name_en;
              return (
                <Card key={product.id} style={styles.line}>
                  <View style={styles.thumb}>
                    <ProductImage category={product.category} imageUrl={product.image_url} compact />
                  </View>
                  <View style={styles.lineBody}>
                    <Text style={styles.lineName} numberOfLines={2}>
                      {name}
                    </Text>
                    <View style={styles.priceRow}>
                      <Text style={styles.linePrice}>
                        {formatMnt(product.price_mnt)} × {quantity}
                      </Text>
                      <Text style={styles.lineTotal}>{formatMnt(product.price_mnt * quantity)}</Text>
                    </View>
                    <View style={styles.lineActions}>
                      <QuantityStepper
                        label={name}
                        value={quantity}
                        onChange={(next) => setQuantity(product.id, next)}
                      />
                      <Text
                        accessibilityRole="button"
                        onPress={() => removeItem(product.id)}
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
                <Text style={styles.summaryValue}>{formatMnt(subtotal)}</Text>
              </View>
              <Text style={styles.summaryNote}>{t('cart_shipping_note')}</Text>
              <PrimaryButton
                label={t('cart_checkout')}
                onPress={() => router.push('/checkout')}
                disabled={lines.length === 0}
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
