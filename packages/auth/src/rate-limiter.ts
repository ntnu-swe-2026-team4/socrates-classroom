import { DurableObject } from "cloudflare:workers";
import type { KeyedGate } from "@socrates/lib";
import type { IdentityEnv } from "./env";

const MAX_KEYED_ENTRIES = 1024;

interface KeyedHit {
  at: number;
  token: number | null;
}

interface KeyedBucket {
  hits: KeyedHit[];
  windowMs: number;
}

export class RateLimiter extends DurableObject<IdentityEnv> {
  #hits: number[] = [];
  #keyed = new Map<string, KeyedBucket>();
  #tokens = 0;

  allow(limit: number, windowMs: number): boolean {
    const now = Date.now();
    const hits = this.#hits.filter((at) => now - at < windowMs);
    const allowed = hits.length < limit;
    if (allowed) hits.push(now);
    this.#hits = hits;
    return allowed;
  }

  gate(key: string, limit: number, windowMs: number): KeyedGate {
    const now = Date.now();
    const hits = this.#pruneKey(key, windowMs, now);
    if (hits.length >= limit) return { kind: "blocked" };
    const token = ++this.#tokens;
    hits.push({ at: now, token });
    this.#storeKey(key, hits, windowMs, now);
    return { kind: "allowed", token };
  }

  release(key: string, token: number): void {
    const entry = this.#keyed.get(key);
    if (!entry) return;
    const index = entry.hits.findIndex((hit) => hit.token === token);
    if (index === -1) return;
    entry.hits.splice(index, 1);
    if (entry.hits.length === 0) this.#keyed.delete(key);
  }

  allowKey(key: string, limit: number, windowMs: number): boolean {
    const now = Date.now();
    const hits = this.#pruneKey(key, windowMs, now);
    if (hits.length >= limit) return false;
    hits.push({ at: now, token: null });
    this.#storeKey(key, hits, windowMs, now);
    return true;
  }

  clear(key: string): void {
    this.#keyed.delete(key);
  }

  #pruneKey(key: string, windowMs: number, now: number): KeyedHit[] {
    const entry = this.#keyed.get(key);
    if (!entry) return [];
    const hits = entry.hits.filter((hit) => now - hit.at < windowMs);
    if (hits.length === 0) {
      this.#keyed.delete(key);
      return [];
    }
    entry.hits = hits;
    entry.windowMs = windowMs;
    return hits;
  }

  #storeKey(key: string, hits: KeyedHit[], windowMs: number, now: number): void {
    this.#keyed.delete(key);
    this.#keyed.set(key, { hits, windowMs });
    this.#evictOverCapacity(now);
  }

  #evictOverCapacity(now: number): void {
    if (this.#keyed.size <= MAX_KEYED_ENTRIES) return;
    for (const [key, entry] of this.#keyed) {
      const fresh = entry.hits.filter((hit) => now - hit.at < entry.windowMs);
      if (fresh.length === 0) this.#keyed.delete(key);
      else entry.hits = fresh;
    }
    while (this.#keyed.size > MAX_KEYED_ENTRIES) {
      const oldest = this.#keyed.keys().next().value;
      if (oldest === undefined) break;
      this.#keyed.delete(oldest);
    }
  }
}
