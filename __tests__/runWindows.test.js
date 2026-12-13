import {
  describeRunWindow,
  isRunningHour,
  planRun,
  runningHoursOnly,
  RunWindowSort,
  sortRunWindows,
} from '../src/domain/runWindows';
import { addHours, localTime } from '../src/domain/time';
import { forecastOf, hourAt } from '../test-utils/fixtures';

// Ported from the Flutter running_hours_test, run_score_provider_test,
// run_score_ranked_windows_test, run_window_sort_test and
// run_window_summary_test, plus the "app left open" fix.

/**
 * Two days from 30 Sep 00:00. Night hours (00–04) are perfect, 22–23 nearly
 * perfect, the rest worse, so the night would win if it were allowed.
 */
function twoDays() {
  const start = localTime(2026, 9, 30);
  return Array.from({ length: 48 }, (_, h) => {
    const hourOfDay = h % 24;
    const rain = hourOfDay < 5 ? 0 : hourOfDay >= 22 ? 10 : 50;
    return hourAt(addHours(start, h), { rain });
  });
}

function withinRunningHours(window) {
  const s = window.start;
  const midnight = localTime(s.getUTCFullYear(), s.getUTCMonth() + 1, s.getUTCDate() + 1);
  return s.getUTCHours() >= 5 && s.getUTCHours() <= 22 && window.end <= midnight;
}

describe('night-time filtering', () => {
  test('rejects 00:00–04:59 and accepts 5 AM through the 11 PM hour', () => {
    for (let h = 0; h < 5; h++) expect(isRunningHour(localTime(2026, 9, 30, h))).toBe(false);
    for (let h = 5; h < 24; h++) expect(isRunningHour(localTime(2026, 9, 30, h))).toBe(true);
  });

  test('runningHoursOnly drops night hours and keeps order', () => {
    const kept = runningHoursOnly(twoDays());
    expect(kept).toHaveLength(38); // 19 running hours × 2 days
    expect(kept[0].time).toEqual(localTime(2026, 9, 30, 5));
    expect(kept[kept.length - 1].time).toEqual(localTime(2026, 10, 1, 23));
  });

  test('10 PM – 12 AM is allowed and beats the daytime', () => {
    const { best } = planRun(forecastOf(twoDays()), localTime(2026, 9, 30, 4, 30));
    expect(best.start).toEqual(localTime(2026, 9, 30, 22));
    expect(best.end).toEqual(localTime(2026, 10, 1));
  });

  test('night windows never appear, even when they score best', () => {
    const { best, others } = planRun(forecastOf(twoDays()), localTime(2026, 9, 30, 20, 30));
    const all = [best, ...others.map((o) => o.window)];
    const starts = all.map((w) => w.start.getUTCHours());

    for (const nightStart of [1, 3, 4, 23]) expect(starts).not.toContain(nightStart);
    expect(all.every(withinRunningHours)).toBe(true);
    expect(best.start).toEqual(localTime(2026, 9, 30, 22));
  });
});

describe('planRun', () => {
  test('ignores hours that have already started', () => {
    const hours = [
      hourAt(6),
      hourAt(7),
      hourAt(8, { rain: 40 }),
      hourAt(9, { rain: 40 }),
      hourAt(10, { rain: 60 }),
    ];
    const { best } = planRun(forecastOf(hours), localTime(2026, 9, 30, 7, 30));
    expect(best.start).toEqual(localTime(2026, 9, 30, 8));
    expect(best.end).toEqual(localTime(2026, 9, 30, 10));
  });

  test('best is null when fewer than 2 upcoming hours remain', () => {
    const hours = [hourAt(21), hourAt(22), hourAt(23)];
    const plan = planRun(forecastOf(hours), localTime(2026, 9, 30, 22, 15));
    expect(plan.best).toBeNull();
    expect(plan.others).toEqual([]);
  });

  test('alternatives skip the best window and anything below 60', () => {
    const hours = [
      hourAt(5),
      hourAt(6),
      hourAt(7, { rain: 100, wind: 40 }), // 50
      hourAt(8, { rain: 100, wind: 40 }), // 50
      hourAt(9, { rain: 10 }), // 97
      hourAt(10, { rain: 10 }), // 97
    ];
    const { best, others } = planRun(forecastOf(hours), localTime(2026, 9, 30, 4, 30));
    expect(best.start.getUTCHours()).toBe(5);
    expect(others.map((o) => o.window.start.getUTCHours())).toEqual([9]);
    expect(others[0].rank).toBe(2);
  });

  test('shows at most 5 windows in total', () => {
    const { others } = planRun(forecastOf(twoDays()), localTime(2026, 9, 30, 4, 30));
    expect(others.length).toBeLessThanOrEqual(4);
    expect(others.map((o) => o.rank)).toEqual([2, 3, 4, 5].slice(0, others.length));
  });

  test('when the app stays open, later "now" values drop past windows', () => {
    // Fix for the Flutter app, which computed the plan once and kept
    // recommending a window after it had started.
    const hours = [hourAt(6), hourAt(7), hourAt(8, { rain: 30 }), hourAt(9, { rain: 30 })];
    const forecast = forecastOf(hours);

    const atOpen = planRun(forecast, localTime(2026, 9, 30, 5, 10));
    expect(atOpen.best.start).toEqual(localTime(2026, 9, 30, 6));

    const later = planRun(forecast, localTime(2026, 9, 30, 6, 5));
    // 06:00 has started, so the best is now 07–09 (avg 95.5), not 06–08.
    expect(later.best.start).toEqual(localTime(2026, 9, 30, 7));
    expect(later.best.start > localTime(2026, 9, 30, 6, 5)).toBe(true);
  });
});

describe('sortRunWindows', () => {
  const w = (startHour, score) => ({
    start: localTime(2026, 9, 30, startHour),
    end: localTime(2026, 9, 30, startHour + 2),
    score,
    hourlyScores: [],
  });
  const ranked = [
    { rank: 2, window: w(18, 90) },
    { rank: 3, window: w(8, 85) },
    { rank: 4, window: w(6, 85) },
    { rank: 5, window: w(12, 70) },
  ];

  test('highest score first, ties to the earlier window', () => {
    const sorted = sortRunWindows(ranked, RunWindowSort.highestScore);
    expect(sorted.map((r) => r.window.start.getUTCHours())).toEqual([18, 6, 8, 12]);
  });

  test('earliest time first, ranks kept with their windows', () => {
    const sorted = sortRunWindows(ranked, RunWindowSort.earliestTime);
    expect(sorted.map((r) => r.window.start.getUTCHours())).toEqual([6, 8, 12, 18]);
    expect(sorted.map((r) => r.rank)).toEqual([4, 3, 5, 2]);
  });

  test('does not modify the input', () => {
    const copy = [...ranked];
    sortRunWindows(ranked, RunWindowSort.earliestTime);
    expect(ranked).toEqual(copy);
  });
});

describe('describeRunWindow', () => {
  const windowWith = (opts) => {
    const hours = [hourAt(6, opts), hourAt(7, opts)];
    return {
      start: hours[0].time,
      end: localTime(2026, 9, 30, 8),
      score: 80,
      hourlyScores: hours.map((hour) => ({ hour, score: 80 })),
    };
  };

  test('names the top two good conditions', () => {
    expect(describeRunWindow(windowWith({}))).toBe(
      'Low rain chance and comfortable temperature.',
    );
  });

  test('adds the most important caution', () => {
    expect(describeRunWindow(windowWith({ feelsLike: 32 }))).toBe(
      'Low rain chance and light wind. Hot, so take water.',
    );
  });

  test('rain caution wins over heat', () => {
    expect(describeRunWindow(windowWith({ feelsLike: 32, rain: 60, uv: 3 }))).toBe(
      'Light wind. Rain is likely, so plan for wet roads.',
    );
  });

  test('cold, windy and UV cautions', () => {
    expect(describeRunWindow(windowWith({ feelsLike: 2 }))).toBe(
      'Low rain chance and light wind. Cold, so dress in layers.',
    );
    expect(describeRunWindow(windowWith({ wind: 30 }))).toBe(
      'Low rain chance and comfortable temperature. Windy, so expect some headwind.',
    );
    expect(describeRunWindow(windowWith({ uv: 7 }))).toBe(
      'Low rain chance and comfortable temperature. High UV, so wear sunscreen.',
    );
  });

  test('falls back when there is nothing to say', () => {
    expect(describeRunWindow(windowWith({ feelsLike: 28, rain: 30, wind: 20, uv: 4 }))).toBe(
      'The best conditions coming up.',
    );
  });
});
