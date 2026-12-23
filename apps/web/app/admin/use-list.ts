'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, errorText, Page } from '../../lib/api';

/** A list with pages for one tab. `path` contains the filters; a new path starts at page 1. */
export function useList<T>(path: string) {
  const [result, setResult] = useState<Page<T> | null>(null);
  const [message, setMessage] = useState('');

  const load = useCallback(async (page: number) => {
    try {
      setResult(await apiFetch<Page<T>>(`${path}${path.includes('?') ? '&' : '?'}page=${page}`));
    } catch (e) { setMessage(errorText(e)); }
  }, [path]);
  useEffect(() => { void load(1); }, [load]);

  /** Sends one change and loads the current page again. Returns whether it worked. */
  async function act(url: string, method: string, body?: object, done = 'Saved.') {
    try {
      await apiFetch(url, { method, body: body && JSON.stringify(body) });
      await load(result?.page ?? 1);
      setMessage(done);
      return true;
    } catch (e) {
      setMessage(errorText(e));
      return false;
    }
  }

  return { result, message, setMessage, load, act };
}
