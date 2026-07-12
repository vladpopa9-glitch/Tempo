import { useCallback, useEffect, useState, type DependencyList } from 'react';

/** Tiny async loader hook: load on mount / deps change, manual reload. */
export function useLoad<T>(fn: () => Promise<T>, deps: DependencyList = []): { data: T | undefined; reload: () => void } {
  const [data, setData] = useState<T | undefined>(undefined);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    fn().then((d) => {
      if (alive) setData(d);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { data, reload };
}
