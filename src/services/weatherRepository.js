/**
 * Gives the app typed weather data, hiding where it comes from (network or
 * offline cache). Port of Flutter `weather_repository.dart`.
 */

import { isCancelled, isConnectionFailure, toAppError } from './appError';
import { createWeatherCache } from './weatherCache';
import { fetchHourlyWeather, parseForecast } from './weatherApi';

/**
 * `api`, `cache` and `clock` can be replaced in tests.
 *
 * getHourlyForecast({ latitude, longitude, signal }):
 * - Network success: saves the forecast to the cache and returns it.
 * - Network, timeout or server failure with a cached forecast for these
 *   coordinates: returns the cached one with `cachedAt` set.
 * - Those failures without a cache: throws the AppError.
 * - A response that can't be read: throws InvalidDataError. The cache is
 *   neither used nor overwritten.
 * - Cancelled: rethrows CancelledError unchanged.
 */
export function createWeatherRepository({
  api = { fetchHourlyWeather },
  cache = createWeatherCache(),
  clock = () => new Date(),
} = {}) {
  async function loadFromCache(latitude, longitude) {
    if (!cache) return null;
    try {
      const entry = await cache.load({ latitude, longitude });
      if (!entry) return null;
      return { ...parseForecast(entry.forecastJson), cachedAt: entry.cachedAt };
    } catch {
      // If the cache itself can't be read, report the network error instead.
      return null;
    }
  }

  async function saveToCache(latitude, longitude, forecastJson) {
    if (!cache) return;
    try {
      await cache.save({ latitude, longitude, forecastJson, cachedAt: clock() });
    } catch {
      // Failing to save must not throw away fresh data we already have.
    }
  }

  return {
    async getHourlyForecast({ latitude, longitude, signal }) {
      let json;
      try {
        json = await api.fetchHourlyWeather({ latitude, longitude, signal });
      } catch (error) {
        // A cancelled request was stopped on purpose; that isn't "offline".
        if (isCancelled(error)) throw error;

        const appError = toAppError(error);
        if (isConnectionFailure(appError)) {
          const cached = await loadFromCache(latitude, longitude);
          if (cached) return cached;
        }
        throw appError;
      }

      // Parse first, so only valid forecasts are ever saved.
      let forecast;
      try {
        forecast = parseForecast(json);
      } catch (error) {
        throw toAppError(error); // TypeError → InvalidDataError
      }

      await saveToCache(latitude, longitude, json);
      return forecast;
    },
  };
}
