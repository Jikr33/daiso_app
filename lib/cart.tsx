import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { readJson, writeJson } from '@/lib/storage';
import { MAX_PER_ORDER } from '@/lib/quantity';
import type { CartItem } from '@/lib/types';

const CART_KEY = 'daisomall.cart';
// DAISO-REWRITE-05: the flat per-line cap is the spec's 1000; per-product
// clamping against products.quantity happens at the call sites that know the
// product (product page, cart screen) and again server-side in place_order.
const MAX_QUANTITY = MAX_PER_ORDER;

type CartContextValue = {
  items: CartItem[];
  itemCount: number;
  addItem: (productId: string, quantity?: number, variantId?: string | null) => void;
  setQuantity: (productId: string, quantity: number, variantId?: string | null) => void;
  removeItem: (productId: string, variantId?: string | null) => void;
  clear: () => void;
};

/**
 * Line identity: product + optional variant (Option B). Legacy stored carts
 * (no variantId) keep working: undefined maps to the same '' key.
 */
function lineKey(productId: string, variantId?: string | null): string {
  return `${productId}:${variantId ?? ''}`;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setItems(readJson<CartItem[]>(CART_KEY, []));
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) writeJson(CART_KEY, items);
  }, [items, loaded]);

  const addItem = useCallback((productId: string, quantity = 1, variantId?: string | null) => {
    const amount = Math.min(Math.max(Math.round(quantity), 1), MAX_QUANTITY);
    const key = lineKey(productId, variantId);
    setItems((current) => {
      const existing = current.find((item) => lineKey(item.productId, item.variantId) === key);
      if (!existing) return [...current, { productId, variantId: variantId ?? null, quantity: amount }];
      return current.map((item) =>
        lineKey(item.productId, item.variantId) === key
          ? { ...item, quantity: Math.min(item.quantity + amount, MAX_QUANTITY) }
          : item,
      );
    });
  }, []);

  const setQuantity = useCallback(
    (productId: string, quantity: number, variantId?: string | null) => {
      const next = Math.min(Math.max(Math.round(quantity), 1), MAX_QUANTITY);
      const key = lineKey(productId, variantId);
      setItems((current) =>
        current.map((item) =>
          lineKey(item.productId, item.variantId) === key ? { ...item, quantity: next } : item,
        ),
      );
    },
    [],
  );

  const removeItem = useCallback((productId: string, variantId?: string | null) => {
    const key = lineKey(productId, variantId);
    setItems((current) =>
      current.filter((item) => lineKey(item.productId, item.variantId) !== key),
    );
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
      addItem,
      setQuantity,
      removeItem,
      clear,
    }),
    [items, addItem, setQuantity, removeItem, clear],
  );

  return createElement(CartContext.Provider, { value }, children);
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside CartProvider');
  return context;
}
