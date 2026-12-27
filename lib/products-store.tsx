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
import { fetchExchangeRate } from '@/lib/api';
import { catalogStorageGet, catalogStorageSet } from '@/lib/catalog-storage';
import { supabase } from '@/lib/supabase';
import type { Product } from '@/lib/types';

/**
 * Catalogue cache with a chunk ledger.
 * Chunks are positional over product_id ascending, CHUNK_SIZE rows each.
 * Every app start syncs exactly ONE chunk: the stalest one, never the same
 * chunk twice in a row. Filters and search run over the local rows.
 */

const CACHE_KEY = 'daiso.catalog.v2'; // v2 adds products.quantity (DAISO-REWRITE-05)
const CHUNK_SIZE = 3000;
const PAGE_SIZE = 1000;
const DEFAULT_TOTAL_CHUNKS = 10; // 29,993 rows / 3,000, replaced by the live count
const MAX_JSON_BYTES = 25 * 1024 * 1024;

// Live public.products has no `quantity` column; its stock-count column is
// `stock` (bigint, nullable → unknown/available). PostgREST aliases it to the
// app's `quantity` field so the contract-05 rules keep one shape everywhere.
// Selecting a non-existent `quantity` made every catalogue query fail (400
// 42703) and left the shop grid stuck on the error state.
const PRODUCT_COLUMNS =
  'product_id, name, price, image, sold_out, quantity:stock, categoryLargeCd, isNew, pickupAvailable, onlyPickup, deliveryPds, deliveryPickup, deliveryMass';

type RowTuple = [
  string,
  string,
  number,
  string | null,
  number | null,
  number | null,
  string | null,
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
];

type ChunkEntry = { fetchedAt: string; lastProductId: string | null; revalidatedAt?: string; rows: RowTuple[] };

type Ledger = {
  version: 1;
  updatedAt: string;
  exchangeRate: number | null;
  totalCount: number | null;
  lastChunk: number | null;
  chunks: Record<string, ChunkEntry>;
};

function toTuple(product: Product): RowTuple {
  return [
    product.product_id,
    product.name,
    product.price,
    product.image,
    product.sold_out,
    product.quantity,
    product.categoryLargeCd,
    product.isNew,
    product.pickupAvailable,
    product.onlyPickup,
    product.deliveryPds,
    product.deliveryPickup,
    product.deliveryMass,
  ];
}

function fromTuple(row: RowTuple): Product {
  return {
    id: row[0],
    product_id: row[0],
    name: row[1],
    price: row[2],
    image: row[3],
    sold_out: row[4],
    quantity: row[5],
    categoryLargeCd: row[6],
    isNew: row[7],
    pickupAvailable: row[8],
    onlyPickup: row[9],
    deliveryPds: row[10],
    deliveryPickup: row[11],
    deliveryMass: row[12],
  };
}

function emptyLedger(): Ledger {
  return {
    version: 1,
    updatedAt: '',
    exchangeRate: null,
    totalCount: null,
    lastChunk: null,
    chunks: {},
  };
}

function parseLedger(raw: string): Ledger {
  const parsed = JSON.parse(raw) as Partial<Ledger>;
  if (!parsed || parsed.version !== 1 || typeof parsed.chunks !== 'object' || parsed.chunks === null) {
    throw new Error('invalid cache');
  }
  const chunks: Record<string, ChunkEntry> = {};
  for (const [index, entry] of Object.entries(parsed.chunks)) {
    if (!entry || !Array.isArray(entry.rows)) continue;
    chunks[index] = {
      fetchedAt: typeof entry.fetchedAt === 'string' ? entry.fetchedAt : '',
      lastProductId: typeof entry.lastProductId === 'string' ? entry.lastProductId : null,
      rows: entry.rows.filter((row): row is RowTuple => Array.isArray(row) && typeof row[0] === 'string'),
    };
  }
  return {
    version: 1,
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    exchangeRate:
      typeof parsed.exchangeRate === 'number' && parsed.exchangeRate > 0 ? parsed.exchangeRate : null,
    totalCount: typeof parsed.totalCount === 'number' ? parsed.totalCount : null,
    lastChunk: typeof parsed.lastChunk === 'number' ? parsed.lastChunk : null,
    chunks,
  };
}

function flatRows(ledger: Ledger): Product[] {
  const rows: Product[] = [];
  const indexes = Object.keys(ledger.chunks)
    .map(Number)
    .sort((a, b) => a - b);
  for (const index of indexes) {
    for (const row of ledger.chunks[String(index)].rows) rows.push(fromTuple(row));
  }
  return rows;
}

export type CatalogStatus = 'hydrating' | 'loading' | 'ready' | 'error';

type CatalogContextValue = {
  products: Product[];
  status: CatalogStatus;
  error: string | null;
  rate: number | null;
  rateStatus: 'loading' | 'ready' | 'error';
  refreshing: boolean;
  syncedChunks: number;
  totalChunks: number;
  coverageComplete: boolean;
  lastSyncedChunk: number | null;
  refresh: (visibleProductIds?: string[]) => void;
  queryServer: (query: { search?: string; category?: string | null }) => Promise<Product[]>;
  fetchOne: (productId: string) => Promise<Product | null>;
};

const CatalogContext = createContext<CatalogContextValue | null>(null);

let passCounter = 0;

export function CatalogProvider({ children }: { children: ReactNode }) {
  const ledgerRef = useRef<Ledger>(emptyLedger());
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<CatalogStatus>('hydrating');
  const [error, setError] = useState<string | null>(null);
  const [rate, setRate] = useState<number | null>(null);
  const [rateStatus, setRateStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [syncedChunks, setSyncedChunks] = useState(0);
  const [totalChunks, setTotalChunks] = useState(DEFAULT_TOTAL_CHUNKS);
  const [lastSyncedChunk, setLastSyncedChunk] = useState<number | null>(null);

  const controllerRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  const syncingRef = useRef(false);
  const rateFetchedRef = useRef(false);
  const singleCacheRef = useRef<Map<string, Product>>(new Map());

  const publish = useCallback(() => {
    const ledger = ledgerRef.current;
    setProducts(flatRows(ledger));
    setSyncedChunks(Object.keys(ledger.chunks).length);
    setTotalChunks(ledger.totalCount ? Math.ceil(ledger.totalCount / CHUNK_SIZE) : DEFAULT_TOTAL_CHUNKS);
    setLastSyncedChunk(ledger.lastChunk);
  }, []);

  const persist = useCallback(async () => {
    const ledger = ledgerRef.current;
    ledger.updatedAt = new Date().toISOString();
    const json = JSON.stringify(ledger);
    if (json.length > MAX_JSON_BYTES) {
      setError(`catalog_too_large:${json.length}`);
      setStatus('error');
      return;
    }
    try {
      await catalogStorageSet(CACHE_KEY, json);
    } catch (storageError) {
      setError(`catalog_storage_failed:${storageError instanceof Error ? storageError.message : String(storageError)}`);
    }
  }, []);

  const syncChunk = useCallback(
    async (visibleProductIds?: string[]) => {
      if (syncingRef.current) return;
      syncingRef.current = true;
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      const ledger = ledgerRef.current;

      const total = ledger.totalCount ? Math.ceil(ledger.totalCount / CHUNK_SIZE) : DEFAULT_TOTAL_CHUNKS;
      const fetched = Object.entries(ledger.chunks).map(([index, entry]) => ({
        index: Number(index),
        fetchedAt: entry.fetchedAt,
      }));
      const fetchedMap = new Map(fetched.map((entry) => [entry.index, entry.fetchedAt]));
      const candidates: number[] = [];
      for (let index = 0; index < total; index += 1) {
        if (!fetchedMap.has(index)) candidates.push(index);
      }
      const all = [...candidates, ...fetched.map((entry) => entry.index)];
      all.sort((a, b) => {
        const aAt = fetchedMap.get(a);
        const bAt = fetchedMap.get(b);
        if (!aAt && !bAt) return a - b;
        if (!aAt) return -1;
        if (!bAt) return 1;
        return aAt === bAt ? a - b : aAt < bAt ? -1 : 1;
      });
      let target = all[0] ?? 0;
      if (ledger.lastChunk !== null && target === ledger.lastChunk && all.length > 1) target = all[1];

      passCounter += 1;
      if (__DEV__) console.log(`[catalog] pass #${passCounter} chunk ${target}`);
      setRefreshing(true);
      setError(null);
      if (products.length === 0) setStatus('loading');

      if (!rateFetchedRef.current) {
        rateFetchedRef.current = true;
        const rateResult = await fetchExchangeRate();
        const value = rateResult.error ? null : rateResult.data;
        if (mountedRef.current) {
          ledger.exchangeRate = value;
          setRate(value);
          setRateStatus(value === null ? 'error' : 'ready');
        }
      }

      const rows: Product[] = [];
      let count: number | null = null;
      try {
        for (let page = 0; page < CHUNK_SIZE / PAGE_SIZE; page += 1) {
          const from = target * CHUNK_SIZE + page * PAGE_SIZE;
          const { data, error: pageError, count: pageCount } = await supabase
            .from('products')
            .select(PRODUCT_COLUMNS, page === 0 ? { count: 'exact' } : undefined)
            .order('product_id', { ascending: true })
            .range(from, from + PAGE_SIZE - 1)
            .abortSignal(controller.signal);
          if (controller.signal.aborted || !mountedRef.current) return;
          if (pageError) throw new Error(pageError.message);
          const batch = (data ?? []) as Product[];
          rows.push(...batch);
          if (page === 0 && typeof pageCount === 'number') count = pageCount;
          if (batch.length < PAGE_SIZE) break;
        }
      } catch (passError) {
        if (controller.signal.aborted || !mountedRef.current) return;
        setError(passError instanceof Error ? passError.message : String(passError));
        setStatus(products.length === 0 ? 'error' : 'ready');
        setRefreshing(false);
        syncingRef.current = false;
        return;
      }

      if (controller.signal.aborted || !mountedRef.current) {
        syncingRef.current = false;
        return;
      }

      ledger.chunks[String(target)] = {
        fetchedAt: new Date().toISOString(),
        lastProductId: rows.length > 0 ? rows[rows.length - 1].product_id : null,
        rows: rows.map(toTuple),
      };
      if (count !== null) ledger.totalCount = count;
      ledger.lastChunk = target;

      await persist();
      if (!mountedRef.current) return;
      publish();
      setStatus('ready');
      setRefreshing(false);
      syncingRef.current = false;
    },
    [persist, products.length, publish],
  );

  useEffect(() => {
    mountedRef.current = true;
    let active = true;

    (async () => {
      try {
        const raw = await catalogStorageGet(CACHE_KEY);
        if (!active) return;
        if (raw) {
          if (raw.length > MAX_JSON_BYTES) {
            setError(`catalog_too_large:${raw.length}`);
            setStatus('error');
            return;
          }
          const ledger = parseLedger(raw);
          ledgerRef.current = ledger;
          if (ledger.exchangeRate !== null) {
            rateFetchedRef.current = true;
            setRate(ledger.exchangeRate);
            setRateStatus('ready');
          }
          publish();
          setStatus('loading');
        }
      } catch {
        // Corrupt cache: fall through to the network sync.
      }
      if (!active) return;
      void syncChunk();
    })();

    return () => {
      active = false;
      mountedRef.current = false;
      controllerRef.current?.abort();
    };
    // Run once per app start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const revalidateVisible = useCallback(
    (visibleProductIds: string[]) => {
      const ledger = ledgerRef.current;
      let touched = false;
      for (const id of visibleProductIds) {
        const entry = Object.values(ledger.chunks).find((chunk) =>
          chunk.rows.some((row) => row[0] === id),
        );
        if (entry) {
          entry.revalidatedAt = new Date().toISOString();
          touched = true;
        }
      }
      if (touched) {
        void persist();
        publish();
      }
    },
    [persist, publish],
  );

  const refresh = useCallback(
    async (visibleProductIds?: string[]) => {
      await syncChunk();
      revalidateVisible(visibleProductIds ?? []);
    },
    [syncChunk, revalidateVisible],
  );

  const queryServer = useCallback(async (query: { search?: string; category?: string | null }) => {
    let request = supabase.from('products').select(PRODUCT_COLUMNS).order('product_id', { ascending: true }).limit(24);
    if (query.category) request = request.eq('categoryLargeCd', query.category);
    const search = query.search?.trim();
    if (search) request = request.ilike('name', `%${search}%`);
    const { data, error: queryError } = await request;
    if (queryError) return [];
    return (data ?? []) as Product[];
  }, []);

  const fetchOne = useCallback(async (productId: string) => {
    const cached = singleCacheRef.current.get(productId);
    if (cached) return cached;
    const { data, error: fetchError } = await supabase
      .from('products')
      .select(PRODUCT_COLUMNS)
      .eq('product_id', productId)
      .limit(1);
    if (fetchError) return null;
    const row = ((data ?? []) as Product[])[0] ?? null;
    if (row) singleCacheRef.current.set(productId, row);
    return row;
  }, []);

  const coverageComplete = totalChunks > 0 && syncedChunks >= totalChunks;

  const value = useMemo<CatalogContextValue>(
    () => ({
      products,
      status,
      error,
      rate,
      rateStatus,
      refreshing,
      syncedChunks,
      totalChunks,
      coverageComplete,
      lastSyncedChunk,
      refresh,
      queryServer,
      fetchOne,
    }),
    [
      products,
      status,
      error,
      rate,
      rateStatus,
      refreshing,
      syncedChunks,
      totalChunks,
      coverageComplete,
      lastSyncedChunk,
      refresh,
      queryServer,
      fetchOne,
    ],
  );

  return createElement(CatalogContext.Provider, { value }, children);
}

export function useCatalog(): CatalogContextValue {
  const context = useContext(CatalogContext);
  if (!context) throw new Error('useCatalog must be used inside CatalogProvider');
  return context;
}
