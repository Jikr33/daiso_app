import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CategoryChips, type CategoryFilter } from '@/components/CategoryChips';
import { ErrorState } from '@/components/ErrorState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ProductGrid } from '@/components/ProductGrid';
import { ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { CATEGORY_CODES, PAGE_SIZE } from '@/lib/catalog';
import { useCatalog } from '@/lib/products-store';
import { useLanguage } from '@/lib/i18n';
import { colors, spacing, typography } from '@/constants/theme';
import type { Product } from '@/lib/types';

function isCategoryCode(value: string | undefined): value is string {
  return !!value && (CATEGORY_CODES as readonly string[]).includes(value);
}

export default function ShopScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const params = useLocalSearchParams<{ category?: string }>();
  const [selected, setSelected] = useState<CategoryFilter>(
    isCategoryCode(params.category) ? params.category : 'all',
  );
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [serverRows, setServerRows] = useState<Product[]>([]);
  const { products, status, refreshing, refresh, queryServer, coverageComplete } = useCatalog();

  useEffect(() => {
    if (isCategoryCode(params.category)) setSelected(params.category);
  }, [params.category]);

  useEffect(() => {
    // New filter: show the first page again.
    setVisibleCount(PAGE_SIZE);
  }, [selected]);

  const filtered = useMemo(
    () => (selected === 'all' ? products : products.filter((product) => product.categoryLargeCd === selected)),
    [products, selected],
  );

  // Partial cache: one server query for a category with no local rows yet.
  useEffect(() => {
    setServerRows([]);
    if (selected === 'all' || filtered.length > 0 || coverageComplete) return;
    let active = true;
    queryServer({ category: selected }).then((rows) => {
      if (active) setServerRows(rows);
    });
    return () => {
      active = false;
    };
  }, [selected, filtered.length, coverageComplete, queryServer]);

  const display = filtered.length > 0 ? filtered : serverRows;
  const visible = display.slice(0, visibleCount);
  const refreshIds = useMemo(() => visible.map((product) => product.product_id), [visible]);
  const hasMore = display.length > visible.length;

  const openProduct = (product: Product) => router.push(`/product/${product.product_id}`);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => refresh(refreshIds)} />} >
      <TopBar />
      <View style={styles.section}>
        <ScreenTitle title={t('shop_title')} />
        <CategoryChips value={selected} onChange={setSelected} />
        <Text accessibilityRole="button" style={styles.refreshText} onPress={() => refresh(refreshIds)}>
          {t('refresh')}
        </Text>
      </View>
      <View style={styles.section}>
        {status !== 'ready' && products.length === 0 ? (
          status === 'error' ? (
            <ErrorState message={t('load_error')} onRetry={() => refresh(refreshIds)} />
          ) : (
            <ActivityIndicator color={colors.primary} style={styles.loader} />
          )
        ) : display.length === 0 ? (
          <Text style={styles.empty}>{t('shop_empty')}</Text>
        ) : (
          <>
            <Text style={styles.count}>{`${visible.length} / ${display.length}`}</Text>
            <ProductGrid products={visible} onPressProduct={openProduct} />
            {hasMore ? (
              <View style={styles.more}>
                <PrimaryButton
                  label={t('load_more')}
                  onPress={() => setVisibleCount((current) => current + PAGE_SIZE)}
                  variant="outline"
                />
              </View>
            ) : null}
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
  count: {
    ...typography.caption,
    color: colors.neutral500,
  },
  more: {
    paddingTop: spacing.sm,
  },
  refreshText: {
    ...typography.label,
    color: colors.primary,
  },
});
