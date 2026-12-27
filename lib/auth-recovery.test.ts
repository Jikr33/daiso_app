import { describe, expect, it, vi } from 'vitest';
import {
  SUPABASE_AUTH_STORAGE_KEY,
  clearSupabaseAuthStorage,
  getSupabaseAuthStorageKeys,
  installAuthRefreshRecovery,
  isInvalidRefreshTokenError,
} from './auth-recovery';

function memoryStorage(seed: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(seed));
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

describe('auth-recovery (DAISO-AUTH-REFRESH-FIX-2026-12-27)', () => {
  it('identifies the exact invalid-refresh-token AuthApiError shape', () => {
    // Exact shape reproduced from GoTrueClient._recoverAndRefresh failure:
    // AuthApiError message="Invalid Refresh Token: Refresh Token Not Found" status=400
    const err = Object.assign(new Error('Invalid Refresh Token: Refresh Token Not Found'), {
      name: 'AuthApiError',
      status: 400,
      code: 'refresh_token_not_found',
    });
    expect(isInvalidRefreshTokenError(err)).toBe(true);
  });

  it('identifies invalid_grant / refresh_token_not_found variants', () => {
    expect(
      isInvalidRefreshTokenError({
        name: 'AuthApiError',
        message: 'Invalid Refresh Token: Refresh Token Not Found',
        status: 400,
      }),
    ).toBe(true);
    expect(
      isInvalidRefreshTokenError({
        name: 'AuthError',
        code: 'refresh_token_not_found',
        message: 'refresh failed',
      }),
    ).toBe(true);
  });

  it('identifies the live GoTrue 2026-12-27 refresh rejection shape', () => {
    // Reproduced live against project yabivcvdgmggncpytcjs:
    // HTTP 400 { code: 'validation_failed', message: 'Refresh token is not valid' }
    const err = Object.assign(new Error('Refresh token is not valid'), {
      name: 'AuthApiError',
      status: 400,
      code: 'validation_failed',
    });
    expect(isInvalidRefreshTokenError(err)).toBe(true);
  });

  it('does not classify unrelated errors as invalid-refresh-token', () => {
    expect(isInvalidRefreshTokenError(new Error('Network request failed'))).toBe(false);
    expect(isInvalidRefreshTokenError({ name: 'AuthRetryableFetchError', message: 'fetch failed', status: 0 })).toBe(false);
    expect(isInvalidRefreshTokenError(null)).toBe(false);
    expect(isInvalidRefreshTokenError('oops')).toBe(false);
  });

  it('clears the supabase auth storage keys (stale session removal)', async () => {
    const storage = memoryStorage({
      [SUPABASE_AUTH_STORAGE_KEY]: JSON.stringify({ refresh_token: 'dead', expires_at: 1 }),
      [`${SUPABASE_AUTH_STORAGE_KEY}-code-verifier`]: 'verifier',
      [`${SUPABASE_AUTH_STORAGE_KEY}-user`]: JSON.stringify({ id: 'u1' }),
      'unrelated': 'keep',
    });

    await clearSupabaseAuthStorage(storage, SUPABASE_AUTH_STORAGE_KEY);

    expect(storage.map.has(SUPABASE_AUTH_STORAGE_KEY)).toBe(false);
    expect(storage.map.has(`${SUPABASE_AUTH_STORAGE_KEY}-code-verifier`)).toBe(false);
    expect(storage.map.has(`${SUPABASE_AUTH_STORAGE_KEY}-user`)).toBe(false);
    expect(storage.map.get('unrelated')).toBe('keep');
  });

  it('reports the full key set for the configured storageKey', () => {
    expect(getSupabaseAuthStorageKeys('k')).toEqual(['k', 'k-code-verifier', 'k-user']);
  });

  it('stale-session scenario: invalid refresh token error is cleared from storage and not console.error-spammed', async () => {
    // Reproduces the root cause: a stale refresh token persisted in storage.
    const storage = memoryStorage({
      [SUPABASE_AUTH_STORAGE_KEY]: JSON.stringify({
        access_token: 'bad',
        refresh_token: 'bad-refresh',
        expires_at: 1,
        token_type: 'bearer',
        user: { id: 'u1' },
      }),
    });
    const errors: unknown[][] = [];
    const consoleLike = {
      error: (...args: unknown[]) => {
        errors.push(args);
      },
    };

    const restore = installAuthRefreshRecovery({
      storage,
      storageKey: SUPABASE_AUTH_STORAGE_KEY,
      consoleLike,
    });

    const staleErr = Object.assign(new Error('Invalid Refresh Token: Refresh Token Not Found'), {
      name: 'AuthApiError',
      status: 400,
      code: 'refresh_token_not_found',
    });

    // Simulate GoTrueClient._recoverAndRefresh() logging the refresh failure.
    consoleLike.error(staleErr);
    // Unrelated errors must still surface.
    const other = new Error('something else');
    consoleLike.error(other);

    // Allow the async storage clear to run.
    await new Promise((r) => setTimeout(r, 0));

    // Real fix: stale session removed so it cannot be retried.
    expect(storage.map.has(SUPABASE_AUTH_STORAGE_KEY)).toBe(false);
    // Noise suppression is scoped: only the stale-refresh error was filtered.
    expect(errors.length).toBe(1);
    expect(errors[0][0]).toBe(other);

    restore();
  });

  it('restores original console.error on teardown', () => {
    const storage = memoryStorage();
    const original = vi.fn();
    const consoleLike = { error: original };
    const restore = installAuthRefreshRecovery({ storage, storageKey: SUPABASE_AUTH_STORAGE_KEY, consoleLike });
    const patched = consoleLike.error;
    expect(patched).not.toBe(original);
    restore();
    expect(consoleLike.error).not.toBe(patched);
    // Behaviorally: calling error after restore reaches original.
    consoleLike.error('after-restore');
    expect(original).toHaveBeenCalledWith('after-restore');
  });
});
