import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { readJson, writeJson } from '@/lib/storage';
import { favoritesKey, mergeFavoriteIds, removeFavoriteId, toggleFavoriteId } from '@/lib/favorites';
import { getGuestId } from '@/lib/identity';
import { useAuth } from '@/lib/auth';

type FavoritesContextValue = {
  ids: string[];
  count: number;
  toggle: (productId: string) => void;
  remove: (productId: string) => void;
};

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

/**
 * Favorites persistence (DAISO-REWRITE-08). Local persistence scoped by
 * identity: signed-in users get `favorites.user.<id>`, guests
 * `favorites.guest.<guestId>` (lib/identity device id, read-only). On sign-in
 * the guest list merges into the account list (union, no duplicates) and the
 * guest list is cleared. Same writeJson/readJson layer as the cart.
 */
export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const [ids, setIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const lastUserRef = useRef<string | null>(null);

  // Load for the active identity; on login transition merge guest -> account.
  useEffect(() => {
    if (loading) return;
    const userId = user?.id ?? null;
    // The device guest id is always resolved: the merge-on-login branch below
    // needs the guest key even though the signed-in identity is the user.
    const deviceGuestId = getGuestId();
    const guestId = userId ? null : deviceGuestId;
    const accountIds = userId ? readJson<string[]>(favoritesKey({ userId, guestId: null }), []) : [];
    const previousUser = lastUserRef.current;
    lastUserRef.current = userId;

    if (userId && previousUser === null && ready) {
      // Sign-in happened while running: merge guest favorites into the
      // account list (no duplicates), persist, then clear the guest list.
      const guestIds = readJson<string[]>(favoritesKey({ userId: null, guestId: deviceGuestId }), []);
      const merged = mergeFavoriteIds(accountIds, guestIds);
      writeJson(favoritesKey({ userId, guestId: null }), merged);
      writeJson(favoritesKey({ userId: null, guestId: deviceGuestId }), []);
      setIds(merged);
      setReady(true);
      return;
    }

    setIds(accountIds.length > 0 || userId ? accountIds : readJson<string[]>(favoritesKey({ userId: null, guestId }), []));
    setReady(true);
  }, [user, loading, ready]);

  // Persist whenever the list changes for the current identity.
  useEffect(() => {
    if (!ready) return;
    const userId = user?.id ?? null;
    const guestId = userId ? null : getGuestId();
    writeJson(favoritesKey({ userId, guestId }), ids);
  }, [ids, ready, user]);

  const toggle = useCallback((productId: string) => {
    setIds((current) => toggleFavoriteId(current, productId));
  }, []);

  const remove = useCallback((productId: string) => {
    setIds((current) => removeFavoriteId(current, productId));
  }, []);

  const value = useMemo<FavoritesContextValue>(
    () => ({ ids, count: ids.length, toggle, remove }),
    [ids, toggle, remove],
  );

  return createElement(FavoritesContext.Provider, { value }, children);
}

export function useFavorites(): FavoritesContextValue {
  const context = useContext(FavoritesContext);
  if (!context) throw new Error('useFavorites must be used inside FavoritesProvider');
  return context;
}
