/**
 * Open-Meteo forecast API: building the request and parsing the response.
 * No API key is needed. Port of Flutter `api_client.dart` and
 * `weather_models.dart`.
 */

import { FORECAST_DAYS } from '../domain/dates';
import { parseLocalTime } from '../domain/time';
import { buildUrl, getJson } from './http';

export const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

export const HOURLY_VARIABLES = [
  'temperature_2m',
  'apparent_temperature',
  'precipitation_probability',
  'relative_humidity_2m',
  'wind_speed_10m',
  'uv_index',
  'weather_code',
];

export function forecastUrl(latitude, longitude) {
  return buildUrl(FORECAST_URL, {
    latitude,
    longitude,
    hourly: HOURLY_VARIABLES.join(','),
    // Times come back in the location's own local time, plus
    // utc_offset_seconds to convert "now" to that clock.
    timezone: 'auto',
    // Today plus 10 days, so every date in the date picker is covered by
    // this one request (and by its offline cache).
    forecast_days: FORECAST_DAYS,
  });
}

/** Fetches the raw Open-Meteo JSON. Throws AppError / CancelledError. */
export function fetchHourlyWeather({ latitude, longitude, signal, fetchImpl }) {
  return getJson(forecastUrl(latitude, longitude), { signal, fetchImpl });
}

function numberAt(list, index, name) {
  const value = list[index];
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new TypeError(`${name}[${index}] is not a number`);
  }
  return value;
}

function arrayField(hourly, name) {
  const list = hourly[name];
  if (!Array.isArray(list)) throw new TypeError(`hourly.${name} is missing`);
  return list;
}

/**
 * Builds a forecast from the decoded Open-Meteo JSON.
 *
 * Open-Meteo sends each variable as its own array where index i in every
 * array belongs to the same hour. This "zips" them into one object per hour:
 *   { time, temperature, apparentTemperature, precipitationProbability,
 *     relativeHumidity, windSpeed, uvIndex, weatherCode }
 *
 * Throws a TypeError for a response that doesn't have that shape (the
 * Flutter app's casts failed the same way). Whole-number fields are
 * truncated like Dart's `num.toInt()`.
 */
export function parseForecast(json) {
  const hourly = json?.hourly;
  if (hourly === null || typeof hourly !== 'object') throw new TypeError('hourly is missing');
  if (typeof json.timezone !== 'string') throw new TypeError('timezone is missing');

  const times = arrayField(hourly, 'time');
  const fields = Object.fromEntries(HOURLY_VARIABLES.map((name) => [name, arrayField(hourly, name)]));

  const hours = times.map((time, i) => ({
    time: parseLocalTime(time),
    temperature: numberAt(fields.temperature_2m, i, 'temperature_2m'),
    apparentTemperature: numberAt(fields.apparent_temperature, i, 'apparent_temperature'),
    precipitationProbability: Math.trunc(
      numberAt(fields.precipitation_probability, i, 'precipitation_probability'),
    ),
    relativeHumidity: Math.trunc(numberAt(fields.relative_humidity_2m, i, 'relative_humidity_2m')),
    windSpeed: numberAt(fields.wind_speed_10m, i, 'wind_speed_10m'),
    uvIndex: numberAt(fields.uv_index, i, 'uv_index'),
    weatherCode: Math.trunc(numberAt(fields.weather_code, i, 'weather_code')),
  }));

  const offset = json.utc_offset_seconds;
  return {
    timezone: json.timezone,
    // null means "same as this device", like the Flutter model.
    utcOffsetSeconds: typeof offset === 'number' ? Math.trunc(offset) : null,
    hours: Object.freeze(hours),
    // When this came from the offline cache: the time it was originally
    // fetched. null for fresh data.
    cachedAt: null,
  };
}
