import { scoreHour, WEIGHTS, rainScore } from '../src/domain/runScore';
import { explainScore, runScoreRating, scoreBreakdown } from '../src/domain/scoreBreakdown';
import { dartRound } from '../src/domain/time';
import { hourAt } from '../test-utils/fixtures';

// Ported from the Flutter test/hour_score_breakdown_test.dart.

describe('scoreBreakdown', () => {
  test('points add up to the Run Score', () => {
    const hours = [
      hourAt(17),
      hourAt(17, { feelsLike: 34, rain: 70, wind: 20, uv: 8, humidity: 90 }),
      hourAt(17, { feelsLike: 0, rain: 20, wind: 30 }),
    ];
    for (const hour of hours) {
      const total = scoreBreakdown(hour).reduce((sum, f) => sum + f.points, 0);
      expect(total).toBeCloseTo(scoreHour(hour).score, 4);
    }
  });

  test('uses the calculator factor scores and weights', () => {
    const rain = scoreBreakdown(hourAt(17, { rain: 30 })).find((f) => f.label === 'Rain chance');
    expect(rain.value).toBe('30%');
    expect(rain.factorScore).toBe(rainScore(30));
    expect(rain.weight).toBe(WEIGHTS.rain);
    expect(rain.points).toBeCloseTo(21, 4);
    expect(rain.maxPoints).toBeCloseTo(30, 4);
  });

  test('lists the factors most important first', () => {
    expect(scoreBreakdown(hourAt(17)).map((f) => f.label)).toEqual([
      'Feels-like temperature',
      'Rain chance',
      'Wind',
      'UV index',
      'Humidity',
    ]);
  });

  test('formats negative temperatures the Dart way (halves away from zero)', () => {
    const temp = scoreBreakdown(hourAt(17, { feelsLike: -2.5 }))[0];
    expect(temp.value).toBe('-3°C'); // Math.round would give -2
  });
});

describe('explainScore', () => {
  test('perfect conditions', () => {
    expect(explainScore(scoreBreakdown(hourAt(17)))).toBe(
      'Close to ideal running conditions on every factor.',
    );
  });

  test('names the two biggest losses, biggest first', () => {
    // Lost points: rain 21, temperature 12.25, UV 5, humidity 1.25.
    const hour = hourAt(17, { feelsLike: 27, rain: 70, uv: 6, humidity: 70 });
    expect(explainScore(scoreBreakdown(hour))).toBe(
      'Lowered mostly by the rain chance (70%) and feels-like temperature (27°C).',
    );
  });

  test('names a single concern on its own', () => {
    expect(explainScore(scoreBreakdown(hourAt(17, { rain: 50 })))).toBe(
      'Lowered mostly by the rain chance (50%).',
    );
  });

  test('ignores factors that lost under 3 points', () => {
    // Humidity 80 % loses 2.5 points; nothing else loses any.
    expect(explainScore(scoreBreakdown(hourAt(17, { humidity: 80 })))).toBe(
      'Close to ideal running conditions on every factor.',
    );
  });

  test('equal losses keep the breakdown order', () => {
    // Wind 25 km/h loses 10 points, UV 10 loses 10 points: wind is listed
    // first in the breakdown, so it is named first.
    const hour = hourAt(17, { wind: 25, uv: 10 });
    expect(explainScore(scoreBreakdown(hour))).toBe(
      'Lowered mostly by the wind (25 km/h) and UV index (10).',
    );
  });
});

test('runScoreRating thresholds', () => {
  expect(runScoreRating(85)).toBe('Great');
  expect(runScoreRating(80)).toBe('Great');
  expect(runScoreRating(79.99)).toBe('Good');
  expect(runScoreRating(65)).toBe('Good');
  expect(runScoreRating(60)).toBe('Good');
  expect(runScoreRating(45)).toBe('Fair');
  expect(runScoreRating(40)).toBe('Fair');
  expect(runScoreRating(20)).toBe('Poor');
});

test('dartRound matches Dart num.round()', () => {
  expect(dartRound(2.5)).toBe(3);
  expect(dartRound(-2.5)).toBe(-3);
  expect(dartRound(-0.4)).toBe(0);
  expect(Object.is(dartRound(-0.4), -0)).toBe(false);
  expect(dartRound(76.49)).toBe(76);
});
