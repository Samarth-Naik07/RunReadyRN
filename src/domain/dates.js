/**
 * Calendar dates for the "Select Date" feature.
 *
 * A date is a key string like "2026-12-19": a day on the *forecast
 * location's* calendar. "Today" comes from the location's clock (see
 * nowAtLocation), not the phone's, so in Panaji at 1 AM "today" is already
 * the next day even if the phone is set to London time.
 *
 * Strings are easy to compare ("2026-12-19" < "2026-12-20"), store in
 * state, and put in tests.
 */

import { DAY_MS, localTime } from './time';

/** Today plus up to this many days ahead can be selected. */
export const MAX_DAYS_AHEAD = 10;

/** Days of forecast to request: today + MAX_DAYS_AHEAD. */
export const FORECAST_DAYS = MAX_DAYS_AHEAD + 1;

const pad2 = (n) => String(n).padStart(2, '0');

/** "2026-12-19" for a floating time (its local calendar date). */
export function dateKeyOf(time) {
  return `${time.getUTCFullYear()}-${pad2(time.getUTCMonth() + 1)}-${pad2(time.getUTCDate())}`;
}

/** Midnight at the start of a date key, as a floating time. */
export function dateFromKey(key) {
  const [year, month, day] = key.split('-').map(Number);
  return localTime(year, month, day);
}

/** The date key `days` days after `key` (negative goes back). */
export function addDays(key, days) {
  return dateKeyOf(new Date(dateFromKey(key).getTime() + days * DAY_MS));
}

/** Every selectable date: today and the next MAX_DAYS_AHEAD days. */
export function selectableDates(todayKey) {
  return Array.from({ length: MAX_DAYS_AHEAD + 1 }, (_, i) => addDays(todayKey, i));
}

/** True for today up to today + MAX_DAYS_AHEAD; false for past or later. */
export function isSelectableDate(key, todayKey) {
  return key >= todayKey && key <= addDays(todayKey, MAX_DAYS_AHEAD);
}

/**
 * The date the app should show. `selected` is null for "Today". A
 * selection that has become invalid (it is now in the past after midnight,
 * or out of range after switching to a city in another timezone) falls
 * back to today.
 */
export function resolveSelectedDate(selected, todayKey) {
  if (selected == null || !isSelectableDate(selected, todayKey)) return todayKey;
  return selected;
}

/** The forecast hours that fall on a local date, in order. */
export function hoursOnDate(forecast, key) {
  return forecast.hours.filter((hour) => dateKeyOf(hour.time) === key);
}

/** True if the forecast has any hours on this date. */
export function hasForecastFor(forecast, key) {
  return forecast.hours.some((hour) => dateKeyOf(hour.time) === key);
}
