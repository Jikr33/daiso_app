import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState } from '@/components/ErrorState';
import { Field } from '@/components/Field';
import { ProductGrid } from '@/components/ProductGrid';
import { BackLink, ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { useProducts } from '@/hooks/useProducts';
import { useLanguage } from '@/lib/i18n';
import { colors, spacing, typography } from '@/constants/theme';
import type { Product } from '@/lib/types';

export default function SearchScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const { status, products, reload } = useProducts();

  const results = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (value.length === 0) return [];
    return products.filter((product: Product) =>
      [product.name_en, product.name_mn, product.description_en, product.description_mn]
        .join(' ')
        .toLowerCase()
        .includes(value),
    );
  }, [products, query]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <TopBar />
      <View style={styles.section}>
        <BackLink label={t('back')} onPress={() => router.back()} />
        <ScreenTitle title={t('search_title')} />
        <Field label={t('search_label')} value={query} onChangeText={setQuery} placeholder={t('search_placeholder')} />
      </View>
      <View style={styles.section}>
        {status === 'loading' && products.length === 0 ? (
          <ActivityIndicator color={colors.primary} style={styles.loader} />
        ) : status === 'error' && products.length === 0 ? (
          <ErrorState message={t('load_error')} onRetry={reload} />
        ) : query.trim().length === 0 ? (
          <Text style={styles.hint}>{t('search_hint')}</Text>
        ) : results.length === 0 ? (
          <Text style={styles.hint}>{t('search_no_results')}</Text>
        ) : (
          <ProductGrid
            products={results}
            onPressProduct={(product) => router.push(`/product/${product.id}`)}
          />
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
});
