/**
 * In-shop search coordination (DAISO-REWRITE-09-SEARCH-IN-SHOP).
 *
 * Pure, no React: a debounce + stale-response coordinator so the shop page
 * never flickers from out-of-order responses. Modeled on the two-state
 * pattern Cream uses in its explore tab (instant input, debounced query) but
 * extracted into a framework-free class that vitest can drive with fake
 * timers.
 *
 * Matching is the same rule the old /search page used (name contains the
 * trimmed, lowercased query); it stays local-first with the existing
 * queryServer fallback in the page.
 */

export const SEARCH_DEBOUNCE_MS = 300;
/** Server result cap per load (contract: 100 per load or all if it fits). */
export const SEARCH_SERVER_LIMIT = 100;

/** The match rule shared by local filtering and the server ilike query. */
export function normalizeQuery(query: string): string {
  return query.trim().toLowerCase();
}

/** True when the product name matches the query (empty query matches all). */
export function matchesQuery(name: string, query: string): boolean {
  const value = normalizeQuery(query);
  if (value.length === 0) return true;
  return name.toLowerCase().includes(value);
}

export type SearchCoordinatorOptions<T> = {
  /** Debounce window before a request runs. */
  delayMs?: number;
  /** Performs the actual lookup; may resolve out of order. */
  run: (value: string) => Promise<T[]>;
  /** Receives results only from the newest request. */
  onResult: (value: string, results: T[]) => void;
};

/**
 * Debounced request scheduler with stale-response cancellation: only the
 * newest request's resolution reaches onResult; older resolutions are dropped
 * and a newer request supersedes any pending timer.
 */
export class SearchCoordinator<T = string> {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private latestRequest = 0;
  private readonly delayMs: number;
  private readonly run: SearchCoordinatorOptions<T>['run'];
  private readonly onResult: SearchCoordinatorOptions<T>['onResult'];

  constructor(options: SearchCoordinatorOptions<T>) {
    this.delayMs = options.delayMs ?? SEARCH_DEBOUNCE_MS;
    this.run = options.run;
    this.onResult = options.onResult;
  }

  /** Schedule a (debounced) request; any pending one is superseded. */
  request(value: string): void {
    if (this.timer !== null) clearTimeout(this.timer);
    const requestId = ++this.latestRequest;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.run(value).then((results: T[]) => {
        // Stale-response cancellation: drop anything older than the newest
        // request so out-of-order resolutions never flicker the UI.
        if (requestId === this.latestRequest) this.onResult(value, results);
      });
    }, this.delayMs);
  }

  /** Drop the pending timer; in-flight responses are also invalidated. */
  cancel(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.latestRequest += 1;
  }
}
