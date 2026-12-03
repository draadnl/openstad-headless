import {
  boxKey,
  pruneOverviewState,
  readOverviewState,
  writeOverviewState,
} from '@/lib/overview-state';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useRef, useState } from 'react';

export type Validators<T> = Partial<
  Record<keyof T, (value: unknown, stored: Record<string, unknown>) => boolean>
>;

/** Overview state (page, filters, search) that is remembered per menu section in storage. */
export function useOverviewState<T extends Record<string, unknown>>(
  defaults: T,
  validate?: Validators<T>
): [T, (patch: Partial<T>) => void, boolean] {
  const router = useRouter();
  const key = router.isReady ? boxKey(router.asPath) : null;

  const [state, setState] = useState<T>(defaults);
  const [hydratedFor, setHydratedFor] = useState<string | null>(null);
  const hydratedKey = useRef<string | null>(null);
  const pending = useRef<Partial<T>>({});

  const defaultsRef = useRef(defaults);
  defaultsRef.current = defaults;
  const validateRef = useRef(validate);
  validateRef.current = validate;

  useEffect(() => {
    if (key === null || hydratedKey.current === key) return;
    const base = defaultsRef.current;
    const stored = readOverviewState(key);
    const result = { ...base };
    if (stored) {
      for (const field of Object.keys(base) as (keyof T)[]) {
        if (!(field in stored)) continue;
        const value = stored[field as string];
        const check = validateRef.current?.[field];
        const ok = check
          ? check(value, stored)
          : typeof value === typeof base[field] && value !== null;
        if (ok) result[field] = value as T[keyof T];
      }
    }
    const merged = { ...result, ...pending.current };
    pending.current = {};
    hydratedKey.current = key;
    setState(merged);
    setHydratedFor(key);
    if (Object.keys(merged).length) writeOverviewState(key, merged);
  }, [key]);

  const patch = useCallback((change: Partial<T>) => {
    if (hydratedKey.current === null) {
      pending.current = { ...pending.current, ...change };
    }
    setState((current) => {
      const next = { ...current, ...change };
      if (hydratedKey.current !== null) {
        writeOverviewState(hydratedKey.current, next);
      }
      return next;
    });
  }, []);

  const hydrated = key !== null && hydratedFor === key;
  return [state, patch, hydrated];
}

export function useFetchReady(
  hydrated: boolean,
  searchTerm: string,
  debouncedSearch: string,
  resetKey?: unknown
): boolean {
  const [latched, setLatched] = useState(false);
  const [latchKey, setLatchKey] = useState(resetKey);
  if (!Object.is(latchKey, resetKey)) {
    setLatchKey(resetKey);
    setLatched(false);
  }
  const open = hydrated && debouncedSearch === searchTerm;
  useEffect(() => {
    if (open && !latched) setLatched(true);
  }, [open, latched]);
  return hydrated && latched;
}

export function useClampPage(
  page: number,
  totalPages: number,
  onClamp: (lastPage: number) => void
) {
  const onClampRef = useRef(onClamp);
  onClampRef.current = onClamp;
  useEffect(() => {
    if (totalPages > 0 && page >= totalPages)
      onClampRef.current(totalPages - 1);
  }, [page, totalPages]);
}

export function useOverviewStateReset() {
  const router = useRouter();
  const { isReady, events, asPath } = router;
  const asPathRef = useRef(asPath);
  asPathRef.current = asPath;
  useEffect(() => {
    if (!isReady) return;
    pruneOverviewState(asPathRef.current);
    const onDone = (url: string) => pruneOverviewState(url);
    events.on('routeChangeComplete', onDone);
    return () => events.off('routeChangeComplete', onDone);
  }, [isReady, events]);
}
