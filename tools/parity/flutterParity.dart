// Runs the ORIGINAL Flutter RunReady domain code on tools/parity/input.json
// and writes tools/parity/flutter-output.json for the JavaScript parity test.
//
// Usage (needs the Flutter/Dart SDK and a checkout of the Flutter repo):
//   dart run tools/parity/flutterParity.dart
// The Flutter repo location can be changed below. Only pure-Dart domain
// files are imported; nothing in the Flutter repo is modified.
import 'dart:convert';
import 'dart:io';

import 'file:///C:/projects/RunReady/lib/features/run_score/domain/hour_score_breakdown.dart';
import 'file:///C:/projects/RunReady/lib/features/run_score/domain/run_score_calculator.dart';
import 'file:///C:/projects/RunReady/lib/features/run_score/domain/run_score_models.dart';
import 'file:///C:/projects/RunReady/lib/features/run_score/domain/run_window_summary.dart';
import 'file:///C:/projects/RunReady/lib/features/run_score/domain/running_hours.dart';
import 'file:///C:/projects/RunReady/lib/features/weather/data/weather_models.dart';
import 'file:///C:/projects/RunReady/lib/features/weather/domain/forecast_hours.dart';

String iso(DateTime t) => t.toIso8601String().substring(0, 16);

Map<String, Object?> windowJson(RunWindow w) => {
  'start': iso(w.start),
  'end': iso(w.end),
  'score': w.score,
  'rounded': w.score.round(),
  'description': describeRunWindow(w),
};

void main() {
  final dir = File.fromUri(Platform.script).parent.path;
  final input = jsonDecode(File('$dir/input.json').readAsStringSync());
  const calc = RunScoreCalculator();

  final hours = [
    for (final h in input['hours'])
      HourlyWeather(
        time: DateTime.parse(h['time']),
        temperature: (h['temperature'] as num).toDouble(),
        apparentTemperature: (h['apparentTemperature'] as num).toDouble(),
        precipitationProbability: (h['precipitationProbability'] as num).toInt(),
        relativeHumidity: (h['relativeHumidity'] as num).toInt(),
        windSpeed: (h['windSpeed'] as num).toDouble(),
        uvIndex: (h['uvIndex'] as num).toDouble(),
        weatherCode: (h['weatherCode'] as num).toInt(),
      ),
  ];
  final forecast = HourlyForecast(timezone: 'Asia/Kolkata', hours: hours);

  final hourResults = [
    for (final h in hours)
      () {
        final score = calc.scoreHour(h).score;
        final breakdown = scoreBreakdown(h, calc);
        return {
          'time': iso(h.time),
          'score': score,
          'rounded': score.round(),
          'rating': runScoreRating(score),
          'explanation': explainScore(breakdown),
          'factors': [
            for (final f in breakdown)
              {'value': f.value, 'points': f.points, 'pointsRounded': f.points.round(), 'maxPoints': f.maxPoints.round()},
          ],
        };
      }(),
  ];

  // Same composition as run_score_provider.dart (searchHours 24, min 60, max 5).
  final plans = [
    for (final nowText in input['nows'])
      () {
        final now = DateTime.parse(nowText);
        final search = runningHoursOnly(upcomingHours(forecast, now, count: 24, includeCurrent: false));
        final best = calc.bestWindow(search);
        final others = calc.rankedWindows(search, maxCount: 5).skip(1).where((w) => w.score >= 60.0).toList();
        return {
          'now': nowText,
          'best': best == null ? null : windowJson(best),
          'others': [for (final w in others) windowJson(w)],
        };
      }(),
  ];

  File('$dir/flutter-output.json').writeAsStringSync(
    '${const JsonEncoder.withIndent(' ').convert({'hours': hourResults, 'plans': plans})}\n',
  );
  stdout.writeln('Wrote ${hourResults.length} hour results and ${plans.length} plans.');
}
