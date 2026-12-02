const MAX_STORED_RESULTS = 20;
const RESULT_TTL_MS = 15 * 60_000;
const MAX_INLINE_CHARS = 20_000;
const CONTEXT_CHARS = 400;

export interface StoredSearch {
  queries: Array<{ query: string; answer: string; error: string | null; results: SearchHitShape[] }>;
  storedAt: number;
}

interface SearchHitShape {
  title: string;
  url: string;
  snippet: string;
}

export interface StoredFetch {
  urls: Array<{ url: string; title: string; content: string; error: string | null }>;
  storedAt: number;
}

const FETCH_CACHE_TTL_MS = 60 * 60_000;
const FETCH_CACHE_MAX = 50;

export type StoredResponse = { kind: "search"; record: StoredSearch } | { kind: "fetch"; record: StoredFetch };

export type TtlLookup<T> = { kind: "hit"; record: T } | { kind: "expired" } | { kind: "miss" };

export interface TtlEntry {
  readonly storedAt: number;
  readonly expiresAt: number;
}

export function ttlLookup<T extends TtlEntry>(entry: T | undefined, now: number): TtlLookup<T> {
  if (!entry) return { kind: "miss" };
  if (now >= entry.expiresAt) {
    return { kind: "expired" };
  }
  return { kind: "hit", record: entry };
}

export type AdmissionPlan = { kind: "admit" } | { kind: "evict-first" };

export function admissionPlan(size: number, max: number): AdmissionPlan {
  return size >= max ? { kind: "evict-first" } : { kind: "admit" };
}

function evictOldestForAdmission<R extends TtlEntry>(map: Map<string, R>, max: number): void {
  if (admissionPlan(map.size, max).kind !== "evict-first") return;
  const oldest = [...map.entries()].sort((a, b) => a[1].storedAt - b[1].storedAt)[0];
  if (oldest) map.delete(oldest[0]);
}

export function expireTtlEntries<R extends TtlEntry>(map: Map<string, R>, now: number): void {
  for (const [key, entry] of map) {
    if (ttlLookup(entry, now).kind === "expired") map.delete(key);
  }
}

type StoredSearchRecord = TtlEntry & StoredSearch;
type StoredFetchRecord = TtlEntry & StoredFetch;

function admitSearch(
  map: Map<string, StoredSearchRecord>,
  id: string,
  queries: StoredSearch["queries"],
  now: number,
): StoredSearchRecord {
  evictOldestForAdmission(map, MAX_STORED_RESULTS);
  const record: StoredSearchRecord = { queries, storedAt: now, expiresAt: now + RESULT_TTL_MS };
  map.set(id, record);
  return record;
}

function admitFetch(
  map: Map<string, StoredFetchRecord>,
  id: string,
  urls: StoredFetch["urls"],
  now: number,
): StoredFetchRecord {
  evictOldestForAdmission(map, MAX_STORED_RESULTS);
  const record: StoredFetchRecord = { urls, storedAt: now, expiresAt: now + RESULT_TTL_MS };
  map.set(id, record);
  return record;
}

export interface ResponseStore {
  storeSearch(queries: StoredSearch["queries"]): string;
  storeFetched(urls: StoredFetch["urls"]): string;
  resolve(responseId: string): StoredResponse | null;
  getCachedFetch(url: string, mode: FetchCacheMode): { content: string; title: string } | null;
  putCachedFetch(url: string, mode: FetchCacheMode, content: string, title: string): void;
}

export type FetchCacheMode = "readable" | "raw";

export function fetchCacheKey(url: string, mode: FetchCacheMode): string {
  return `${mode}:${url}`;
}

export function createResponseStore(): ResponseStore {
  const searches = new Map<string, TtlEntry & StoredSearch>();
  const fetches = new Map<string, TtlEntry & StoredFetch>();
  const fetchCache = new Map<string, FetchCacheEntry>();

  return {
    storeSearch(queries) {
      const now = Date.now();
      expireTtlEntries(searches, now);
      const id = crypto.randomUUID();
      admitSearch(searches, id, queries, now);
      return id;
    },
    storeFetched(urls) {
      const now = Date.now();
      expireTtlEntries(fetches, now);
      const id = crypto.randomUUID();
      admitFetch(fetches, id, urls, now);
      return id;
    },
    resolve(responseId) {
      const now = Date.now();
      const searchHit = ttlLookup(searches.get(responseId), now);
      if (searchHit.kind === "hit") return { kind: "search", record: searchHit.record };
      if (searchHit.kind === "expired") {
        searches.delete(responseId);
        return null;
      }
      const fetchHit = ttlLookup(fetches.get(responseId), now);
      if (fetchHit.kind === "hit") return { kind: "fetch", record: fetchHit.record };
      if (fetchHit.kind === "expired") fetches.delete(responseId);
      return null;
    },
    getCachedFetch(url, mode) {
      const hit = ttlLookup(fetchCache.get(fetchCacheKey(url, mode)), Date.now());
      if (hit.kind === "hit") return { content: hit.record.content, title: hit.record.title };
      if (hit.kind === "expired") fetchCache.delete(fetchCacheKey(url, mode));
      return null;
    },
    putCachedFetch(url, mode, content, title) {
      evictOldestForAdmission(fetchCache, FETCH_CACHE_MAX);
      const now = Date.now();
      fetchCache.set(fetchCacheKey(url, mode), { content, title, storedAt: now, expiresAt: now + FETCH_CACHE_TTL_MS });
    },
  };
}

interface FetchCacheEntry {
  readonly content: string;
  readonly title: string;
  readonly storedAt: number;
  readonly expiresAt: number;
}

export function serialize(stored: StoredSearch): string {
  return JSON.stringify(stored, null, 2);
}

export function findPassages(content: string, queries: string[], mode: "exact" | "case-insensitive" | "fuzzy"): string {
  const MAX_OUTPUT = 20_000;
  const out: string[] = [];
  for (const query of queries) {
    if (out.join("\n").length >= MAX_OUTPUT) break;
    const haystack = mode === "exact" ? content : content.toLocaleLowerCase();
    const needle = mode === "exact" ? query : query.toLocaleLowerCase();
    let index = haystack.indexOf(needle);
    let found = 0;
    while (index !== -1 && found < 5) {
      const start = Math.max(0, index - CONTEXT_CHARS);
      const end = Math.min(content.length, index + needle.length + CONTEXT_CHARS);
      out.push(`[${query}] …${content.slice(start, end)}…`);
      found += 1;
      index = haystack.indexOf(needle, index + needle.length);
    }
    if (found === 0)
      out.push(
        `[${query}] no match${mode === "fuzzy" ? " (fuzzy not yet supported: use exact or case-insensitive)" : ""}`,
      );
  }
  return out.join("\n\n").slice(0, MAX_OUTPUT);
}

export const DEFAULT_PAGE_LIMIT = 20_000;

export interface PageCursor {
  readonly offset: number;
  readonly limit: number;
}

export function parsePageCursor(offset: number | undefined, limit: number | undefined): PageCursor {
  return { offset: offset ?? 0, limit: limit ?? DEFAULT_PAGE_LIMIT };
}

export type PageSlice = { kind: "more"; text: string; cursor: PageCursor } | { kind: "end"; text: string };

export function pageHint(id: string, cursor: PageCursor): string {
  return `Use get_search_content({ responseId: "${id}", offset: ${cursor.offset}, limit: ${cursor.limit} }) for the next slice.`;
}

export function slicePage(content: string, cursor: PageCursor, id: string): PageSlice {
  const { offset, limit } = cursor;
  const endOffset = Math.min(offset + limit, content.length);
  let text = content.slice(offset, endOffset);
  let deliveredEnd = endOffset;
  if (endOffset < content.length) {
    const hint = (next: number) =>
      `\n\n---\nShowing chars ${offset}-${next} of ${content.length}. ${pageHint(id, { offset: next, limit })}`;
    let rendered = text + hint(deliveredEnd);
    const overflow = rendered.length - MAX_INLINE_CHARS;
    if (overflow > 0) {
      text = text.slice(0, Math.max(0, text.length - overflow));
      deliveredEnd = offset + text.length;
      rendered = text + hint(deliveredEnd);
    }
    text = rendered;
  }
  return endOffset < content.length
    ? { kind: "more", text, cursor: { offset: deliveredEnd, limit } }
    : { kind: "end", text };
}
