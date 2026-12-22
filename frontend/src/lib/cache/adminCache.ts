const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface CacheEntry<T> {
  data: T;
  updatedAt: number;
}

const dataCache = new Map<string, CacheEntry<unknown>>();
const inflightDataPromises = new Map<string, Promise<unknown>>();
let cachedStore: { userId: string; store: any; updatedAt: number } | null = null;
let inflightStorePromise: { userId: string; request: Promise<any> } | null = null;

const STORE_TTL_MS = 60_000;

if (typeof window !== 'undefined') {
  window.addEventListener('storeUpdated', () => {
    cachedStore = null;
    inflightStorePromise = null;
  });
}

export const clearAdminCache = () => {
  dataCache.clear();
  inflightDataPromises.clear();
  cachedStore = null;
  inflightStorePromise = null;
};

export const getCachedAdminData = <T>(key: string): T | null => {
  const entry = dataCache.get(key);
  return entry ? (entry.data as T) : null;
};

export const setCachedAdminData = <T>(key: string, data: T): void => {
  dataCache.set(key, { data, updatedAt: Date.now() });
};

export const getOrFetchAdminData = async <T>(
  key: string,
  fetcher: () => Promise<T>,
  maxAgeMs = 60_000,
): Promise<T> => {
  const entry = dataCache.get(key);
  if (entry && Date.now() - entry.updatedAt < maxAgeMs) {
    return entry.data as T;
  }

  const inflight = inflightDataPromises.get(key);
  if (inflight) return inflight as Promise<T>;

  const request = fetcher().then((data) => {
    setCachedAdminData(key, data);
    return data;
  }).finally(() => {
    inflightDataPromises.delete(key);
  });
  inflightDataPromises.set(key, request);
  return request;
};

/**
 * Fetch and cache the current merchant's store, deduplicating concurrent requests
 * across Sidebar and Admin pages.
 */
export const getMyStore = async (token: string, userId: string): Promise<any | null> => {
  if (!token || !userId) return null;

  if (
    cachedStore &&
    cachedStore.userId === userId &&
    Date.now() - cachedStore.updatedAt < STORE_TTL_MS
  ) {
    return cachedStore.store;
  }

  if (inflightStorePromise?.userId === userId) {
    return inflightStorePromise.request;
  }

  const request = (async () => {
    try {
      const res = await fetch(`${API_URL}/api/stores`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return null;
      const stores = await res.json();
      if (!Array.isArray(stores) || stores.length === 0) return null;
      const myStore =
        stores.find((s: any) => s.ownerId === userId || s.ownerId?._id === userId) || stores[0];
      return myStore;
    } catch {
      return null;
    }
  })();

  inflightStorePromise = { userId, request };
  try {
    const store = await request;
    if (store && inflightStorePromise?.request === request) {
      cachedStore = { userId, store, updatedAt: Date.now() };
    }
    return store;
  } finally {
    if (inflightStorePromise?.request === request) inflightStorePromise = null;
  }
};
