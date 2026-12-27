import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import {
  installAuthRefreshRecovery,
  SUPABASE_AUTH_STORAGE_KEY,
  type StorageLike,
} from '@/lib/auth-recovery';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

const webLocalStorage: StorageLike | undefined =
  Platform.OS === 'web' && typeof localStorage !== 'undefined'
    ? {
        getItem: (key: string) => localStorage.getItem(key),
        setItem: (key: string, value: string) => {
          localStorage.setItem(key, value);
        },
        removeItem: (key: string) => {
          localStorage.removeItem(key);
        },
      }
    : undefined;

// Explicit storage adapter (root-cause fix): on native use AsyncStorage (the
// dependency existed but was not wired, so sessions were not persisted); on web
// use localStorage. This also gives the recovery handler a concrete storage to
// clear when a persisted refresh token is dead.
export const supabaseAuthStorage: StorageLike = webLocalStorage ?? AsyncStorage;

export const supabase = createClient(supabaseUrl!, supabaseAnonKey!, {
  auth: {
    storage: supabaseAuthStorage,
    storageKey: SUPABASE_AUTH_STORAGE_KEY,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
});

// Clear stale/dead refresh-token sessions and suppress only that specific
// GoTrueClient console.error noise (see lib/auth-recovery.ts).
installAuthRefreshRecovery({
  storage: supabaseAuthStorage,
  storageKey: SUPABASE_AUTH_STORAGE_KEY,
});
