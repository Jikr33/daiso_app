import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { readJson, writeJson } from '@/lib/storage';
import type { CartItem } from '@/lib/types';

const CART_KEY = 'daisomall.cart';
const MAX_QUANTITY = 99;

type CartContextValue = {
  items: CartItem[];
  itemCount: number;
  addItem: (productId: string, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clear: () => void;
};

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

  const addItem = useCallback((productId: string, quantity = 1) => {
    const amount = Math.min(Math.max(Math.round(quantity), 1), MAX_QUANTITY);
    setItems((current) => {
      const existing = current.find((item) => item.productId === productId);
      if (!existing) return [...current, { productId, quantity: amount }];
      return current.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.min(item.quantity + amount, MAX_QUANTITY) }
          : item,
      );
    });
  }, []);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    const next = Math.min(Math.max(Math.round(quantity), 1), MAX_QUANTITY);
    setItems((current) =>
      current.map((item) => (item.productId === productId ? { ...item, quantity: next } : item)),
    );
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((current) => current.filter((item) => item.productId !== productId));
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
