interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

class MemoryCache {
  private store = new Map<string, CacheEntry<unknown>>();

  get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  delete(key: string): void {
    this.store.delete(key);
  }
}

// Persist cache across Next.js dev HMR reloads
const globalForCache = globalThis as unknown as {
  __poe2FlipperCache?: MemoryCache;
};

export const memoryCache =
  globalForCache.__poe2FlipperCache ?? new MemoryCache();

if (process.env.NODE_ENV !== "production") {
  globalForCache.__poe2FlipperCache = memoryCache;
}
