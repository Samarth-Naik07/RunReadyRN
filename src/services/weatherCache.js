/**
 * Saves the latest forecast per location on the device with AsyncStorage,
 * so it can be shown when the network is unavailable. Survives restarts.
 * Port of Flutter `weather_cache.dart` (which used SharedPreferences).
 *
 * Each location has its own entry keyed by its coordinates, so a cached
 * Panaji forecast is never returned for Mumbai.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

/** All keys start with this, so clear() only touches weather data. */
export const KEY_PREFIX = 'weather_cache_';

/**
 * One key per location, e.g. "weather_cache_15.4909_73.8278". Four decimals
 * is about 11 m, so tiny floating-point differences still match.
 */
export function cacheKey(latitude, longitude) {
  return `${KEY_PREFIX}${latitude.toFixed(4)}_${longitude.toFixed(4)}`;
}

export function createWeatherCache(storage = AsyncStorage) {
  return {
    /** Saves the raw API JSON for this location, replacing older entries. */
    async save({ latitude, longitude, forecastJson, cachedAt }) {
      const entry = {
        latitude,
        longitude,
        // Stored in UTC so it reads back as the same moment after restarts.
        cachedAt: cachedAt.toISOString(),
        forecast: forecastJson,
      };
      await storage.setItem(cacheKey(latitude, longitude), JSON.stringify(entry));
    },

    /**
     * The saved entry `{ cachedAt: Date, forecastJson }` for this location,
     * or null if there is none. An unreadable entry (e.g. from an older
     * version) counts as "no cache" rather than crashing.
     */
    async load({ latitude, longitude }) {
      const raw = await storage.getItem(cacheKey(latitude, longitude));
      if (raw == null) return null;

      try {
        const entry = JSON.parse(raw);
        const cachedAt = new Date(entry.cachedAt);
        if (Number.isNaN(cachedAt.getTime()) || typeof entry.forecast !== 'object' || !entry.forecast) {
          return null;
        }
        return { cachedAt, forecastJson: entry.forecast };
      } catch {
        return null;
      }
    },

    /** Removes every cached forecast. */
    async clear() {
      const keys = await storage.getAllKeys();
      await storage.multiRemove(keys.filter((key) => key.startsWith(KEY_PREFIX)));
    },
  };
}
