import { parseForecast } from '../src/services/weatherApi';
import { addHours, localTime } from '../src/domain/time';
import { hourAt, openMeteoJson } from './fixtures';

/** A promise you resolve or reject from the outside, to control timing. */
export function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/**
 * 48 hours from 30 Sep 2026 00:00 at a +5:30 location (like Panaji).
 * Rain chance per hour of day makes the scores easy to predict:
 * 06–07 is perfect (score 100), 18–19 nearly so (97), the rest worse.
 */
export function sampleForecast({ cachedAt = null, temperature = 27 } = {}) {
  const start = localTime(2026, 9, 30);
  const hours = Array.from({ length: 48 }, (_, i) => {
    const hourOfDay = i % 24;
    const rain = hourOfDay === 6 || hourOfDay === 7 ? 0 : hourOfDay === 18 || hourOfDay === 19 ? 10 : 40;
    return { ...hourAt(addHours(start, i), { rain, feelsLike: 15 }), temperature };
  });
  return { ...parseForecast(openMeteoJson(hours, { utcOffsetSeconds: 19800 })), cachedAt };
}

/** The real instant when it is `h:m` on 30 Sep 2026 in Panaji (UTC+5:30). */
export function panajiInstant(hour, minute = 0, day = 30) {
  return new Date(Date.UTC(2026, 8, day, hour, minute) - 19800 * 1000);
}

/**
 * A weather repository whose answers the test decides. Each call is
 * recorded with its coordinates and abort signal.
 */
export function controllableRepository() {
  const calls = [];
  return {
    calls,
    getHourlyForecast(args) {
      const call = { ...args, ...deferred() };
      calls.push(call);
      return call.promise;
    },
  };
}

/**
 * 11 days (today + 10) from 30 Sep 2026 00:00 at a +5:30 location, like a
 * real `forecast_days=11` response. On day d the hours (6 + d) and (7 + d)
 * are perfect (score 100) and the rest have 40 % rain (score 88), so each
 * date has its own predictable best window: 06:00 on day 0, 07:00 on day 1,
 * 09:00 on 3 Oct, and so on.
 */
export function multiDayForecast({ days = 11, cachedAt = null } = {}) {
  const start = localTime(2026, 9, 30);
  const hours = Array.from({ length: days * 24 }, (_, i) => {
    const d = Math.floor(i / 24);
    const hourOfDay = i % 24;
    const perfect = hourOfDay === 6 + d || hourOfDay === 7 + d;
    return { ...hourAt(addHours(start, i), { rain: perfect ? 0 : 40, feelsLike: 15 }), temperature: 20 + d };
  });
  return { ...parseForecast(openMeteoJson(hours, { utcOffsetSeconds: 19800 })), cachedAt };
}
