"use client";

import { use, useCallback, useDeferredValue, useEffect, useRef, useState } from "react";
import { searchRegistry } from "../lib/search.ts";
import { preloadNpm } from "../client/npm/worker";
import type { Registry } from "../lib/address.ts";
import type { PackageItem } from "../lib/types.ts";

type Results = {
  registry: Registry;
  query: string;
  items: PackageItem[];
  next: number;
  failed?: boolean;
};

async function search(
  registry: Registry,
  query: string,
  signal: AbortSignal,
  previous?: Results,
): Promise<Results> {
  const from = previous?.next ?? 0;
  const items = from && previous ? previous.items : [];
  try {
    const page = await searchRegistry(query, from, (url, init) =>
      fetch(url, {
        ...init,
        signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      }),
    );
    const end = from + page.received;
    return {
      registry,
      query,
      items: [...new Map([...items, ...page.items].map((item) => [item.name, item])).values()],
      next: page.received && end < page.total ? end : 0,
    };
  } catch {
    return { registry, query, items, next: from, failed: !signal.aborted };
  }
}

// Own the promise outside render. A deferred read keeps the input and the last
// completed page interactive while a new request suspends in the background.
export function usePackageSearch(query: string, registry: Registry, searching = Boolean(query)) {
  useEffect(() => {
    if (registry === "npm" && searching) preloadNpm();
  }, [registry, searching]);
  const controller = useRef<AbortController | null>(null);
  const [request, setRequest] = useState<Promise<Results> | null>(null);
  const deferred = useDeferredValue(request);
  const page = deferred && use(deferred);
  const current = page?.registry === registry && page.query === query;
  const loading = !!query && (!current || request !== deferred);

  const load = useCallback(
    (previous?: Results) => {
      controller.current?.abort();
      controller.current = new AbortController();
      setRequest(search(registry, query, controller.current.signal, previous));
    },
    [registry, query],
  );

  useEffect(() => {
    if (!query) {
      setRequest(null);
      return;
    }
    const timer = setTimeout(load, 220);
    return () => {
      clearTimeout(timer);
      controller.current?.abort();
    };
  }, [load, query]);

  const loadMore = useCallback(() => {
    if (current && !loading) load(page);
  }, [current, loading, load, page]);

  return {
    items: current ? page.items : [],
    previous: query && !current && page?.registry === registry ? page.items : [],
    next: current ? page.next : 0,
    failed: current && page.failed,
    loading,
    loadMore,
  };
}
