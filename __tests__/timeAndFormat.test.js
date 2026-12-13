import { currentHour, upcomingHours } from '../src/domain/forecastHours';
import {
  dayLabel,
  formatClock,
  formatHeaderDate,
  formatHour,
  formatShortDateTime,
  formatTime,
  uvLevel,
  weatherInfo,
} from '../src/domain/format';
import { calendarDaysBetween, localTime, nowAtLocation, parseLocalTime } from '../src/domain/time';
import { forecastOf, hourAt } from '../test-utils/fixtures';

describe('nowAtLocation (timezone handling)', () => {
  const instant = new Date(Date.UTC(2026, 8, 30, 10, 15)); // 10:15 UTC

  test('converts to the location clock using the UTC offset', () => {
    expect(nowAtLocation(instant, 3600)).toEqual(localTime(2026, 9, 30, 11, 15)); // London +1
    expect(nowAtLocation(instant, 19800)).toEqual(localTime(2026, 9, 30, 15, 45)); // Kolkata +5:30
    expect(nowAtLocation(instant, -14400)).toEqual(localTime(2026, 9, 30, 6, 15)); // New York -4
  });

  test('crosses the date line correctly', () => {
    const lateUtc = new Date(Date.UTC(2026, 8, 30, 20, 0));
    expect(nowAtLocation(lateUtc, 13 * 3600)).toEqual(localTime(2026, 10, 1, 9)); // Tonga
  });

  test("uses the device's wall clock when the offset is unknown", () => {
    const device = new Date(2026, 8, 30, 7, 30); // device-local 07:30
    expect(nowAtLocation(device, null)).toEqual(localTime(2026, 9, 30, 7, 30));
  });
});

describe('parseLocalTime', () => {
  test('reads Open-Meteo local times as floating wall-clock times', () => {
    const t = parseLocalTime('2026-09-30T14:00');
    expect(t.getUTCHours()).toBe(14);
    expect(t.getUTCDate()).toBe(30);
  });

  test('rejects anything else', () => {
    expect(() => parseLocalTime('2026-09-30')).toThrow(TypeError);
    expect(() => parseLocalTime(null)).toThrow(TypeError);
  });
});

describe('dayLabel and daylight saving', () => {
  test('Today, Tomorrow, then weekday names', () => {
    const now = localTime(2026, 9, 30, 21, 0); // Wednesday
    expect(dayLabel(localTime(2026, 9, 30, 22), now)).toBe('Today');
    expect(dayLabel(localTime(2026, 10, 1, 6), now)).toBe('Tomorrow');
    expect(dayLabel(localTime(2026, 10, 2, 6), now)).toBe('Friday');
  });

  test('"Tomorrow" stays correct across a 23-hour spring-forward day', () => {
    // Europe/London springs forward on 29 Mar 2026. At 23:30 on the 28th,
    // a window at 06:00 on the 29th is less than 24 real hours away (the
    // Flutter version's inDays gave 0, i.e. "Today").
    const now = localTime(2026, 3, 28, 23, 30);
    expect(dayLabel(localTime(2026, 3, 29, 6), now)).toBe('Tomorrow');
  });

  test('"Tomorrow" stays correct across a 25-hour fall-back day', () => {
    const now = localTime(2026, 10, 24, 0, 30);
    expect(dayLabel(localTime(2026, 10, 25, 23), now)).toBe('Tomorrow');
  });

  test('is not affected by the device timezone', () => {
    // Floating times never use the device timezone, whatever TZ jest runs in.
    expect(calendarDaysBetween(localTime(2026, 3, 29, 0), localTime(2026, 3, 29, 23, 59))).toBe(0);
    expect(calendarDaysBetween(localTime(2026, 3, 28, 23, 59), localTime(2026, 3, 29, 0))).toBe(1);
  });
});

describe('formatting', () => {
  const t = localTime(2026, 9, 28, 16, 32);
  test('matches the Flutter formats', () => {
    expect(formatTime(t)).toBe('04:32 pm');
    expect(formatTime(localTime(2026, 9, 28, 0, 5))).toBe('12:05 am');
    expect(formatHour(t)).toBe('4 PM');
    expect(formatHour(localTime(2026, 9, 28, 0))).toBe('12 AM');
    expect(formatHour(localTime(2026, 9, 28, 12))).toBe('12 PM');
    expect(formatClock(t)).toBe('4:32 PM');
    expect(formatShortDateTime(t)).toBe('28 Sep, 4:32 PM');
    expect(formatHeaderDate(localTime(2026, 9, 30))).toBe('30 September, Wednesday');
  });

  test('uvLevel categories', () => {
    expect([0, 3, 6, 8, 11].map(uvLevel)).toEqual(['Low', 'Moderate', 'High', 'Very high', 'Extreme']);
  });

  test('weatherInfo labels with night variants', () => {
    expect(weatherInfo(0, 12)[0]).toBe('Sunny');
    expect(weatherInfo(0, 22)[0]).toBe('Clear night');
    expect(weatherInfo(2, 5)[1]).toBe('partlyCloudyNight');
    expect(weatherInfo(63, 12)[0]).toBe('Rain');
    expect(weatherInfo(81, 12)[0]).toBe('Rain');
    expect(weatherInfo(86, 12)[0]).toBe('Snow');
    expect(weatherInfo(96, 12)[0]).toBe('Thunderstorm');
    expect(weatherInfo(4, 12)[0]).toBe('Unknown');
  });
});

describe('forecast hours', () => {
  const forecast = forecastOf([10, 11, 12, 13, 14].map((h) => hourAt(h)));

  test('current hour contains now', () => {
    expect(currentHour(forecast, localTime(2026, 9, 30, 12, 20)).time).toEqual(localTime(2026, 9, 30, 12));
    expect(currentHour(forecast, localTime(2026, 9, 30, 8)).time).toEqual(localTime(2026, 9, 30, 10));
  });

  test('upcoming hours with and without the current one', () => {
    const now = localTime(2026, 9, 30, 12, 20);
    expect(upcomingHours(forecast, now, { count: 2 }).map((h) => h.time.getUTCHours())).toEqual([12, 13]);
    expect(
      upcomingHours(forecast, now, { includeCurrent: false }).map((h) => h.time.getUTCHours()),
    ).toEqual([13, 14]);
    expect(upcomingHours(forecast, localTime(2026, 9, 30, 15), { includeCurrent: false })).toEqual([]);
  });
});
