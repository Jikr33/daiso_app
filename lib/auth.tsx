import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { fetchProfile, saveProfile, invalidateMyOrders } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { getGuestId, rotateGuestId } from '@/lib/identity';
import type { Profile } from '@/lib/types';

export type AuthErrorKey =
  | 'auth_err_exists'
  | 'auth_err_invalid'
  | 'auth_err_network'
  | 'auth_err_confirm'
  | 'auth_err_generic';

export type AuthResult = { error: AuthErrorKey | null };

const PHONE_SIGNIN_DOMAIN = 'phone.daisomall.app';

// Redirect targets only exist on web; on native the option is omitted.
function webRedirectTo(): string | undefined {
  return Platform.OS === 'web' && typeof location !== 'undefined' ? location.origin : undefined;
}

export function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length === 8 ? `976${digits}` : digits;
}

function phoneSigninEmail(phone: string): string {
  return `${normalizePhoneDigits(phone)}@${PHONE_SIGNIN_DOMAIN}`;
}

function mapAuthError(message: string): AuthErrorKey {
  const lower = message.toLowerCase();
  if (lower.includes('already registered') || lower.includes('already been registered')) return 'auth_err_exists';
  if (lower.includes('invalid login credentials')) return 'auth_err_invalid';
  if (lower.includes('failed to fetch') || lower.includes('network')) return 'auth_err_network';
  return 'auth_err_generic';
}

type ProfileDetails = {
  fullName: string;
  phone: string;
  contactEmail: string | null;
};

async function createAccount(signinEmail: string, password: string, details: ProfileDetails): Promise<AuthResult> {
  // DAISO-REWRITE-03: signup never blocks on email confirmation. When the
  // server issues a session immediately (confirmation disabled/optional) the
  // user lands logged-in and the profile row is written under that session.
  // When confirmation is required by policy (session null), signup still
  // succeeds; the profile heals after the user later confirms and signs in.
  const { data, error } = await supabase.auth.signUp({ email: signinEmail, password });
  if (error) return { error: mapAuthError(error.message) };
  if (data.session && data.user) {
    const saved = await saveProfile({ id: data.user.id, ...details });
    if (saved.error) return { error: 'auth_err_generic' };
  }
  return { error: null };
}

export function signUpWithPhone(details: ProfileDetails, password: string): Promise<AuthResult> {
  return createAccount(phoneSigninEmail(details.phone), password, details);
}

export function signUpWithEmail(email: string, details: ProfileDetails, password: string): Promise<AuthResult> {
  return createAccount(email, password, details);
}

async function signIn(email: string, password: string): Promise<AuthResult> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return { error: error ? mapAuthError(error.message) : null };
}

export function signInWithPhone(phone: string, password: string): Promise<AuthResult> {
  return signIn(phoneSigninEmail(phone), password);
}

export function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  return signIn(email, password);
}

export async function signInWithGoogle(): Promise<AuthResult> {
  const redirectTo = webRedirectTo();
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: redirectTo ? { redirectTo } : undefined,
  });
  return { error: error ? 'auth_err_generic' : null };
}

export async function sendPasswordReset(email: string): Promise<AuthResult> {
  const redirectTo = webRedirectTo();
  const { error } = await supabase.auth.resetPasswordForEmail(
    email,
    redirectTo ? { redirectTo } : undefined,
  );
  return { error: error ? mapAuthError(error.message) : null };
}

export async function setNewPassword(password: string): Promise<AuthResult> {
  const { error } = await supabase.auth.updateUser({ password });
  return { error: error ? mapAuthError(error.message) : null };
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}

export async function deleteAccount(): Promise<AuthResult> {
  const { error } = await supabase.functions.invoke('delete-account');
  if (error) return { error: 'auth_err_generic' };
  await supabase.auth.signOut();
  return { error: null };
}

/**
 * Same-device claim of guest orders on sign-in (DAISO-REWRITE-01).
 *
 * Mirrors Cream's claim_guest_orders_by_device: requires a real session but
 * does NOT require a verified phone or email. The guest id is rotated after a
 * successful claim so it cannot silently re-claim future guest orders, and the
 * orders cache is invalidated so the next refresh fetches claimed orders under
 * the real user id. Nothing in localStorage is cleared until a heal is proven.
 * Non-fatal: a failed claim or an undeployed RPC is swallowed and orders heal
 * on the next refresh.
 */
async function maybeClaimGuestOrders(): Promise<void> {
  let guestId: string | null = null;
  try {
    guestId = getGuestId();
  } catch {
    return;
  }
  if (!guestId) return;
  try {
    const { data, error } = await supabase.rpc('claim_guest_orders_by_device', {
      p_device_id: guestId,
    });
    if (error || data == null) return;
    const claimed =
      typeof data === 'number'
        ? data > 0
        : typeof data === 'object' && 'ok' in data
          ? (data as { ok?: number }).ok ?? false
          : false;
    if (claimed) {
      rotateGuestId();
      invalidateMyOrders();
    }
  } catch {
    // Non-fatal; orders heal on next refresh.
  }
}

type AuthContextValue = {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  recovering: boolean;
  setRecovering: (value: boolean) => void;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovering, setRecovering] = useState(false);

  const loadProfile = useCallback(async (userId: string | null) => {
    if (!userId) {
      setProfile(null);
      return;
    }
    const result = await fetchProfile(userId);
    setProfile(result.error ? null : result.data);
  }, []);

  useEffect(() => {
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      (async () => {
        setSession(nextSession);
        if (event === 'PASSWORD_RECOVERY') setRecovering(true);
        if (event === 'SIGNED_OUT') {
          setRecovering(false);
          setProfile(null);
        } else if (event === 'SIGNED_IN') {
          await loadProfile(nextSession?.user.id ?? null);
          await maybeClaimGuestOrders();
        } else if (event === 'INITIAL_SESSION' || event === 'USER_UPDATED') {
          // TOKEN_REFRESHED and friends cannot change the profile row.
          await loadProfile(nextSession?.user.id ?? null);
        }
        setLoading(false);
      })();
    });
    return () => listener.subscription.unsubscribe();
  }, [loadProfile]);

  const refreshProfile = useCallback(() => loadProfile(session?.user.id ?? null), [loadProfile, session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      profile,
      loading,
      recovering,
      setRecovering,
      refreshProfile,
    }),
    [session, profile, loading, recovering, refreshProfile],
  );

  return createElement(AuthContext.Provider, { value }, children);
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
