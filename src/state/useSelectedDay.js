/**
 * Everything a screen needs to know about the selected date, resolved
 * against the forecast location's clock:
 *
 *   const day = useSelectedDay();
 *   day.now        current time at the location (ticks every minute)
 *   day.todayKey   today's date at the location, e.g. "2026-12-13"
 *   day.dateKey    the date to show (selected date, or today)
 *   day.isToday    true when showing today
 *   day.hasData    false if the loaded forecast has no hours for that date
 *   day.select(key) choose a date (today's key resets to "Today")
 *
 * A selection that became invalid (midnight passed, or a new city is in a
 * timezone where it is out of range) quietly falls back to today.
 */

import { dateKeyOf, hasForecastFor, resolveSelectedDate } from '../domain/dates';
import { useLocationNow } from './useNow';
import { useWeather } from './WeatherContext';

export function useSelectedDay() {
  const { forecast, selectedDate, selectDate } = useWeather();
  const now = useLocationNow(forecast);
  const todayKey = dateKeyOf(now);
  const dateKey = resolveSelectedDate(selectedDate, todayKey);

  // Picking today stores null, so "Today" keeps following the clock.
  const select = (key) => selectDate(key === todayKey ? null : key);

  return {
    now,
    todayKey,
    dateKey,
    isToday: dateKey === todayKey,
    hasData: forecast ? hasForecastFor(forecast, dateKey) : false,
    select,
  };
}
