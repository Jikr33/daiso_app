import { useCallback, useEffect, useState } from 'react';
import { fetchProducts } from '@/lib/api';
import type { Product } from '@/lib/types';

type ProductsState =
  | { status: 'loading'; products: Product[] }
  | { status: 'ready'; products: Product[] }
  | { status: 'error'; products: Product[] };

export function useProducts() {
  const [state, setState] = useState<ProductsState>({ status: 'loading', products: [] });

  const load = useCallback(async () => {
    setState((current) => ({ status: 'loading', products: current.products }));
    const result = await fetchProducts();
    if (result.error !== null) {
      setState((current) => ({ status: 'error', products: current.products }));
      return;
    }
    setState({ status: 'ready', products: result.data });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load };
}
