import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { ProductPlaceholder } from '@/components/ProductPlaceholder';
import type { Category } from '@/lib/types';

type ProductImageProps = {
  category: Category;
  imageUrl?: string | null;
  compact?: boolean;
};

/** Renders the product photo when a real http(s) URL exists; otherwise the
 * category placeholder. Falls back automatically if the image fails to load. */
export function ProductImage({ category, imageUrl, compact = false }: ProductImageProps) {
  const [failed, setFailed] = useState(false);
  const uri = imageUrl?.trim();
  const showImage = !!uri && /^https?:\/\//i.test(uri) && !failed;

  if (!showImage) return <ProductPlaceholder category={category} compact={compact} />;

  return (
    <View style={styles.wrap}>
      <Image
        source={{ uri }}
        style={styles.image}
        resizeMode="cover"
        onError={() => setFailed(true)}
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    height: '100%',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
