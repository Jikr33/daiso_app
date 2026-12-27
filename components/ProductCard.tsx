import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ProductImage } from '@/components/ProductImage';
import { FavoriteHeart } from '@/components/FavoriteHeart';
import { useCatalog } from '@/lib/products-store';
import { inStock, priceMnt } from '@/lib/catalog';
import { useLanguage } from '@/lib/i18n';
import { formatMnt } from '@/lib/format';
import { colors, radius, shadows, spacing, typography } from '@/constants/theme';
import type { Product } from '@/lib/types';

type ProductCardProps = {
  product: Product;
  onPress: () => void;
};

export function ProductCard({ product, onPress }: ProductCardProps) {
  const { t } = useLanguage();
  const { rate, rateStatus } = useCatalog();
  const available = inStock(product);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={product.name}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.card,
        hovered && styles.cardHovered,
        pressed && styles.cardPressed,
      ]}>
      <View style={styles.imageWrap}>
        <ProductImage category={product.categoryLargeCd} imageUrl={product.image} />
        {/* DAISO-REWRITE-08: heart toggle, top-right on every card. */}
        <View style={styles.heartWrap} pointerEvents="box-none">
          <FavoriteHeart productId={product.product_id} />
        </View>
        {product.isNew === 1 && available && (
          <View style={styles.newBadge}>
            <Text style={styles.newBadgeText}>NEW</Text>
          </View>
        )}
        {!available && (
          <View style={styles.soldOutBadge}>
            <Text style={styles.soldOutText}>{t('out_of_stock')}</Text>
          </View>
        )}
      </View>
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>
        <Text style={styles.price}>
          {rateStatus === 'ready'
            ? formatMnt(priceMnt(product, rate ?? 0))
            : rateStatus === 'loading'
              ? t('price_loading')
              : t('price_unavailable')}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.neutral200,
    transitionDuration: '200ms',
    transitionProperty: ['transform', 'box-shadow'],
  } as object,
  cardHovered: {
    ...shadows.raised,
    transform: [{ translateY: -2 }],
  },
  cardPressed: {
    transform: [{ scale: 0.98 }],
  },
  heartWrap: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
  },
  imageWrap: {
    aspectRatio: 1,
    backgroundColor: colors.neutral100,
  },
  soldOutBadge: {
    position: 'absolute',
    top: spacing.xs,
    left: spacing.xs,
    backgroundColor: colors.neutral900,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.xs,
    paddingVertical: 4,
  },
  newBadge: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.xs,
    paddingVertical: 4,
  },
  newBadgeText: {
    ...typography.caption,
    color: colors.white,
  },
  soldOutText: {
    ...typography.caption,
    color: colors.white,
  },
  body: {
    padding: spacing.xs + 4,
    gap: 4,
  },
  name: {
    ...typography.bodyStrong,
    fontSize: 15,
    lineHeight: 18,
    minHeight: 36,
    color: colors.neutral900,
  },
  price: {
    ...typography.price,
    color: colors.primary,
  },
});
