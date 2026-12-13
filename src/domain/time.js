/**
 * Time helpers for "floating" wall-clock times.
 *
 * Open-Meteo returns forecast times such as "2026-09-30T14:00" in the
 * forecast location's own local time (we call it with `timezone=auto`).
 * We store each of those as a JavaScript Date whose *UTC fields* hold that
 * wall-clock time, e.g. Date.UTC(2026, 8, 30, 14).
 *
 * Why: the phone's own timezone (and its daylight-saving changes) can then
 * never shift a forecast hour. "14:00 in Panaji" stays 14:00 even if the
 * phone is set to London time. Always read these dates with the getUTC*
 * methods, or with the helpers below.
 */

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** Builds a floating time. `month` is 1–12, like on a calendar. */
export function localTime(year, month, day, hour = 0, minute = 0, second = 0) {
  return new Date(Date.UTC(year, month - 1, day, hour, minute, second));
}

/**
 * Parses an Open-Meteo time such as "2026-09-30T14:00" into a floating time.
 * Throws a TypeError for anything else, so bad data is reported, not guessed.
 */
export function parseLocalTime(text) {
  const match =
    typeof text === 'string' &&
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(text);
  if (!match) throw new TypeError(`Invalid forecast time: ${text}`);

  const [, y, mo, d, h, mi, s] = match.map((part) => Number(part ?? 0));
  return localTime(y, mo, d, h, mi, s);
}

/**
 * The current time at the forecast location, as a floating time that can be
 * compared directly with forecast hours.
 *
 * With a known UTC offset (e.g. 19800 s = +5:30 for India) the device clock
 * is converted to the location's clock. Without one, the device's own wall
 * clock is used, exactly like the Flutter app.
 */
export function nowAtLocation(deviceNow, utcOffsetSeconds) {
  if (utcOffsetSeconds == null) {
    return localTime(
      deviceNow.getFullYear(),
      deviceNow.getMonth() + 1,
      deviceNow.getDate(),
      deviceNow.getHours(),
      deviceNow.getMinutes(),
      deviceNow.getSeconds(),
    );
  }
  return new Date(deviceNow.getTime() + utcOffsetSeconds * 1000);
}

export function addHours(time, hours) {
  return new Date(time.getTime() + hours * HOUR_MS);
}

/** Hour of day, 0–23, of a floating time. */
export function hourOf(time) {
  return time.getUTCHours();
}

/**
 * Whole calendar days from `from` to `to`, e.g. 1 for "tomorrow", whatever
 * the time of day. Compares calendar dates only, so a 23- or 25-hour day
 * (a daylight-saving change) can never turn "Tomorrow" into "Today".
 */
export function calendarDaysBetween(from, to) {
  const fromDay = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  const toDay = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate());
  return Math.round((toDay - fromDay) / DAY_MS);
}

/** Same instant? Works for floating times and null. */
export function sameTime(a, b) {
  return a != null && b != null && a.getTime() === b.getTime();
}

/** Serialises a floating time back to Open-Meteo form, "2026-09-30T14:00". */
export function formatLocalIso(time) {
  return time.toISOString().slice(0, 16);
}

/**
 * Rounds like Dart's `num.round()`: halves go away from zero.
 *
 * JavaScript's Math.round(-2.5) is -2, but Dart's (-2.5).round() is -3.
 * Every number the Flutter app displays was rounded the Dart way, so the
 * React Native app does the same to show identical values.
 */
export function dartRound(value) {
  const rounded = value < 0 ? -Math.round(-value) : Math.round(value);
  return rounded === 0 ? 0 : rounded; // never show "-0"
}

export { HOUR_MS, DAY_MS };
