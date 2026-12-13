/**
 * Debounced location search for the Search screen. Port of the Flutter
 * `LocationSearchNotifier`.
 *
 *   const { results, onQueryChanged, retry } = useLocationSearch();
 *
 * `results` is:
 *   null                              query too short (idle)
 *   { status: 'loading' }             waiting for typing to pause, or the API
 *   { status: 'data', locations }     results (possibly empty)
 *   { status: 'error', error }        the request failed
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { isCancelled, toAppError } from '../services/appError';
import { createLocationRepository, MIN_QUERY_LENGTH } from '../services/locationService';

/** How long typing must pause before a search is sent. */
export const SEARCH_DEBOUNCE_MS = 400;

export function useLocationSearch({ repository, debounceMs = SEARCH_DEBOUNCE_MS } = {}) {
  const repo = useMemo(() => repository ?? createLocationRepository(), [repository]);
  const [results, setResults] = useState(null);

  // Refs hold values that must survive re-renders without causing one.
  const latestQuery = useRef(''); // used by retry() and to spot old responses
  const debounceTimer = useRef(null);
  const inFlight = useRef(null); // AbortController of the running request

  const cancelPending = useCallback(() => {
    clearTimeout(debounceTimer.current);
    inFlight.current?.abort();
    inFlight.current = null;
  }, []);

  const search = useCallback(
    async (query) => {
      const controller = new AbortController();
      inFlight.current = controller;
      try {
        const locations = await repo.search(query, { signal: controller.signal });
        // Drop the result if the user typed something else meanwhile.
        if (controller.signal.aborted || query !== latestQuery.current) return;
        setResults({ status: 'data', locations });
      } catch (error) {
        if (isCancelled(error) || controller.signal.aborted || query !== latestQuery.current) return;
        setResults({ status: 'error', error: toAppError(error) });
      }
    },
    [repo],
  );

  /** Call on every keystroke. Waits for typing to pause before searching. */
  const onQueryChanged = useCallback(
    (text) => {
      const query = text.trim();
      latestQuery.current = query;
      cancelPending();

      if (query.length < MIN_QUERY_LENGTH) {
        setResults(null);
        return;
      }
      setResults({ status: 'loading' });
      debounceTimer.current = setTimeout(() => search(query), debounceMs);
    },
    [cancelPending, search, debounceMs],
  );

  /** Searches the latest query again straight away, e.g. after an error. */
  const retry = useCallback(() => {
    const query = latestQuery.current;
    cancelPending();
    if (query.length < MIN_QUERY_LENGTH) return;
    setResults({ status: 'loading' });
    search(query);
  }, [cancelPending, search]);

  // When the screen closes, stop the timer and any request.
  useEffect(() => cancelPending, [cancelPending]);

  return { results, onQueryChanged, retry };
}
