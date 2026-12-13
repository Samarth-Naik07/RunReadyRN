/**
 * App-wide weather state: the selected location and its forecast.
 *
 * Replaces the Flutter app's Riverpod providers `selectedLocationProvider`
 * and `weatherForecastProvider`. Any screen can read it with useWeather();
 * nothing is passed down through props.
 *
 *   const { location, status, forecast, error, selectLocation, retry } = useWeather();
 *
 * status is 'loading', 'success' or 'error'. When status is 'success',
 * `forecast.cachedAt` is set if the data came from the offline cache.
 *
 * `selectedDate` is the date chosen in the date picker ("2026-12-19"), or
 * null for Today. It lives here, above the navigator, so it stays the same
 * on every screen. Choosing a date needs no new request: the forecast
 * already covers today + 10 days. Read it through useSelectedDay(), which
 * also checks it against the location's current date.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';

import { isCancelled, toAppError } from '../services/appError';
import { PANAJI } from '../services/locationService';
import { createWeatherRepository } from '../services/weatherRepository';

const WeatherContext = createContext(null);

function startRequest(state, location) {
  return {
    ...state,
    location,
    // A new id for every request. Results carry the id they were started
    // with; one that doesn't match the latest is from an outdated request
    // and is ignored.
    requestId: state.requestId + 1,
    status: 'loading',
    // Cleared on purpose: the old forecast (and its "Last updated" time)
    // must never be shown for a different or failed request. This is the
    // fix for the Flutter app's stale "Last updated" after a failed
    // location change.
    forecast: null,
    error: null,
  };
}

export function weatherReducer(state, action) {
  switch (action.type) {
    case 'select':
      return startRequest(state, action.location);
    case 'retry':
      return startRequest(state, state.location);
    case 'selectDate':
      return { ...state, selectedDate: action.date };
    case 'success':
      if (action.requestId !== state.requestId) return state; // outdated
      return { ...state, status: 'success', forecast: action.forecast, error: null };
    case 'failure':
      if (action.requestId !== state.requestId) return state; // outdated
      return { ...state, status: 'error', forecast: null, error: action.error };
    default:
      return state;
  }
}

export const initialWeatherState = Object.freeze({
  location: PANAJI,
  requestId: 1,
  status: 'loading',
  forecast: null,
  error: null,
  selectedDate: null, // null = Today
});

/**
 * Provides weather state to everything inside it. `repository` can be
 * replaced in tests; the app uses the real Open-Meteo repository.
 */
export function WeatherProvider({ children, repository, initialLocation = PANAJI }) {
  const repo = useMemo(() => repository ?? createWeatherRepository(), [repository]);
  const [state, dispatch] = useReducer(weatherReducer, {
    ...initialWeatherState,
    location: initialLocation,
  });
  const { location, requestId } = state;

  // Runs once per request (on start-up, location change, or Retry).
  useEffect(() => {
    const controller = new AbortController();

    repo
      .getHourlyForecast({
        latitude: location.latitude,
        longitude: location.longitude,
        signal: controller.signal,
      })
      .then((forecast) => dispatch({ type: 'success', requestId, forecast }))
      .catch((error) => {
        if (isCancelled(error)) return; // replaced by a newer request
        dispatch({ type: 'failure', requestId, error: toAppError(error) });
      });

    // Cleanup runs when a newer request starts (or the app closes): the
    // old network request is cancelled instead of finishing in the
    // background.
    return () => controller.abort();
  }, [repo, location, requestId]);

  const selectLocation = useCallback((next) => dispatch({ type: 'select', location: next }), []);
  const retry = useCallback(() => dispatch({ type: 'retry' }), []);
  /** `date` is a key like "2026-12-19", or null for Today. */
  const selectDate = useCallback((date) => dispatch({ type: 'selectDate', date }), []);

  const value = useMemo(
    () => ({
      location: state.location,
      status: state.status,
      forecast: state.forecast,
      error: state.error,
      selectedDate: state.selectedDate,
      selectLocation,
      retry,
      selectDate,
    }),
    [state, selectLocation, retry, selectDate],
  );

  return <WeatherContext.Provider value={value}>{children}</WeatherContext.Provider>;
}

export function useWeather() {
  const value = useContext(WeatherContext);
  if (!value) throw new Error('useWeather must be used inside <WeatherProvider>');
  return value;
}
