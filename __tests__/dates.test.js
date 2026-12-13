import {
  addDays,
  dateKeyOf,
  FORECAST_DAYS,
  hasForecastFor,
  hoursOnDate,
  isSelectableDate,
  MAX_DAYS_AHEAD,
  resolveSelectedDate,
  selectableDates,
} from '../src/domain/dates';
import { localTime, nowAtLocation } from '../src/domain/time';
import { forecastUrl } from '../src/services/weatherApi';
import { multiDayForecast } from '../test-utils/fakeWeather';

const TODAY = '2026-09-30';

describe('selectable dates', () => {
  test('today and the next 10 days can be selected', () => {
    const dates = selectableDates(TODAY);
    expect(dates).toHaveLength(11);
    expect(dates[0]).toBe('2026-09-30');
    expect(dates[1]).toBe('2026-10-01'); // crosses the month end
    expect(dates[10]).toBe('2026-10-10');
    expect(dates.every((d) => isSelectableDate(d, TODAY))).toBe(true);
  });

  test('past dates are not selectable', () => {
    expect(isSelectableDate('2026-09-29', TODAY)).toBe(false);
    expect(isSelectableDate('2025-12-31', TODAY)).toBe(false);
  });

  test('nothing beyond 10 days ahead is selectable', () => {
    expect(MAX_DAYS_AHEAD).toBe(10);
    expect(isSelectableDate('2026-10-10', TODAY)).toBe(true);
    expect(isSelectableDate('2026-10-11', TODAY)).toBe(false);
  });

  test('the API is asked for exactly today + 10 days', () => {
    expect(FORECAST_DAYS).toBe(11);
    expect(forecastUrl(15.49, 73.83)).toContain('forecast_days=11');
  });

  test('addDays handles month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe("today comes from the location's clock", () => {
  test('in Panaji it can already be tomorrow compared with UTC', () => {
    // 20:00 UTC on 30 Sep is 01:30 on 1 Oct in Panaji (+5:30).
    const instant = new Date(Date.UTC(2026, 8, 30, 20, 0));
    expect(dateKeyOf(nowAtLocation(instant, 19800))).toBe('2026-10-01');
    expect(dateKeyOf(nowAtLocation(instant, -4 * 3600))).toBe('2026-09-30'); // New York
  });
});

describe('resolveSelectedDate', () => {
  test('null means today', () => {
    expect(resolveSelectedDate(null, TODAY)).toBe(TODAY);
  });

  test('a valid future date is kept', () => {
    expect(resolveSelectedDate('2026-10-03', TODAY)).toBe('2026-10-03');
  });

  test('a date that has become past (after midnight) falls back to today', () => {
    expect(resolveSelectedDate('2026-09-30', '2026-10-01')).toBe('2026-10-01');
  });

  test('an out-of-range date falls back to today', () => {
    expect(resolveSelectedDate('2026-10-11', TODAY)).toBe(TODAY);
  });
});

describe('hourly forecast filtering by local date', () => {
  const forecast = multiDayForecast();

  test('returns the 24 hours of the selected local day, in order', () => {
    const hours = hoursOnDate(forecast, '2026-10-03');
    expect(hours).toHaveLength(24);
    expect(hours[0].time).toEqual(localTime(2026, 10, 3, 0));
    expect(hours[23].time).toEqual(localTime(2026, 10, 3, 23));
  });

  test('midnight belongs to the new day, 23:00 to the old one', () => {
    expect(hoursOnDate(forecast, '2026-10-01')[0].time).toEqual(localTime(2026, 10, 1, 0));
    expect(hoursOnDate(forecast, '2026-09-30').at(-1).time).toEqual(localTime(2026, 9, 30, 23));
  });

  test('knows which dates have no data', () => {
    expect(hasForecastFor(forecast, '2026-10-10')).toBe(true);
    expect(hasForecastFor(forecast, '2026-10-11')).toBe(false);
    expect(hasForecastFor(multiDayForecast({ days: 7 }), '2026-10-08')).toBe(false);
  });
});
