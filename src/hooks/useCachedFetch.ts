import { useEffect, useRef, useState } from "react";

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
}

const cache = new Map<string, CacheEntry<any>>();

/**
 * Custom hook for data fetching with client-side caching
 * - Caches data for specified TTL (default 5 minutes)
 * - Returns cached data immediately on subsequent calls
 * - Revalidates in background if TTL expired
 * - Supports retry with exponential backoff
 */
export function useCachedFetch<T>(
  url: string | null,
  options?: {
    ttl?: number; // milliseconds, default 5 min
    retries?: number; // number of retries, default 3
    retryDelay?: number; // initial delay in ms, default 1000
  }
) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(!url ? false : true);
  const abortControllerRef = useRef<AbortController | null>(null);

  const ttl = options?.ttl ?? 5 * 60 * 1000; // 5 minutes default
  const maxRetries = options?.retries ?? 3;
  const initialRetryDelay = options?.retryDelay ?? 1000;

  useEffect(() => {
    if (!url) {
      setData(null);
      setIsLoading(false);
      return;
    }

    const fetchData = async (attempt = 0): Promise<void> => {
      try {
        // Check if data exists in cache and is still fresh
        const cached = cache.get(url);
        if (cached && Date.now() - cached.timestamp < cached.ttl) {
          setData(cached.data);
          setError(null);
          setIsLoading(false);
          return;
        }

        // Create abort controller for this fetch
        abortControllerRef.current = new AbortController();

        const response = await fetch(url, {
          signal: abortControllerRef.current.signal,
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const result = (await response.json()) as T;

        // Store in cache
        cache.set(url, {
          data: result,
          timestamp: Date.now(),
          ttl,
        });

        setData(result);
        setError(null);
        setIsLoading(false);
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));

        // Abort errors are expected (component unmounted)
        if (error.name === "AbortError") return;

        // Retry with exponential backoff
        if (attempt < maxRetries) {
          const delay = initialRetryDelay * Math.pow(2, attempt);
          await new Promise((resolve) => setTimeout(resolve, delay));
          return fetchData(attempt + 1);
        }

        setError(error);
        setIsLoading(false);
      }
    };

    void fetchData();

    return () => {
      abortControllerRef.current?.abort();
    };
  }, [url, ttl, maxRetries, initialRetryDelay]);

  return { data, error, isLoading };
}

/**
 * Invalidate cache for a specific URL or all data
 */
export function invalidateCache(url?: string) {
  if (url) {
    cache.delete(url);
  } else {
    cache.clear();
  }
}
