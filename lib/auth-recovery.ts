/**
 * Auth refresh recovery (DAISO-AUTH-REFRESH-FIX-2026-12-27).
 *
 * Root cause addressed: a stale/expired/revoked refresh token persisted in
 * storage makes GoTrueClient._recoverAndRefresh() fail. For non-retryable
 * errors the library logs console.error and removes the session; for
 * retryable/network errors it logs and leaves the dead session, so the error
 * recurs on the next recovery tick/visibility change. On native, the client
 * also lacked an explicit AsyncStorage adapter.
 *
 * This module (1) identifies invalid-refresh-token errors, (2) clears the
 * stale Supabase auth storage keys so the dead session cannot be retried, and
 * (3) filters ONLY that specific GoTrueClient noise from console.error so the
 * known-dead-token case is not spammed. It does NOT hide unrelated errors.
 */

export type StorageLike = {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
  removeItem(key: string): void | Promise<void>;
};

export const SUPABASE_AUTH_STORAGE_KEY = 'daisomall.supabase.auth';

const INVALID_REFRESH_PATTERNS = [
  'invalid refresh token',
  'refresh token not found',
  'refresh_token_not_found',
  // Live GoTrue (project yabivcvdgmggncpytcjs, 2026-12-27) answers a dead
  // refresh token with HTTP 400 { code: 'validation_failed',
  // message: 'Refresh token is not valid' } — different wording from the
  // library's own "Invalid Refresh Token" string, so match it explicitly.
  'refresh token is not valid',
  'refresh token is invalid',
];

export function isInvalidRefreshTokenError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { message?: unknown; code?: unknown; error_code?: unknown; name?: unknown };
  const message = typeof e.message === 'string' ? e.message.toLowerCase() : '';
  const code = typeof e.code === 'string' ? e.code.toLowerCase() : '';
  const errorCode = typeof e.error_code === 'string' ? e.error_code.toLowerCase() : '';
  const name = typeof e.name === 'string' ? e.name : '';
  if (name !== 'AuthApiError' && name !== 'AuthError') {
    // Still match the exact server payload shape defensively.
    const hay = `${message} ${code} ${errorCode}`;
    return INVALID_REFRESH_PATTERNS.some((p) => hay.includes(p));
  }
  const hay = `${message} ${code} ${errorCode}`;
  return INVALID_REFRESH_PATTERNS.some((p) => hay.includes(p));
}

export function getSupabaseAuthStorageKeys(storageKey: string): string[] {
  // supabase-js stores the session under the key, and may store code-verifier / user.
  return [storageKey, `${storageKey}-code-verifier`, `${storageKey}-user`];
}

export async function clearSupabaseAuthStorage(
  storage: StorageLike,
  storageKey: string,
): Promise<void> {
  const keys = getSupabaseAuthStorageKeys(storageKey);
  await Promise.all(keys.map((k) => Promise.resolve(storage.removeItem(k))));
}

/**
 * Installs a narrow console.error filter that drops ONLY the known
 * invalid-refresh-token noise from GoTrueClient._recoverAndRefresh, while
 * clearing the stale persisted session so it cannot recur. Returns a restore
 * function (useful for tests).
 */
export function installAuthRefreshRecovery(options: {
  storage: StorageLike;
  storageKey: string;
  consoleLike?: Pick<Console, 'error'>;
}): () => void {
  const consoleLike = options.consoleLike ?? console;
  const original = consoleLike.error.bind(consoleLike);
  let handling = false;

  const patched = (...args: unknown[]) => {
    const first = args[0];
    if (isInvalidRefreshTokenError(first)) {
      // Real fix: remove the dead session so the client cannot retry it.
      if (!handling) {
        handling = true;
        void Promise.resolve(clearSupabaseAuthStorage(options.storage, options.storageKey))
          .catch(() => {
            // Swallow: clearing is best-effort; never throw from console patch.
          })
          .finally(() => {
            handling = false;
          });
      }
      // Suppress only this specific known-noise error object.
      return;
    }
    return original(...(args as []));
  };

  (consoleLike as { error: (...a: unknown[]) => void }).error = patched;
  return () => {
    if ((consoleLike as { error: unknown }).error === patched) {
      (consoleLike as { error: typeof original }).error = original;
    }
  };
}
