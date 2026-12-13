/**
 * Parity with the original Flutter app.
 *
 * tools/parity/flutter-output.json was produced by running the ORIGINAL Dart
 * domain code (tools/parity/flutterParity.dart) on tools/parity/input.json.
 * Here the JavaScript port runs on the same input and must give the same
 * scores, ratings, explanations, windows, rankings and descriptions.
 */
import input from '../tools/parity/input.json';
import flutter from '../tools/parity/flutter-output.json';
import { scoreHour } from '../src/domain/runScore';
import { explainScore, runScoreRating, scoreBreakdown } from '../src/domain/scoreBreakdown';
import { describeRunWindow, planRun } from '../src/domain/runWindows';
import { dartRound, formatLocalIso, parseLocalTime } from '../src/domain/time';

const hours = input.hours.map((h) => ({ ...h, time: parseLocalTime(h.time) }));
const forecast = { timezone: 'Asia/Kolkata', utcOffsetSeconds: null, hours, cachedAt: null };

const windowJson = (w) => ({
  start: formatLocalIso(w.start),
  end: formatLocalIso(w.end),
  score: w.score,
  rounded: dartRound(w.score),
  description: describeRunWindow(w),
});

test('the fixture covers the whole input', () => {
  expect(flutter.hours).toHaveLength(hours.length);
  expect(flutter.plans).toHaveLength(input.nows.length);
});

describe.each(hours.map((h, i) => [input.hours[i].time, h, flutter.hours[i]]))(
  'hour %s',
  (time, hour, expected) => {
    test('score, rating, explanation and factors match Dart', () => {
      const { score } = scoreHour(hour);
      const breakdown = scoreBreakdown(hour);

      expect(score).toBeCloseTo(expected.score, 10);
      expect(dartRound(score)).toBe(expected.rounded);
      expect(runScoreRating(score)).toBe(expected.rating);
      expect(explainScore(breakdown)).toBe(expected.explanation);
      breakdown.forEach((f, i) => {
        expect(f.value).toBe(expected.factors[i].value);
        expect(f.points).toBeCloseTo(expected.factors[i].points, 10);
        expect(dartRound(f.points)).toBe(expected.factors[i].pointsRounded);
        expect(dartRound(f.maxPoints)).toBe(expected.factors[i].maxPoints);
      });
    });
  },
);

describe.each(input.nows.map((now, i) => [now, flutter.plans[i]]))('plan at %s', (now, expected) => {
  test('best window and alternatives match Dart', () => {
    const plan = planRun(forecast, parseLocalTime(now));
    const actual = {
      best: plan.best && windowJson(plan.best),
      others: plan.others.map((o) => windowJson(o.window)),
    };

    const strip = ({ score, ...rest }) => rest; // compare floats separately
    expect(actual.best && strip(actual.best)).toEqual(expected.best && strip(expected.best));
    expect(actual.others.map(strip)).toEqual(expected.others.map(strip));
    if (expected.best) expect(actual.best.score).toBeCloseTo(expected.best.score, 10);
    actual.others.forEach((o, i) => expect(o.score).toBeCloseTo(expected.others[i].score, 10));
  });
});
