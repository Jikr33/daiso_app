import { Pressable, StyleSheet } from 'react-native';
import { Heart } from 'lucide-react-native';
import { useFavorites } from '@/lib/favorites-store';
import { colors } from '@/constants/theme';

type FavoriteHeartProps = {
  productId: string;
  label?: string;
  size?: number;
};

/** Heart toggle overlay for product cards (top-right, DAISO-REWRITE-08). */
export function FavoriteHeart({ productId, label, size = 18 }: FavoriteHeartProps) {
  const { ids, toggle } = useFavorites();
  const active = ids.includes(productId);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? 'favorite'}
      accessibilityState={{ selected: active }}
      testID={`favorite-heart-${productId}`}
      onPress={() => toggle(productId)}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.heart,
        hovered && styles.heartHovered,
        pressed && styles.heartPressed,
      ]}>
      <Heart
        size={size}
        color={active ? colors.accent : colors.neutral500}
        fill={active ? colors.accent : 'transparent'}
        strokeWidth={2}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heart: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
  },
  heartHovered: {
    backgroundColor: '#ffffff',
  },
  heartPressed: {
    opacity: 0.85,
  },
});
