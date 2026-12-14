import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState } from '@/components/ErrorState';
import { Field } from '@/components/Field';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ProductGrid } from '@/components/ProductGrid';
import { BackLink, ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { PAGE_SIZE } from '@/lib/catalog';
import { useCatalog } from '@/lib/products-store';
import { useLanguage } from '@/lib/i18n';
import { colors, spacing, typography } from '@/constants/theme';
import type { Product } from '@/lib/types';

export default function SearchScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [serverRows, setServerRows] = useState<Product[]>([]);
  const { products, status, refreshing, refresh, queryServer, coverageComplete } = useCatalog();

  const localResults = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (value.length === 0) return [];
    return products.filter((product) => product.name.toLowerCase().includes(value));
  }, [products, query]);

  // Partial cache: one server query when the local store has no row for it.
  useEffect(() => {
    setServerRows([]);
    const value = query.trim();
    if (!value || localResults.length > 0 || coverageComplete) return;
    let active = true;
    const timer = setTimeout(async () => {
      const rows = await queryServer({ search: value });
      if (active) setServerRows(rows);
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, localResults.length, coverageComplete, queryServer]);

  const results = localResults.length > 0 ? localResults : serverRows;
  const visible = results.slice(0, visibleCount);
  const refreshIds = useMemo(() => visible.map((product) => product.product_id), [visible]);
  const hasMore = results.length > visible.length;

  const idle = query.trim().length === 0;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => refresh(refreshIds)} />} >
      <TopBar />
      <View style={styles.section}>
        <BackLink label={t('back')} onPress={() => router.back()} />
        <ScreenTitle title={t('search_title')} />
        <Field
          label={t('search_label')}
          value={query}
          onChangeText={(value) => {
            setQuery(value);
            setVisibleCount(PAGE_SIZE);
          }}
          placeholder={t('search_placeholder')}
        />
        <Text accessibilityRole="button" style={styles.refreshText} onPress={() => refresh(refreshIds)}>
          {t('refresh')}
        </Text>
      </View>
      <View style={styles.section}>
        {idle ? (
          <Text style={styles.hint}>{t('search_hint')}</Text>
        ) : status !== 'ready' && products.length === 0 ? (
          status === 'error' ? (
            <ErrorState message={t('load_error')} onRetry={() => refresh(refreshIds)} />
          ) : (
            <ActivityIndicator color={colors.primary} style={styles.loader} />
          )
        ) : results.length === 0 ? (
          <Text style={styles.hint}>{t('search_no_results')}</Text>
        ) : (
          <>
            <Text style={styles.count}>{`${visible.length} / ${results.length}`}</Text>
            <ProductGrid
              products={visible}
              onPressProduct={(product) => router.push(`/product/${product.product_id}`)}
            />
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
  hint: {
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
