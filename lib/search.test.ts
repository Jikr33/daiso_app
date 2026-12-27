import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SEARCH_DEBOUNCE_MS,
  SearchCoordinator,
  matchesQuery,
  normalizeQuery,
} from '@/lib/search';

describe('normalizeQuery / matchesQuery (DAISO-REWRITE-09)', () => {
  it('trims and lowercases the query', () => {
    expect(normalizeQuery('  BOX  ')).toBe('box');
  });

  it('matches names containing the query, case-insensitively', () => {
    expect(matchesQuery('Storage Box', 'box')).toBe(true);
    expect(matchesQuery('storage BOX', 'BOX')).toBe(true);
    expect(matchesQuery('Mop', 'box')).toBe(false);
  });

  it('empty/whitespace queries match everything', () => {
    expect(matchesQuery('Anything', '')).toBe(true);
    expect(matchesQuery('Anything', '   ')).toBe(true);
  });
});

describe('SearchCoordinator (debounce + stale-response cancellation)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces: only the last value within the window runs', () => {
    const run = vi.fn((value: string) => Promise.resolve([value]));
    const onResult = vi.fn();
    const coordinator = new SearchCoordinator({ run, onResult });

    coordinator.request('a');
    coordinator.request('ab');
    coordinator.request('abc');
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1);
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledWith('abc');
  });

  it('delivers results only for the newest request (stale ones are dropped)', async () => {
    // First lookup resolves slowly, second resolves fast and first.
    const run = vi.fn((value: string) =>
      value === 'slow'
        ? new Promise<string[]>((resolve) => setTimeout(() => resolve(['slow-result']), 500))
        : Promise.resolve(['fast-result']),
    );
    const onResult = vi.fn();
    const coordinator = new SearchCoordinator({ run, onResult });

    coordinator.request('slow');
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    await Promise.resolve();
    coordinator.request('fast');
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    await vi.runAllTimersAsync();

    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith('fast', ['fast-result']);
  });

  it('cancel() drops the pending timer and invalidates later responses', async () => {
    const run = vi.fn(() => Promise.resolve(['result']));
    const onResult = vi.fn();
    const coordinator = new SearchCoordinator({ run, onResult });

    // Cancel while the debounced request is still pending: nothing runs.
    coordinator.request('a');
    coordinator.cancel();
    await vi.runAllTimersAsync();
    expect(run).not.toHaveBeenCalled();

    // A request whose result lands after a newer request/cancel is dropped.
    const slowRun = vi.fn(
      () => new Promise<string[]>((resolve) => setTimeout(() => resolve(['late']), 500)),
    );
    const lateOnResult = vi.fn();
    const lateCoordinator = new SearchCoordinator({ run: slowRun, onResult: lateOnResult });
    lateCoordinator.request('a');
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    lateCoordinator.cancel();
    await vi.runAllTimersAsync();
    expect(lateOnResult).not.toHaveBeenCalled();
  });
});

describe('query state and filter/sort interaction (page-level rules)', () => {
  // Mirrors app/(tabs)/shop.tsx: filters/sort apply to search results too.
  type Row = { name: string; categoryLargeCd: string; price: number; isNew: number };
  const products: Row[] = [
    { name: 'Storage Box', categoryLargeCd: 'A', price: 200, isNew: 0 },
    { name: 'Storage Rack', categoryLargeCd: 'B', price: 100, isNew: 1 },
    { name: 'Mop', categoryLargeCd: 'A', price: 300, isNew: 1 },
  ];

  function select(rows: Row[], query: string, category: string, sort: string): Row[] {
    const byQuery = products.filter((product) => matchesQuery(product.name, query));
    const byCategory =
      category === 'all'
        ? byQuery
        : byQuery.filter((product) => product.categoryLargeCd === category);
    if (sort === 'price_asc') return [...byCategory].sort((a, b) => a.price - b.price);
    return byCategory;
  }

  it('search filters within the selected category and sort still applies', () => {
    expect(select(products, 'storage', 'all', 'default').map((p) => p.name)).toEqual([
      'Storage Box',
      'Storage Rack',
    ]);
    expect(select(products, 'storage', 'B', 'default').map((p) => p.name)).toEqual(['Storage Rack']);
    expect(select(products, 'storage', 'all', 'price_asc').map((p) => p.price)).toEqual([100, 200]);
  });

  it('empty query keeps the shop unfiltered', () => {
    expect(select(products, '', 'all', 'default')).toHaveLength(3);
  });
});
