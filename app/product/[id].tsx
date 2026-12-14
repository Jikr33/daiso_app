import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { BackLink } from '@/components/ScreenHeader';
import { ErrorState } from '@/components/ErrorState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ProductImage } from '@/components/ProductImage';
import { QuantityStepper } from '@/components/QuantityStepper';
import { useCatalog } from '@/lib/products-store';
import { categoryLabel, inStock, priceMnt } from '@/lib/catalog';
import { useCart } from '@/lib/cart';
import { formatMnt } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { colors, radius, spacing, typography } from '@/constants/theme';
import type { Product } from '@/lib/types';

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t, language } = useLanguage();
  const { width } = useWindowDimensions();
  const { addItem } = useCart();
  const { products, status, rate, rateStatus, refresh, fetchOne, coverageComplete } = useCatalog();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [remote, setRemote] = useState<Product | null>(null);

  // New product in the same screen: reset the local selection state.
  useEffect(() => {
    setQuantity(1);
    setAdded(false);
  }, [id]);

  const retry = useCallback(() => refresh(), [refresh]);
  const wide = width >= 800;
  const localProduct = products.find((candidate) => candidate.product_id === id);

  // Partial cache: one single-row fetch only when the product is not local.
  useEffect(() => {
    setRemote(null);
    if (localProduct || coverageComplete || status === 'error') return;
    let active = true;
    fetchOne(id).then((row) => {
      if (active) setRemote(row);
    });
    return () => {
      active = false;
    };
  }, [id, localProduct, coverageComplete, status, fetchOne]);

  const product = localProduct ?? remote;

  if (!product) {
    if (status === 'error') {
      return (
        <View style={styles.page}>
          <View style={styles.topPad}>
            <BackLink label={t('back')} onPress={() => router.back()} />
          </View>
          <ErrorState message={t('load_error')} onRetry={retry} />
        </View>
      );
    }
    if (status === 'ready') {
      return (
        <View style={styles.page}>
          <View style={styles.topPad}>
            <BackLink label={t('back')} onPress={() => router.back()} />
          </View>
          <Text style={styles.missing}>{t('product_not_found')}</Text>
        </View>
      );
    }
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const available = inStock(product);

  const handleAdd = () => {
    addItem(product.product_id, quantity);
    setAdded(true);
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.topPad}>
        <BackLink label={t('back')} onPress={() => router.back()} />
      </View>

      <View style={[styles.layout, wide && styles.layoutWide]}>
        <View style={[styles.imageWrap, wide && styles.imageWrapWide]}>
          <ProductImage category={product.categoryLargeCd} imageUrl={product.image} />
        </View>

        <View style={[styles.details, wide && styles.detailsWide]}>
          <Text style={styles.name}>{product.name}</Text>
          <Text style={styles.price}>
            {rateStatus === 'ready'
              ? formatMnt(priceMnt(product, rate ?? 0))
              : rateStatus === 'loading'
                ? t('price_loading')
                : t('price_unavailable')}
          </Text>
          <View style={[styles.stockPill, available ? styles.stockIn : styles.stockOut]}>
            <Text style={[styles.stockText, available ? styles.stockTextIn : styles.stockTextOut]}>
              {available ? t('in_stock') : t('out_of_stock')}
            </Text>
          </View>

          <Text style={styles.sectionLabel}>{t('category')}</Text>
          <Text style={styles.description}>{categoryLabel(product.categoryLargeCd ?? '', language)}</Text>

          {available ? (
            <>
              <Text style={styles.sectionLabel}>{t('quantity')}</Text>
              <QuantityStepper label={t('quantity')} value={quantity} onChange={setQuantity} />
              <View style={styles.actions}>
                <PrimaryButton label={t('add_to_cart')} onPress={handleAdd} />
                {added && (
                  <View style={styles.addedRow}>
                    <Text style={styles.addedText}>{t('added_to_cart')}</Text>
                    <PrimaryButton label={t('view_cart')} onPress={() => router.navigate('/cart')} variant="outline" />
                  </View>
                )}
              </View>
            </>
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  topPad: {
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
  },
  content: {
    paddingBottom: spacing.xl,
    maxWidth: 1100,
    width: '100%',
    alignSelf: 'center',
  },
  layout: {
    padding: spacing.sm,
    gap: spacing.md,
  },
  layoutWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.lg,
  },
  imageWrap: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.neutral100,
  },
  imageWrapWide: {
    width: '50%',
    flexShrink: 0,
  },
  details: {
    gap: spacing.xs,
  },
  detailsWide: {
    flex: 1,
    paddingTop: spacing.sm,
  },
  name: {
    ...typography.title,
    color: colors.neutral900,
  },
  price: {
    ...typography.priceLarge,
    fontSize: 24,
    color: colors.primary,
  },
  stockPill: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xs + 4,
    paddingVertical: 4,
  },
  stockIn: {
    backgroundColor: colors.successTint,
  },
  stockOut: {
    backgroundColor: colors.neutral200,
  },
  stockText: {
    ...typography.caption,
  },
  stockTextIn: {
    color: colors.success,
  },
  stockTextOut: {
    color: colors.neutral700,
  },
  sectionLabel: {
    marginTop: spacing.sm,
    ...typography.eyebrow,
    letterSpacing: 0.8,
    color: colors.neutral500,
  },
  description: {
    ...typography.body,
    fontSize: 16,
    color: colors.neutral700,
  },
  actions: {
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  addedRow: {
    gap: spacing.xs,
    alignItems: 'stretch',
  },
  addedText: {
    ...typography.bodyStrong,
    color: colors.success,
    textAlign: 'center',
  },
  missing: {
    ...typography.body,
    color: colors.neutral500,
    padding: spacing.sm,
  },
});
