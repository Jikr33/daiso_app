import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CategoryChips, type CategoryFilter } from '@/components/CategoryChips';
import { ErrorState } from '@/components/ErrorState';
import { ProductGrid } from '@/components/ProductGrid';
import { ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { useEffect, useState } from 'react';
import { filterByCategory } from '@/lib/api';
import { useProducts } from '@/hooks/useProducts';
import { useLanguage } from '@/lib/i18n';
import { colors, spacing, typography } from '@/constants/theme';
import type { Product } from '@/lib/types';

const CATEGORY_VALUES: CategoryFilter[] = ['all', 'kitchen', 'stationery', 'beauty', 'home', 'toys'];

function isCategoryFilter(value: string | undefined): value is CategoryFilter {
  return CATEGORY_VALUES.includes(value as CategoryFilter);
}

export default function ShopScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const params = useLocalSearchParams<{ category?: string }>();
  const [selected, setSelected] = useState<CategoryFilter>(
    isCategoryFilter(params.category) ? params.category : 'all',
  );

  useEffect(() => {
    if (isCategoryFilter(params.category)) setSelected(params.category);
  }, [params.category]);
  const { status, products, reload } = useProducts();
  const visible = filterByCategory(products, selected);

  const openProduct = (product: Product) => router.push(`/product/${product.id}`);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <TopBar />
      <View style={styles.section}>
        <ScreenTitle title={t('shop_title')} />
        <CategoryChips value={selected} onChange={setSelected} />
      </View>
      <View style={styles.section}>
        {status === 'loading' && products.length === 0 ? (
          <ActivityIndicator color={colors.primary} style={styles.loader} />
        ) : status === 'error' && products.length === 0 ? (
          <ErrorState message={t('load_error')} onRetry={reload} />
        ) : visible.length === 0 ? (
          <Text style={styles.empty}>{t('shop_empty')}</Text>
        ) : (
          <ProductGrid products={visible} onPressProduct={openProduct} />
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
    maxWidth: 1200,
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
  empty: {
    ...typography.body,
    color: colors.neutral500,
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
});
