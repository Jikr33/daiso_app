import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ProductImage } from '@/components/ProductImage';
import { useLanguage } from '@/lib/i18n';
import { formatMnt } from '@/lib/format';
import { colors, radius, shadows, spacing, typography } from '@/constants/theme';
import type { Product } from '@/lib/types';

type ProductCardProps = {
  product: Product;
  onPress: () => void;
};

export function ProductCard({ product, onPress }: ProductCardProps) {
  const { language, t } = useLanguage();
  const name = language === 'mn' ? product.name_mn : product.name_en;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.card,
        hovered && styles.cardHovered,
        pressed && styles.cardPressed,
      ]}>
      <View style={styles.imageWrap}>
        <ProductImage category={product.category} imageUrl={product.image_url} />
        {!product.in_stock && (
          <View style={styles.soldOutBadge}>
            <Text style={styles.soldOutText}>{t('out_of_stock')}</Text>
          </View>
        )}
      </View>
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={2}>
          {name}
        </Text>
        <Text style={styles.price}>{formatMnt(product.price_mnt)}</Text>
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
