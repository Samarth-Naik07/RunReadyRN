import {
  allWindows,
  bestWindow,
  humidityScore,
  rainScore,
  rankedWindows,
  scoreHour,
  temperatureScore,
  uvScore,
  windScore,
} from '../src/domain/runScore';
import { localTime } from '../src/domain/time';
import { hourAt } from '../test-utils/fixtures';

// Ported from the Flutter test/run_score_calculator_test.dart and
// test/run_score_ranked_windows_test.dart, with the same expected values.

describe('factor scores', () => {
  test('temperature is 100 across the ideal 10–20 °C range', () => {
    expect(temperatureScore(10)).toBe(100);
    expect(temperatureScore(15)).toBe(100);
    expect(temperatureScore(20)).toBe(100);
  });

  test('temperature falls linearly when too hot', () => {
    expect(temperatureScore(30)).toBe(50);
    expect(temperatureScore(35)).toBe(25);
    expect(temperatureScore(40)).toBe(0);
    expect(temperatureScore(45)).toBe(0);
  });

  test('temperature falls linearly when too cold', () => {
    expect(temperatureScore(0)).toBe(50);
    expect(temperatureScore(-10)).toBe(0);
    expect(temperatureScore(-20)).toBe(0);
  });

  test('rain is the opposite of the rain probability', () => {
    expect(rainScore(0)).toBe(100);
    expect(rainScore(30)).toBe(70);
    expect(rainScore(100)).toBe(0);
  });

  test('wind is 100 up to 10 km/h, 0 from 40 km/h', () => {
    expect(windScore(0)).toBe(100);
    expect(windScore(10)).toBe(100);
    expect(windScore(25)).toBe(50);
    expect(windScore(40)).toBe(0);
    expect(windScore(60)).toBe(0);
  });

  test('UV is 100 up to 2, 0 from 10', () => {
    expect(uvScore(2)).toBe(100);
    expect(uvScore(6)).toBe(50);
    expect(uvScore(12)).toBe(0);
  });

  test('humidity is 100 up to 60 %, 0 at 100 %', () => {
    expect(humidityScore(60)).toBe(100);
    expect(humidityScore(80)).toBe(50);
    expect(humidityScore(100)).toBe(0);
  });
});

describe('scoreHour', () => {
  test('is 100 for perfect running weather', () => {
    expect(scoreHour(hourAt(6)).score).toBe(100);
  });

  test('combines every factor with its weight', () => {
    // 35 + 24 + 10 + 5 + 2.5
    const hour = hourAt(6, { feelsLike: 15, rain: 20, wind: 25, uv: 6, humidity: 80 });
    expect(scoreHour(hour).score).toBeCloseTo(76.5, 3);
  });

  test('uses the feels-like temperature, not the air temperature', () => {
    const hour = { ...hourAt(6), temperature: 15, apparentTemperature: 30 };
    expect(scoreHour(hour).score).toBeCloseTo(82.5, 3);
  });
});

describe('bestWindow', () => {
  test('finds the consecutive 2 hours with the highest average', () => {
    const hours = [
      hourAt(5, { rain: 0 }), //   100 best single hour...
      hourAt(6, { rain: 100 }), //  70
      hourAt(7, { rain: 30 }), //   91 ...but 07–09 is the best pair
      hourAt(8, { rain: 30 }), //   91
      hourAt(9, { rain: 100 }), //  70
    ];
    const window = bestWindow(hours);

    expect(window.start).toEqual(localTime(2026, 9, 30, 7));
    expect(window.end).toEqual(localTime(2026, 9, 30, 9));
    expect(window.score).toBeCloseTo(91, 3);
    expect(window.hourlyScores).toHaveLength(2);
    expect(window.hourlyScores[0].hour.time).toEqual(localTime(2026, 9, 30, 7));
  });

  test('picks the earliest window on a tie', () => {
    const window = bestWindow([hourAt(6), hourAt(7), hourAt(8)]);
    expect(window.start).toEqual(localTime(2026, 9, 30, 6));
    expect(window.score).toBe(100);
  });

  test('ignores hours that are not back-to-back', () => {
    const window = bestWindow([hourAt(6), hourAt(8), hourAt(9, { rain: 100 })]);
    expect(window.start).toEqual(localTime(2026, 9, 30, 8));
    expect(window.end).toEqual(localTime(2026, 9, 30, 10));
    expect(window.score).toBeCloseTo(85, 3);
  });

  test('returns null when there are fewer than 2 hours', () => {
    expect(bestWindow([])).toBeNull();
    expect(bestWindow([hourAt(6)])).toBeNull();
  });

  test('a window crosses midnight only with back-to-back hours', () => {
    const hours = [hourAt(localTime(2026, 9, 30, 23)), hourAt(localTime(2026, 10, 1, 0))];
    expect(allWindows(hours)).toHaveLength(1);
    expect(allWindows(hours)[0].end).toEqual(localTime(2026, 10, 1, 1));
  });
});

describe('rankedWindows', () => {
  // Hour scores: 5:100  6:100  7:94  8:70  9:70  10:97  11:97
  const hours = [
    hourAt(5),
    hourAt(6),
    hourAt(7, { rain: 20 }),
    hourAt(8, { rain: 100 }),
    hourAt(9, { rain: 100 }),
    hourAt(10, { rain: 10 }),
    hourAt(11, { rain: 10 }),
  ];

  test('starts with the same window as bestWindow', () => {
    const ranked = rankedWindows(hours);
    const best = bestWindow(hours);
    expect(ranked[0].start).toEqual(best.start);
    expect(ranked[0].score).toBe(best.score);
  });

  test('lists non-overlapping windows, best first', () => {
    // By score: 05–07 (100), 06–08 (97), 10–12 (97), 09–11 (83.5),
    // 07–09 (82), 08–10 (70). Picking the best free one each time gives
    // 05–07, 10–12 (06–08 ties at 97 but overlaps 05–07), 07–09.
    const ranked = rankedWindows(hours);
    expect(ranked.map((w) => w.start.getUTCHours())).toEqual([5, 10, 7]);
    expect(ranked.map((w) => Math.round(w.score))).toEqual([100, 97, 82]);
  });

  test('ties are broken by the earlier start', () => {
    // 06–08 and 10–12 both score 97: with 05–07 excluded, 06–08 would come
    // first, so drop 05 and check the order.
    const ranked = rankedWindows(hours.slice(1));
    expect(ranked.map((w) => w.start.getUTCHours())).toEqual([6, 10, 8]);
  });

  test('respects maxCount', () => {
    expect(rankedWindows(hours, { maxCount: 2 })).toHaveLength(2);
  });

  test('is empty when no window fits', () => {
    expect(rankedWindows([hourAt(6)])).toEqual([]);
  });
});
