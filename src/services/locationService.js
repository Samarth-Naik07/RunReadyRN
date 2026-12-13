/**
 * Location search with the Open-Meteo Geocoding API (no API key needed).
 * Port of Flutter `geocoding_api_client.dart`, `location_models.dart` and
 * `location_repository.dart`.
 */

import { buildUrl, getJson } from './http';

export const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';

/** Queries shorter than this (after trimming) are not sent. */
export const MIN_QUERY_LENGTH = 2;

/** The default location: Panaji, Goa (same as the Flutter app). */
export const PANAJI = Object.freeze({
  id: 1260607,
  name: 'Panaji',
  latitude: 15.4909,
  longitude: 73.8278,
  region: 'Goa',
  country: 'India',
  countryCode: 'IN',
  timezone: 'Asia/Kolkata',
});

/** Builds a location from one entry of the geocoding `results` array. */
export function parseLocation(json) {
  if (typeof json?.id !== 'number' || typeof json.name !== 'string') {
    throw new TypeError('Invalid geocoding result');
  }
  if (typeof json.latitude !== 'number' || typeof json.longitude !== 'number') {
    throw new TypeError('Invalid geocoding coordinates');
  }
  const optionalText = (value) => (typeof value === 'string' ? value : null);
  return {
    id: Math.trunc(json.id),
    name: json.name,
    latitude: json.latitude,
    longitude: json.longitude,
    region: optionalText(json.admin1), // state or region, e.g. "Goa"
    country: optionalText(json.country),
    countryCode: optionalText(json.country_code),
    timezone: optionalText(json.timezone),
  };
}

/**
 * Parses a geocoding response. Open-Meteo leaves out `results` entirely when
 * nothing matches, which gives an empty list.
 */
export function parseGeocodingResults(json) {
  const results = json?.results ?? [];
  if (!Array.isArray(results)) throw new TypeError('results is not a list');
  return results.map(parseLocation);
}

/** Short name for headers, e.g. "Panaji, Goa". */
export function displayName(location) {
  if (location.region == null || location.region === location.name) return location.name;
  return `${location.name}, ${location.region}`;
}

/** Where the place is, e.g. "Goa, India". Empty if nothing is known. */
export function areaDescription(location) {
  return [location.region, location.country].filter((part) => part != null).join(', ');
}

/** `fetchImpl` can be replaced in tests. */
export function createLocationRepository({ fetchImpl } = {}) {
  return {
    /**
     * Finds places matching `query`. Returns [] without a request when the
     * trimmed query is too short. Throws AppError / CancelledError.
     */
    async search(query, { signal } = {}) {
      const trimmed = query.trim();
      if (trimmed.length < MIN_QUERY_LENGTH) return [];

      const url = buildUrl(GEOCODING_URL, { name: trimmed, count: 10, language: 'en', format: 'json' });
      const json = await getJson(url, { signal, fetchImpl });
      return parseGeocodingResults(json);
    },
  };
}
