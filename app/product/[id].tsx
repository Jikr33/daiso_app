import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { BackLink } from '@/components/ScreenHeader';
import { ErrorState } from '@/components/ErrorState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ProductImage } from '@/components/ProductImage';
import { QuantityStepper } from '@/components/QuantityStepper';
import { fetchProductById } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { formatMnt } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { colors, radius, spacing, typography } from '@/constants/theme';
import type { Product } from '@/lib/types';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'missing' }
  | { status: 'ready'; product: Product };

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t, language } = useLanguage();
  const { width } = useWindowDimensions();
  const { addItem } = useCart();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    const result = await fetchProductById(id);
    if (result.error) {
      setState({ status: 'error' });
      return;
    }
    setState(result.data ? { status: 'ready', product: result.data } : { status: 'missing' });
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const wide = width >= 800;

  if (state.status === 'loading') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={styles.page}>
        <View style={styles.topPad}>
          <BackLink label={t('back')} onPress={() => router.back()} />
        </View>
        <ErrorState message={t('load_error')} onRetry={load} />
      </View>
    );
  }

  if (state.status === 'missing') {
    return (
      <View style={styles.page}>
        <View style={styles.topPad}>
          <BackLink label={t('back')} onPress={() => router.back()} />
        </View>
        <Text style={styles.missing}>{t('product_not_found')}</Text>
      </View>
    );
  }

  const { product } = state;
  const name = language === 'mn' ? product.name_mn : product.name_en;
  const description = language === 'mn' ? product.description_mn : product.description_en;

  const handleAdd = () => {
    addItem(product.id, quantity);
    setAdded(true);
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.topPad}>
        <BackLink label={t('back')} onPress={() => router.back()} />
      </View>

      <View style={[styles.layout, wide && styles.layoutWide]}>
        <View style={[styles.imageWrap, wide && styles.imageWrapWide]}>
          <ProductImage category={product.category} imageUrl={product.image_url} />
        </View>

        <View style={[styles.details, wide && styles.detailsWide]}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.price}>{formatMnt(product.price_mnt)}</Text>
          <View style={[styles.stockPill, product.in_stock ? styles.stockIn : styles.stockOut]}>
            <Text style={[styles.stockText, product.in_stock ? styles.stockTextIn : styles.stockTextOut]}>
              {product.in_stock ? t('in_stock') : t('out_of_stock')}
            </Text>
          </View>

          <Text style={styles.sectionLabel}>{t('description')}</Text>
          <Text style={styles.description}>{description}</Text>

          {product.in_stock ? (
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
