/**
 * Everything the "Plan Your Run" screen needs, as pure functions:
 * night-time filtering, which hours to search, the best window, the
 * alternatives, sorting, and the human-readable reason.
 *
 * Ports of Flutter `running_hours.dart`, `run_score_provider.dart`,
 * `run_window_sort.dart` and `run_window_summary.dart`.
 */

import { dateKeyOf, hoursOnDate } from './dates';
import { upcomingHours } from './forecastHours';
import { bestWindow, compareByScoreThenStart, rankedWindows, scoreHours } from './runScore';
import { hourOf } from './time';

/** The earliest hour a running window may start (5:00 AM). */
export const FIRST_RUN_START_HOUR = 5;

/** The latest hour a 2-hour window may start (10:00 PM), ending at midnight. */
export const LAST_RUN_START_HOUR = 22;

/** How far ahead to look for the best time to run. */
export const SEARCH_HOURS = 24;

/** Alternatives scoring below this are not worth suggesting. */
export const MIN_SUITABLE_SCORE = 60;

/** How many windows to show in total, including the best one. */
export const MAX_WINDOWS = 5;

/**
 * True if an hour starting at `time` can be part of a running window:
 * 5:00 AM up to and including the 11:00 PM hour (the second hour of the
 * 10 PM – 12 AM window).
 */
export function isRunningHour(time) {
  const hour = hourOf(time);
  return hour >= FIRST_RUN_START_HOUR && hour <= LAST_RUN_START_HOUR + 1;
}

/**
 * Keeps only hours that can be part of a running window. Windows are built
 * from back-to-back hours only, so removing 00:00–04:59 also means no window
 * starts before 5 AM, starts after 10 PM, or runs past midnight.
 */
export function runningHoursOnly(hours) {
  return hours.filter((hour) => isRunningHour(hour.time));
}

/**
 * The hours to search: the next 24 hours that haven't started yet (so a
 * suggestion is never in the past), limited to running hours.
 *
 * `now` must be the location's current time (see nowAtLocation). Calling
 * this again with a later `now` drops hours that have since started, which
 * is how the app avoids recommending past windows when left open.
 */
export function runSearchHours(forecast, now) {
  return runningHoursOnly(
    upcomingHours(forecast, now, { count: SEARCH_HOURS, includeCurrent: false }),
  );
}

/**
 * The full plan for the Plan Your Run screen:
 *   best   – the best 2-hour window, or null if none fits
 *   others – up to 4 more non-overlapping windows scoring ≥ 60, each with
 *            its rank (the best window is #1, so these start at #2)
 */
export function planRun(forecast, now) {
  return planFromHours(runSearchHours(forecast, now));
}

/** Best window and ranked alternatives from already-filtered hours. */
function planFromHours(hours) {
  const best = bestWindow(hours);
  const others = rankedWindows(hours, { maxCount: MAX_WINDOWS })
    .slice(1) // the first one is the best window
    .filter((window) => window.score >= MIN_SUITABLE_SCORE)
    .map((window, index) => ({ rank: index + 2, window }));

  return { best, others };
}

/**
 * The hours to search for a selected date: that local day's running hours
 * (05:00–24:00) that haven't started yet. For today this is exactly the
 * original next-24-hours search, so the default behaviour is unchanged.
 */
export function runSearchHoursForDate(forecast, now, dateKey) {
  if (dateKey === dateKeyOf(now)) return runSearchHours(forecast, now);
  return runningHoursOnly(hoursOnDate(forecast, dateKey).filter((hour) => hour.time > now));
}

/**
 * The Plan Your Run result for a selected date, with exactly the same
 * scoring, tie-breaking, overlap and ≥ 60 rules as planRun.
 */
export function planRunForDate(forecast, now, dateKey) {
  return planFromHours(runSearchHoursForDate(forecast, now, dateKey));
}

/**
 * The single best running hour (05:00–23:00) of a day, for the Home day
 * overview. Highest Run Score wins; ties go to the earlier hour. Null if the
 * day has no running hours.
 */
export function bestHourOf(hours) {
  let best = null;
  for (const scored of scoreHours(runningHoursOnly(hours))) {
    if (best === null || scored.score > best.score) best = scored;
  }
  return best;
}

/**
 * Weather summary for a whole day (Home, when a future date is selected).
 * Raw values; the screen rounds them for display.
 */
export function daySummary(hours) {
  if (hours.length === 0) return null;
  const values = (pick) => hours.map(pick);
  const max = (pick) => Math.max(...values(pick));
  const min = (pick) => Math.min(...values(pick));

  return {
    high: max((h) => h.temperature),
    low: min((h) => h.temperature),
    feelsLikeHigh: max((h) => h.apparentTemperature),
    feelsLikeLow: min((h) => h.apparentTemperature),
    maxWind: max((h) => h.windSpeed),
    averageHumidity: values((h) => h.relativeHumidity).reduce((a, b) => a + b, 0) / hours.length,
    maxUv: max((h) => h.uvIndex),
    maxRain: max((h) => h.precipitationProbability),
    // The condition shown for the day: midday, or the closest hour to it.
    middayHour: hours.reduce((closest, h) =>
      Math.abs(hourOf(h.time) - 12) < Math.abs(hourOf(closest.time) - 12) ? h : closest,
    ),
  };
}

/** How the alternative windows are ordered. */
export const RunWindowSort = Object.freeze({
  highestScore: 'highestScore',
  earliestTime: 'earliestTime',
});

export const RUN_WINDOW_SORT_LABELS = Object.freeze({
  [RunWindowSort.highestScore]: 'Highest Run Score',
  [RunWindowSort.earliestTime]: 'Earliest Time',
});

/**
 * Returns ranked windows in the chosen order, without changing them. The
 * rank stays with its window, so "#3" always means the third-best score.
 */
export function sortRunWindows(rankedList, sort) {
  const sorted = [...rankedList];
  if (sort === RunWindowSort.highestScore) {
    sorted.sort((a, b) => compareByScoreThenStart(a.window, b.window));
  } else {
    sorted.sort((a, b) => a.window.start - b.window.start);
  }
  return sorted;
}

const capitalize = (text) => text[0].toUpperCase() + text.slice(1);

/**
 * A short reason for a recommended window, from the average weather across
 * its hours. Example: "Low rain chance and light wind. Hot, so take water."
 */
export function describeRunWindow(window) {
  const hours = window.hourlyScores.map((s) => s.hour);
  const average = (pick) => hours.reduce((sum, h) => sum + pick(h), 0) / hours.length;

  const rain = average((h) => h.precipitationProbability);
  const feelsLike = average((h) => h.apparentTemperature);
  const wind = average((h) => h.windSpeed);
  const uv = average((h) => h.uvIndex);

  // Good things about the window, most important first.
  const positives = [];
  if (rain <= 20) positives.push('low rain chance');
  if (feelsLike >= 10 && feelsLike <= 24) positives.push('comfortable temperature');
  if (wind <= 15) positives.push('light wind');
  if (uv <= 2) positives.push('low UV');

  // The single most important concern, if any.
  let caution = null;
  if (rain >= 50) caution = 'Rain is likely, so plan for wet roads.';
  else if (feelsLike > 30) caution = 'Hot, so take water.';
  else if (feelsLike < 5) caution = 'Cold, so dress in layers.';
  else if (wind > 25) caution = 'Windy, so expect some headwind.';
  else if (uv >= 6) caution = 'High UV, so wear sunscreen.';

  const sentences = [];
  if (positives.length > 0) sentences.push(`${capitalize(positives.slice(0, 2).join(' and '))}.`);
  if (caution) sentences.push(caution);

  if (sentences.length === 0) return 'The best conditions coming up.';
  return sentences.join(' ');
}
