import AsyncStorage from '@react-native-async-storage/async-storage';

import { CancelledError, ErrorKind, AppError } from '../src/services/appError';
import { buildUrl, getJson } from '../src/services/http';
import { forecastUrl, parseForecast } from '../src/services/weatherApi';
import { cacheKey, createWeatherCache } from '../src/services/weatherCache';
import { createWeatherRepository } from '../src/services/weatherRepository';
import { localTime } from '../src/domain/time';
import { hourAt, openMeteoJson } from '../test-utils/fixtures';

const jsonResponse = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

const forecastJson = (temperature = 25.5) =>
  openMeteoJson([{ ...hourAt(14), temperature }]);

beforeEach(() => AsyncStorage.clear());

describe('getJson', () => {
  test('returns the parsed body', async () => {
    const fetchImpl = jest.fn(async () => jsonResponse({ a: 1 }));
    await expect(getJson('https://x', { fetchImpl })).resolves.toEqual({ a: 1 });
  });

  test('no connection → network error', async () => {
    const fetchImpl = async () => {
      throw new TypeError('Network request failed');
    };
    await expect(getJson('https://x', { fetchImpl })).rejects.toMatchObject({ kind: ErrorKind.network });
  });

  test('HTTP error → server error with status code', async () => {
    const fetchImpl = async () => jsonResponse({ error: true }, 503);
    await expect(getJson('https://x', { fetchImpl })).rejects.toMatchObject({
      kind: ErrorKind.server,
      statusCode: 503,
      userMessage: 'The weather service is temporarily unavailable.',
    });
  });

  test('a body that is not JSON → invalid data', async () => {
    const fetchImpl = async () => ({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Unexpected token <');
      },
    });
    await expect(getJson('https://x', { fetchImpl })).rejects.toMatchObject({ kind: ErrorKind.invalidData });
  });

  describe('with fake timers', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    // A fetch that never answers until its signal is aborted, like a hung
    // connection.
    const hangingFetch = (url, { signal }) =>
      new Promise((_, reject) => {
        signal.addEventListener('abort', () => reject(new Error('Aborted')));
      });

    test('a slow request times out after 10 seconds', async () => {
      const promise = getJson('https://x', { fetchImpl: hangingFetch });
      const assertion = expect(promise).rejects.toMatchObject({
        kind: ErrorKind.timeout,
        userMessage: 'The weather request took too long. Try again.',
      });
      jest.advanceTimersByTime(10_000);
      await assertion;
    });

    test('aborting the caller signal throws CancelledError, not a timeout', async () => {
      const controller = new AbortController();
      const promise = getJson('https://x', { fetchImpl: hangingFetch, signal: controller.signal });
      controller.abort();
      await expect(promise).rejects.toBeInstanceOf(CancelledError);
    });
  });

  test('an already-aborted signal never calls fetch', async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchImpl = jest.fn();
    await expect(getJson('https://x', { fetchImpl, signal: controller.signal })).rejects.toBeInstanceOf(
      CancelledError,
    );
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('Open-Meteo request and parsing', () => {
  test('requests every hourly variable with timezone=auto', () => {
    const url = forecastUrl(15.4909, 73.8278);
    expect(url).toContain('https://api.open-meteo.com/v1/forecast?latitude=15.4909&longitude=73.8278');
    expect(url).toContain(
      'hourly=temperature_2m%2Capparent_temperature%2Cprecipitation_probability%2Crelative_humidity_2m%2Cwind_speed_10m%2Cuv_index%2Cweather_code',
    );
    expect(url).toContain('timezone=auto');
  });

  test('buildUrl encodes values', () => {
    expect(buildUrl('https://h/s', { name: 'São Paulo', n: 1 })).toBe('https://h/s?name=S%C3%A3o%20Paulo&n=1');
  });

  test('zips the hourly arrays into hours in local time', () => {
    const forecast = parseForecast({
      timezone: 'Europe/London',
      utc_offset_seconds: 3600,
      hourly: {
        time: ['2026-09-30T00:00', '2026-09-30T01:00'],
        temperature_2m: [12.3, 11.9],
        apparent_temperature: [10.1, 9.8],
        precipitation_probability: [5, 40],
        relative_humidity_2m: [80, 85],
        wind_speed_10m: [7.2, 9],
        uv_index: [0, 0],
        weather_code: [3, 61],
      },
    });

    expect(forecast.timezone).toBe('Europe/London');
    expect(forecast.utcOffsetSeconds).toBe(3600);
    expect(forecast.cachedAt).toBeNull();
    expect(forecast.hours).toHaveLength(2);
    expect(forecast.hours[1]).toEqual({
      time: localTime(2026, 9, 30, 1),
      temperature: 11.9,
      apparentTemperature: 9.8,
      precipitationProbability: 40,
      relativeHumidity: 85,
      windSpeed: 9,
      uvIndex: 0,
      weatherCode: 61,
    });
  });

  test('a missing offset means "same as the device"', () => {
    const json = forecastJson();
    delete json.utc_offset_seconds;
    expect(parseForecast(json).utcOffsetSeconds).toBeNull();
  });

  test('rejects responses with the wrong shape', () => {
    expect(() => parseForecast({})).toThrow(TypeError);
    const json = forecastJson();
    json.hourly.uv_index = [null];
    expect(() => parseForecast(json)).toThrow(TypeError);
  });
});

describe('weather cache (AsyncStorage)', () => {
  const cache = createWeatherCache();
  const fetchedAt = new Date('2026-09-30T08:00:00.000Z');

  test('saves and loads a forecast for the same location', async () => {
    await cache.save({ latitude: 15.4909, longitude: 73.8278, forecastJson: forecastJson(), cachedAt: fetchedAt });
    const entry = await cache.load({ latitude: 15.4909, longitude: 73.8278 });
    expect(entry.cachedAt).toEqual(fetchedAt);
    expect(entry.forecastJson).toEqual(forecastJson());
  });

  test('tiny coordinate differences find the same entry', async () => {
    expect(cacheKey(15.49090001, 73.8278)).toBe('weather_cache_15.4909_73.8278');
  });

  test('a cache for location A is not returned for location B', async () => {
    await cache.save({ latitude: 15.4909, longitude: 73.8278, forecastJson: forecastJson(), cachedAt: fetchedAt });
    await expect(cache.load({ latitude: 19.076, longitude: 72.8777 })).resolves.toBeNull();
  });

  test('a corrupted entry counts as no cache', async () => {
    await AsyncStorage.setItem(cacheKey(1, 2), '{not json');
    await expect(cache.load({ latitude: 1, longitude: 2 })).resolves.toBeNull();
    await AsyncStorage.setItem(cacheKey(1, 2), JSON.stringify({ cachedAt: 'nope', forecast: {} }));
    await expect(cache.load({ latitude: 1, longitude: 2 })).resolves.toBeNull();
  });

  test('clear removes cached forecasts but nothing else', async () => {
    await cache.save({ latitude: 1, longitude: 2, forecastJson: forecastJson(), cachedAt: fetchedAt });
    await AsyncStorage.setItem('other_setting', 'keep me');
    await cache.clear();
    expect(await AsyncStorage.getAllKeys()).toEqual(['other_setting']);
  });
});

describe('weather repository', () => {
  const panaji = { latitude: 15.4909, longitude: 73.8278 };
  const fetchedAt = new Date('2026-09-30T08:00:00.000Z');
  const later = new Date('2026-09-30T09:00:00.000Z');

  const repoWith = (fetchHourlyWeather, clock = () => fetchedAt) =>
    createWeatherRepository({ api: { fetchHourlyWeather }, cache: createWeatherCache(), clock });

  const offline = async () => {
    throw new AppError(ErrorKind.network, "You're offline. Check your connection and try again.");
  };

  test('a successful response is cached and returned as fresh', async () => {
    const forecast = await repoWith(async () => forecastJson()).getHourlyForecast(panaji);
    expect(forecast.cachedAt).toBeNull();
    expect(forecast.hours[0].temperature).toBe(25.5);

    const entry = await createWeatherCache().load(panaji);
    expect(entry.cachedAt).toEqual(fetchedAt);
  });

  test.each([ErrorKind.network, ErrorKind.timeout, ErrorKind.server])(
    '%s failure with a cache returns the cached forecast',
    async (kind) => {
      await repoWith(async () => forecastJson()).getHourlyForecast(panaji);
      const failing = repoWith(async () => {
        throw new AppError(kind, 'x');
      });

      const forecast = await failing.getHourlyForecast(panaji);
      expect(forecast.cachedAt).toEqual(fetchedAt); // when it was really fetched
      expect(forecast.hours[0].temperature).toBe(25.5);
    },
  );

  test('network failure without a cache throws the error', async () => {
    await expect(repoWith(offline).getHourlyForecast(panaji)).rejects.toMatchObject({ kind: ErrorKind.network });
  });

  test('a cache for location A is not used for location B', async () => {
    await repoWith(async () => forecastJson()).getHourlyForecast(panaji);
    await expect(repoWith(offline).getHourlyForecast({ latitude: 19.076, longitude: 72.8777 })).rejects.toMatchObject({
      kind: ErrorKind.network,
    });
  });

  test('a newer successful response replaces the cache', async () => {
    await repoWith(async () => forecastJson(25.5)).getHourlyForecast(panaji);
    await repoWith(async () => forecastJson(30), () => later).getHourlyForecast(panaji);

    const forecast = await repoWith(offline).getHourlyForecast(panaji);
    expect(forecast.hours[0].temperature).toBe(30);
    expect(forecast.cachedAt).toEqual(later);
  });

  test('unreadable data is not hidden by the cache and does not overwrite it', async () => {
    await repoWith(async () => forecastJson(25.5)).getHourlyForecast(panaji);
    await expect(repoWith(async () => ({ nonsense: true })).getHourlyForecast(panaji)).rejects.toMatchObject({
      kind: ErrorKind.invalidData,
      userMessage: "We couldn't read the weather data. Try again.",
    });
    const forecast = await repoWith(offline).getHourlyForecast(panaji);
    expect(forecast.hours[0].temperature).toBe(25.5);
  });

  test('an unexpected exception becomes an unknown error', async () => {
    const repo = repoWith(async () => {
      throw new Error('boom');
    });
    await expect(repo.getHourlyForecast(panaji)).rejects.toMatchObject({
      kind: ErrorKind.unknown,
      userMessage: 'Something went wrong. Please try again.',
    });
  });

  test('a cancelled request is not treated as offline, even with a cache', async () => {
    await repoWith(async () => forecastJson()).getHourlyForecast(panaji);
    const repo = repoWith(async () => {
      throw new CancelledError();
    });
    await expect(repo.getHourlyForecast(panaji)).rejects.toBeInstanceOf(CancelledError);
  });

  test('a cache that cannot be read reports the network error', async () => {
    const repo = createWeatherRepository({
      api: { fetchHourlyWeather: offline },
      cache: {
        load: async () => {
          throw new Error('storage broken');
        },
        save: async () => {},
      },
    });
    await expect(repo.getHourlyForecast(panaji)).rejects.toMatchObject({ kind: ErrorKind.network });
  });

  test('failing to save still returns fresh data', async () => {
    const repo = createWeatherRepository({
      api: { fetchHourlyWeather: async () => forecastJson() },
      cache: {
        load: async () => null,
        save: async () => {
          throw new Error('disk full');
        },
      },
    });
    await expect(repo.getHourlyForecast(panaji)).resolves.toMatchObject({ cachedAt: null });
  });
});
