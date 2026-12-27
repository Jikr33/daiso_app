import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ProductCard } from '@/components/ProductCard';
import { SIMILAR_LIMIT, selectSimilarProducts } from '@/lib/similar';
import { useCatalog } from '@/lib/products-store';
import { useLanguage } from '@/lib/i18n';
import { spacing, typography } from '@/constants/theme';
import type { Product } from '@/lib/types';

type SimilarProductsProps = {
  current: Product;
};

/**
 * "You may also like" section (DAISO-REWRITE-07). Pure client-side selection
 * over the local catalogue (lib/similar.ts): same category first, then price
 * band, in-stock preferred, current product excluded, explicit load-more
 * pagination. The whole section renders nothing when there are no candidates.
 */
export function SimilarProducts({ current }: SimilarProductsProps) {
  const router = useRouter();
  const { t } = useLanguage();
  const { products } = useCatalog();
  const [visibleCount, setVisibleCount] = useState(SIMILAR_LIMIT);

  const all = useMemo(
    () => selectSimilarProducts(current, products, { limit: Number.MAX_SAFE_INTEGER, offset: 0 }),
    [current, products],
  );
  const visible = all.items.slice(0, visibleCount);
  const hasMore = visibleCount < all.items.length;

  // Contract: hide the whole section when no candidates exist.
  if (visible.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text style={styles.title}>{t('similar_title')}</Text>
      <View style={styles.grid}>
        {visible.map((item) => (
          <View key={item.product.product_id} style={styles.cell}>
            <ProductCard
              product={item.product}
              onPress={() =>
                router.push({
                  pathname: '/product/[id]',
                  params: { id: item.product.product_id },
                })
              }
            />
          </View>
        ))}
      </View>
      {hasMore ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('load_more')}
          onPress={() => setVisibleCount((count) => count + SIMILAR_LIMIT)}
          style={styles.moreButton}>
          <Text style={styles.moreText}>{t('load_more')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  title: {
    ...typography.subheading,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  cell: {
    width: '47%',
    flexGrow: 1,
  },
  moreButton: {
    alignSelf: 'flex-start',
  },
  moreText: {
    ...typography.label,
    textDecorationLine: 'underline',
  },
});
