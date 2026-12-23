'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toUiError, type UiError } from '@/lib/clientFetch';

export interface Task<T> {
  data: T | null;
  error: UiError | null;
  busy: boolean;
  /** Starts the work. A newer start, or leaving the page, cancels the one before. */
  run: (work: (signal: AbortSignal) => Promise<T | null>) => Promise<T | null>;
  setData: (data: T | null) => void;
}

/** One request with its three states. The last result stays visible while a new one is on its way. */
export function useTask<T>(initiallyBusy = false): Task<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<UiError | null>(null);
  const [busy, setBusy] = useState(initiallyBusy);
  const current = useRef<AbortController | null>(null);

  useEffect(() => () => current.current?.abort(), []);

  const run = useCallback(async (work: (signal: AbortSignal) => Promise<T | null>) => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setBusy(true);
    setError(null);
    try {
      const result = await work(controller.signal);
      if (controller.signal.aborted) return null;
      setData(result);
      setBusy(false);
      return result;
    } catch (e) {
      if (controller.signal.aborted) return null;
      setError(toUiError(e));
      setBusy(false);
      return null;
    }
  }, []);

  return { data, error, busy, run, setData };
}
