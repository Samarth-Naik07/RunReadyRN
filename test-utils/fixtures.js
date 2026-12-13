import { localTime } from '../src/domain/time';

/**
 * A forecast hour with perfect running weather unless overridden, mirroring
 * the `hourAt` helper in the Flutter tests. Run Score with only `rain` set
 * is 100 - 0.3 × rain.
 */
export function hourAt(
  time,
  { feelsLike = 15, rain = 0, wind = 5, uv = 1, humidity = 50, code = 0 } = {},
) {
  return {
    time: typeof time === 'number' ? localTime(2026, 9, 30, time) : time,
    temperature: feelsLike,
    apparentTemperature: feelsLike,
    precipitationProbability: rain,
    relativeHumidity: humidity,
    windSpeed: wind,
    uvIndex: uv,
    weatherCode: code,
  };
}

/** A minimal forecast object, as produced by parseForecast. */
export function forecastOf(hours, { utcOffsetSeconds = null, timezone = 'Asia/Kolkata' } = {}) {
  return { timezone, utcOffsetSeconds, hours, cachedAt: null };
}

/** A raw Open-Meteo response body for the given hours. */
export function openMeteoJson(hours, { timezone = 'Asia/Kolkata', utcOffsetSeconds = 19800 } = {}) {
  return {
    timezone,
    utc_offset_seconds: utcOffsetSeconds,
    hourly: {
      time: hours.map((h) => h.time.toISOString().slice(0, 16)),
      temperature_2m: hours.map((h) => h.temperature),
      apparent_temperature: hours.map((h) => h.apparentTemperature),
      precipitation_probability: hours.map((h) => h.precipitationProbability),
      relative_humidity_2m: hours.map((h) => h.relativeHumidity),
      wind_speed_10m: hours.map((h) => h.windSpeed),
      uv_index: hours.map((h) => h.uvIndex),
      weather_code: hours.map((h) => h.weatherCode),
    },
  };
}
