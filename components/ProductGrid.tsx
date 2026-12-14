import { useWindowDimensions, View, StyleSheet } from 'react-native';
import { ProductCard } from '@/components/ProductCard';
import { spacing } from '@/constants/theme';
import type { Product } from '@/lib/types';

type ProductGridProps = {
  products: Product[];
  onPressProduct: (product: Product) => void;
};

function columnsForWidth(width: number): number {
  if (width >= 960) return 4;
  if (width >= 620) return 3;
  return 2;
}

export function ProductGrid({ products, onPressProduct }: ProductGridProps) {
  const { width } = useWindowDimensions();
  const columns = columnsForWidth(width);

  const rows: Product[][] = [];
  for (let index = 0; index < products.length; index += columns) {
    rows.push(products.slice(index, index + columns));
  }

  return (
    <View style={styles.grid}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.row}>
          {row.map((product) => (
            <View key={product.product_id} style={{ flex: 1 }}>
              <ProductCard product={product} onPress={() => onPressProduct(product)} />
            </View>
          ))}
          {Array.from({ length: columns - row.length }).map((_, index) => (
            <View key={`spacer-${index}`} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
