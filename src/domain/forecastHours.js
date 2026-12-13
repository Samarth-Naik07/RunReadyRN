/**
 * Picking hours out of a forecast relative to "now".
 * Port of Flutter `forecast_hours.dart`. `now` is the location's current
 * floating time (see time.js → nowAtLocation).
 */

/**
 * Index of the forecast hour that contains `now` (the list starts at
 * midnight). Falls back to 0 if `now` is before the first hour.
 */
export function currentHourIndex(forecast, now) {
  const { hours } = forecast;
  for (let i = hours.length - 1; i >= 0; i--) {
    if (hours[i].time <= now) return i;
  }
  return 0;
}

/** The forecast hour that contains `now`, or undefined for an empty forecast. */
export function currentHour(forecast, now) {
  return forecast.hours[currentHourIndex(forecast, now)];
}

/**
 * Up to `count` hours starting at `now`.
 *
 * With `includeCurrent` (the default) the list starts with the hour that
 * contains `now`, e.g. 14:00 at 14:20. Without it, the list starts with the
 * first hour that hasn't begun yet, e.g. 15:00 at 14:20.
 */
export function upcomingHours(forecast, now, { count = 12, includeCurrent = true } = {}) {
  const start = includeCurrent
    ? currentHourIndex(forecast, now)
    : forecast.hours.findIndex((hour) => hour.time > now);

  // findIndex returns -1 when every hour has already started.
  if (start < 0) return [];
  return forecast.hours.slice(start, start + count);
}
