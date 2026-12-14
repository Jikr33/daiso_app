import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Catalogue cache storage.
 * Native: AsyncStorage. Web: IndexedDB, because localStorage (the AsyncStorage
 * web backend) is capped at a few MB and the full catalogue is ~20 MB.
 * Both expose the same get/set/remove contract.
 */

const DB_NAME = 'daiso-catalog';
const DB_STORE = 'kv';

function hasIndexedDb(): boolean {
  return Platform.OS === 'web' && typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(DB_STORE)) request.result.createObjectStore(DB_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function idbGet(key: string): Promise<string | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readonly');
    const request = tx.objectStore(DB_STORE).get(key);
    request.onsuccess = () => resolve((request.result as string | undefined) ?? null);
    request.onerror = () => reject(request.error);
  });
}

async function idbSet(key: string, value: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbRemove(key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function catalogStorageLabel(): string {
  return hasIndexedDb() ? 'indexeddb' : 'asyncstorage';
}

export async function catalogStorageGet(key: string): Promise<string | null> {
  if (hasIndexedDb()) return idbGet(key);
  return AsyncStorage.getItem(key);
}

export async function catalogStorageSet(key: string, value: string): Promise<void> {
  if (hasIndexedDb()) return idbSet(key, value);
  return AsyncStorage.setItem(key, value);
}

export async function catalogStorageRemove(key: string): Promise<void> {
  if (hasIndexedDb()) return idbRemove(key);
  return AsyncStorage.removeItem(key);
}
