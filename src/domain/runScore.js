/**
 * Run Score calculator, a direct port of the Flutter `RunScoreCalculator`.
 *
 * Every weather factor is scored 0–100, then combined with fixed weights.
 * Pure functions only: no clock, no randomness, no React. The same input
 * always gives the same result.
 *
 * An "hour" object looks like:
 *   { time, temperature, apparentTemperature, precipitationProbability,
 *     relativeHumidity, windSpeed, uvIndex, weatherCode }
 */

import { addHours, HOUR_MS } from './time';

// How much each factor counts. They add up to 1.0.
export const WEIGHTS = Object.freeze({
  temperature: 0.35,
  rain: 0.3,
  wind: 0.2,
  uv: 0.1,
  humidity: 0.05,
});

/**
 * Where `value` sits between `from` and `to`, as 0–100 (clamped).
 * For example, 25 between 10 and 40 is 50.
 */
function scale(value, from, to) {
  const fraction = (value - from) / (to - from);
  return Math.min(Math.max(fraction, 0), 1) * 100;
}

/**
 * Feels-like temperature in °C. 10–20 °C is ideal (100). Falls linearly to 0
 * at -10 °C on the cold side and at 40 °C on the hot side.
 */
export function temperatureScore(feelsLike) {
  const coldLimit = -10;
  const idealMin = 10;
  const idealMax = 20;
  const hotLimit = 40;

  if (feelsLike < idealMin) return scale(feelsLike, coldLimit, idealMin);
  if (feelsLike > idealMax) return 100 - scale(feelsLike, idealMax, hotLimit);
  return 100;
}

/** Chance of rain 0–100 %: 0 % is 100, 100 % is 0. */
export function rainScore(precipitationProbability) {
  return 100 - scale(precipitationProbability, 0, 100);
}

/** Wind in km/h: up to 10 is 100, falling to 0 at 40. */
export function windScore(windSpeed) {
  return 100 - scale(windSpeed, 10, 40);
}

/** UV index: up to 2 is 100, falling to 0 at 10. */
export function uvScore(uvIndex) {
  return 100 - scale(uvIndex, 2, 10);
}

/** Relative humidity 0–100 %: up to 60 % is 100, falling to 0 at 100 %. */
export function humidityScore(relativeHumidity) {
  return 100 - scale(relativeHumidity, 60, 100);
}

/** The weighted Run Score (0–100, unrounded) for one forecast hour. */
export function scoreHour(hour) {
  const score =
    temperatureScore(hour.apparentTemperature) * WEIGHTS.temperature +
    rainScore(hour.precipitationProbability) * WEIGHTS.rain +
    windScore(hour.windSpeed) * WEIGHTS.wind +
    uvScore(hour.uvIndex) * WEIGHTS.uv +
    humidityScore(hour.relativeHumidity) * WEIGHTS.humidity;

  return { hour, score };
}

/** Scores every hour, keeping their order. */
export function scoreHours(hours) {
  return hours.map(scoreHour);
}

/** True if each hour is exactly one hour after the previous one. */
function areConsecutive(scored) {
  for (let i = 1; i < scored.length; i++) {
    const gap = scored[i].hour.time.getTime() - scored[i - 1].hour.time.getTime();
    if (gap !== HOUR_MS) return false;
  }
  return true;
}

/** Builds a window `{ start, end, score, hourlyScores }` from scored hours. */
function toWindow(scored) {
  const average = scored.reduce((sum, s) => sum + s.score, 0) / scored.length;
  return {
    start: scored[0].hour.time,
    end: addHours(scored[scored.length - 1].hour.time, 1),
    score: average,
    hourlyScores: Object.freeze([...scored]),
  };
}

/**
 * Every consecutive `windowHours`-hour window, in time order. Only
 * back-to-back hours (exactly one hour apart) form a window.
 */
export function allWindows(hours, { windowHours = 2 } = {}) {
  const scores = scoreHours(hours);
  const windows = [];
  for (let i = 0; i + windowHours <= scores.length; i++) {
    const slice = scores.slice(i, i + windowHours);
    if (areConsecutive(slice)) windows.push(toWindow(slice));
  }
  return windows;
}

/**
 * The window with the highest average Run Score, or null if none fits.
 * On a tie the earliest window wins (only a strictly higher score replaces
 * the current best).
 */
export function bestWindow(hours, { windowHours = 2 } = {}) {
  let best = null;
  for (const window of allWindows(hours, { windowHours })) {
    if (best === null || window.score > best.score) best = window;
  }
  return best;
}

/** Highest score first; ties go to the earlier window. */
export function compareByScoreThenStart(a, b) {
  if (b.score !== a.score) return b.score > a.score ? 1 : -1;
  return a.start.getTime() - b.start.getTime();
}

/**
 * Up to `maxCount` windows that don't overlap, best first.
 *
 * The first entry is always the same as `bestWindow`. Each next entry is the
 * best remaining window that shares no hour with those already picked.
 */
export function rankedWindows(hours, { windowHours = 2, maxCount = 5 } = {}) {
  const candidates = allWindows(hours, { windowHours }).sort(compareByScoreThenStart);

  const picked = [];
  for (const window of candidates) {
    if (picked.length === maxCount) break;
    const overlaps = picked.some(
      (p) => window.start < p.end && p.start < window.end,
    );
    if (!overlaps) picked.push(window);
  }
  return picked;
}
