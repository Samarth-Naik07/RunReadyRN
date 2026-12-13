/**
 * A small wrapper around fetch() that adds what the Flutter app got from
 * Dio: a timeout, cancellation, and typed errors.
 */

import {
  CancelledError,
  invalidDataError,
  networkError,
  serverError,
  timeoutError,
} from './appError';

/** Same as the Flutter app's connect/receive timeouts. */
export const DEFAULT_TIMEOUT_MS = 10_000;

/** Builds "https://host/path?a=1&b=2" from a params object. */
export function buildUrl(base, params) {
  const query = Object.entries(params)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
  return `${base}?${query}`;
}

/**
 * GETs `url` and returns the parsed JSON object.
 *
 * - `signal`: an AbortSignal from the caller. Aborting it throws
 *   CancelledError, which callers ignore.
 * - After `timeoutMs` the request is aborted and TimeoutError is thrown.
 * - fetch() itself failing (no connection, DNS, ...) → NetworkError.
 * - A non-2xx status → ServerError with the status code.
 * - A body that isn't a JSON object → InvalidDataError.
 */
export async function getJson(url, { signal, timeoutMs = DEFAULT_TIMEOUT_MS, fetchImpl = fetch } = {}) {
  if (signal?.aborted) throw new CancelledError();

  // One controller aborts the real request, either for the timeout or
  // because the caller's signal was aborted.
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onCallerAbort = () => controller.abort();
  signal?.addEventListener('abort', onCallerAbort);

  try {
    let response;
    try {
      response = await fetchImpl(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
    } catch (error) {
      if (timedOut) throw timeoutError(error);
      if (signal?.aborted) throw new CancelledError();
      throw networkError(error);
    }

    if (!response.ok) throw serverError(response.status);

    let body;
    try {
      body = await response.json();
    } catch (error) {
      if (timedOut) throw timeoutError(error);
      if (signal?.aborted) throw new CancelledError();
      throw invalidDataError(error);
    }
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      throw invalidDataError(new TypeError('Response is not a JSON object'));
    }
    return body;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onCallerAbort);
  }
}
