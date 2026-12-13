/**
 * Text formatting for times, days, and weather. Ports of Flutter
 * `date_format.dart`, `run_window_format.dart` and the label half of
 * `weather_display.dart`. All inputs are floating times (see time.js).
 */

import { calendarDaysBetween } from './time';

/** Day names, Monday first (Dart's DateTime.weekday - 1). */
export const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "Monday" … "Sunday". JS counts Sunday as 0, so shift to Monday-first. */
export function weekdayName(time) {
  return WEEKDAY_NAMES[(time.getUTCDay() + 6) % 7];
}

export function monthName(time) {
  return MONTH_NAMES[time.getUTCMonth()];
}

const pad2 = (n) => String(n).padStart(2, '0');
const hour12 = (time) => time.getUTCHours() % 12 || 12;

/** "02:42 pm" (home screen clock). */
export function formatTime(time) {
  const period = time.getUTCHours() < 12 ? 'am' : 'pm';
  return `${pad2(hour12(time))}:${pad2(time.getUTCMinutes())} ${period}`;
}

/** "5 PM" (hourly forecast and hour details). */
export function formatHour(time) {
  const period = time.getUTCHours() < 12 ? 'AM' : 'PM';
  return `${hour12(time)} ${period}`;
}

/** "28 Sep, 4:32 PM" (the "Last updated" notice). */
export function formatShortDateTime(time) {
  const month = monthName(time).slice(0, 3);
  const period = time.getUTCHours() < 12 ? 'AM' : 'PM';
  return `${time.getUTCDate()} ${month}, ${hour12(time)}:${pad2(time.getUTCMinutes())} ${period}`;
}

/** "6:00 PM" (running windows). */
export function formatClock(time) {
  const period = time.getUTCHours() < 12 ? 'AM' : 'PM';
  return `${hour12(time)}:${pad2(time.getUTCMinutes())} ${period}`;
}

/** "6:00 PM – 8:00 PM". */
export function formatWindowRange(window) {
  return `${formatClock(window.start)} – ${formatClock(window.end)}`;
}

/** "30 September, Wednesday" (home header). */
export function formatHeaderDate(time) {
  return `${time.getUTCDate()} ${monthName(time)}, ${weekdayName(time)}`;
}

/** "Sat, 19 Dec" (the date pill). */
export function formatShortDate(time) {
  return `${weekdayName(time).slice(0, 3)}, ${time.getUTCDate()} ${monthName(time).slice(0, 3)}`;
}

/** "Wednesday, 30 September" (hour details). */
export function formatLongDate(time) {
  return `${weekdayName(time)}, ${time.getUTCDate()} ${monthName(time)}`;
}

/**
 * "Today", "Tomorrow", or the weekday name for later days.
 *
 * Counts calendar days rather than 24-hour periods. The Flutter version
 * used `difference(...).inDays`, which says "0 days" across a 23-hour
 * daylight-saving day and so labelled tomorrow's windows "Today".
 */
export function dayLabel(time, now) {
  const daysAhead = calendarDaysBetween(now, time);
  if (daysAhead === 0) return 'Today';
  if (daysAhead === 1) return 'Tomorrow';
  return weekdayName(time);
}

/** WHO UV index category. */
export function uvLevel(uv) {
  if (uv < 3) return 'Low';
  if (uv < 6) return 'Moderate';
  if (uv < 8) return 'High';
  if (uv < 11) return 'Very high';
  return 'Extreme';
}

/**
 * Maps a WMO weather code to a label and an icon kind. `hourOfDay` picks
 * night variants between 7 pm and 6 am. The icon kind is turned into an
 * actual icon by the WeatherIcon component.
 */
export function weatherInfo(code, hourOfDay) {
  const isNight = hourOfDay < 6 || hourOfDay >= 19;

  if (code === 0) return isNight ? ['Clear night', 'clearNight'] : ['Sunny', 'sunny'];
  if (code === 1 || code === 2) {
    return isNight ? ['Partly cloudy', 'partlyCloudyNight'] : ['Partly cloudy', 'partlyCloudy'];
  }
  if (code === 3) return ['Cloudy', 'cloudy'];
  if (code === 45 || code === 48) return ['Foggy', 'foggy'];
  if (code >= 51 && code <= 57) return ['Drizzle', 'drizzle'];
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return ['Rain', 'rain'];
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ['Snow', 'snow'];
  if (code >= 95) return ['Thunderstorm', 'thunderstorm'];
  return ['Unknown', 'unknown'];
}
