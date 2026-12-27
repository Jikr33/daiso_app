/**
 * Favorites logic (DAISO-REWRITE-08-FAVORITES).
 *
 * Pure functions: storage-key building per identity, guest/account merge
 * (union, no duplicates), toggle and remove. Persistence uses lib/storage
 * readJson/writeJson exactly like the cart; guests are scoped by the device
 * guest id (lib/identity), accounts by the real user id.
 *
 * NOTE (server validation): with no prod DB changes allowed, favorites persist
 * locally and merge-on-login runs over the two local stores. The
 * server-validated path (table + RLS + merge RPC taking the user from
 * auth.uid(), never a client field) ships as the migration artifact
 * supabase/migrations/20261227120000_favorites.sql and needs owner approval to
 * apply; until then the client-side merge is the behavior.
 */

export const FAVORITES_KEY_PREFIX = 'daisomall.favorites';

export type FavoritesIdentity = {
  userId: string | null;
  guestId: string | null;
};

/** Storage key for one identity: user id outranks guest id, like orders. */
export function favoritesKey(identity: FavoritesIdentity): string {
  const userId = identity.userId?.trim();
  if (userId) return `${FAVORITES_KEY_PREFIX}.user.${userId}`;
  const guestId = identity.guestId?.trim();
  if (guestId) return `${FAVORITES_KEY_PREFIX}.guest.${guestId}`;
  return `${FAVORITES_KEY_PREFIX}.anon`;
}

/** Union of account + guest favorites preserving order, never duplicating. */
export function mergeFavoriteIds(userIds: string[], guestIds: string[]): string[] {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const id of [...userIds, ...guestIds]) {
    const trimmed = typeof id === 'string' ? id.trim() : '';
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    merged.push(trimmed);
  }
  return merged;
}

/** Toggle: adds when absent, removes when present. */
export function toggleFavoriteId(ids: string[], productId: string): string[] {
  const trimmed = productId.trim();
  if (ids.includes(trimmed)) return ids.filter((id) => id !== trimmed);
  return [...ids, trimmed];
}

/** Remove one product id. */
export function removeFavoriteId(ids: string[], productId: string): string[] {
  const trimmed = productId.trim();
  return ids.filter((id) => id !== trimmed);
}
