import { hoursOnDate } from '../src/domain/dates';
import { scoreHour } from '../src/domain/runScore';
import { bestHourOf, daySummary, planRun, planRunForDate } from '../src/domain/runWindows';
import { explainScore, runScoreRating, scoreBreakdown } from '../src/domain/scoreBreakdown';
import { localTime } from '../src/domain/time';
import { hourAt } from '../test-utils/fixtures';
import { multiDayForecast } from '../test-utils/fakeWeather';

const forecast = multiDayForecast();
const NOW = localTime(2026, 9, 30, 5, 10); // 05:10 on 30 Sep, local time

describe('best running window for a selected date', () => {
  test('finds the best window on that day only', () => {
    // On 3 Oct (day 3) hours 09 and 10 are perfect.
    const { best, others } = planRunForDate(forecast, NOW, '2026-10-03');
    expect(best.start).toEqual(localTime(2026, 10, 3, 9));
    expect(best.end).toEqual(localTime(2026, 10, 3, 11));
    expect(best.score).toBe(100);

    const all = [best, ...others.map((o) => o.window)];
    for (const w of all) {
      expect(w.start >= localTime(2026, 10, 3, 5)).toBe(true); // no night start
      expect(w.end <= localTime(2026, 10, 4, 0)).toBe(true); // ends by midnight
    }
  });

  test('alternatives keep the original rules: no overlap, ≥ 60, at most 5 in total', () => {
    const { others } = planRunForDate(forecast, NOW, '2026-10-03');
    expect(others.map((o) => o.rank)).toEqual([2, 3, 4, 5]);
    expect(others.every((o) => o.window.score >= 60)).toBe(true);
    const windows = others.map((o) => o.window);
    for (const a of windows) {
      for (const b of windows) {
        if (a !== b) expect(a.start < b.end && b.start < a.end).toBe(false);
      }
    }
  });

  test('ties go to the earlier window, as before', () => {
    // 3 Oct after the 09–11 window: every other pair scores 88; the first
    // alternative is the earliest one that does not overlap 09–11.
    const { others } = planRunForDate(forecast, NOW, '2026-10-03');
    expect(others[0].window.start).toEqual(localTime(2026, 10, 3, 5));
  });

  test('today keeps the original next-24-hours search', () => {
    expect(planRunForDate(forecast, NOW, '2026-09-30')).toEqual(planRun(forecast, NOW));
  });

  test("a future day's plan covers that whole day, whatever the time now", () => {
    // At 08:30 on 1 Oct, the plan for 2 Oct still includes its early hours.
    const later = localTime(2026, 10, 1, 8, 30);
    const plan = planRunForDate(forecast, later, '2026-10-02');
    expect(plan.best.start).toEqual(localTime(2026, 10, 2, 8));
  });

  test('a date with no forecast has no window', () => {
    expect(planRunForDate(multiDayForecast({ days: 2 }), NOW, '2026-10-05')).toEqual({
      best: null,
      others: [],
    });
  });
});

describe('Run Score for a selected date', () => {
  test('uses the unchanged five-factor algorithm', () => {
    const hours = hoursOnDate(forecast, '2026-10-03');
    const nine = hours[9];
    const three = hours[3];
    expect(scoreHour(nine).score).toBe(100);
    expect(runScoreRating(scoreHour(nine).score)).toBe('Great');
    // 40 % rain: 35 + 18 + 20 + 10 + 5 = 88
    expect(scoreHour(three).score).toBeCloseTo(88, 10);
    expect(explainScore(scoreBreakdown(three))).toBe('Lowered mostly by the rain chance (40%).');
  });

  test('bestHourOf picks the highest-scoring running hour, earliest on ties', () => {
    const best = bestHourOf(hoursOnDate(forecast, '2026-10-03'));
    expect(best.hour.time).toEqual(localTime(2026, 10, 3, 9));
    expect(best.score).toBe(100);
  });

  test('bestHourOf ignores night hours', () => {
    const night = [hourAt(localTime(2026, 10, 3, 2)), hourAt(localTime(2026, 10, 3, 5), { rain: 50 })];
    expect(bestHourOf(night).hour.time).toEqual(localTime(2026, 10, 3, 5));
    expect(bestHourOf([hourAt(localTime(2026, 10, 3, 2))])).toBeNull();
  });

  test('daySummary gives the day’s extremes and its midday hour', () => {
    const hours = [
      hourAt(localTime(2026, 10, 3, 6), { feelsLike: 12, wind: 4, uv: 0, humidity: 90 }),
      hourAt(localTime(2026, 10, 3, 12), { feelsLike: 30, wind: 22, uv: 9, humidity: 50 }),
      hourAt(localTime(2026, 10, 3, 18), { feelsLike: 20, wind: 10, uv: 1, humidity: 70, rain: 60 }),
    ];
    const s = daySummary(hours);
    expect([s.low, s.high, s.feelsLikeLow, s.feelsLikeHigh]).toEqual([12, 30, 12, 30]);
    expect([s.maxWind, s.maxUv, s.maxRain, s.averageHumidity]).toEqual([22, 9, 60, 70]);
    expect(s.middayHour.time).toEqual(localTime(2026, 10, 3, 12));
    expect(daySummary([])).toBeNull();
  });
});
