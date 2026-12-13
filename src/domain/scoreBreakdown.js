/**
 * Explains a Run Score: per-factor points, the rating word, and a sentence
 * naming what lowered the score. Port of Flutter `hour_score_breakdown.dart`.
 * All scores come from runScore.js; nothing is recalculated here.
 */

import {
  WEIGHTS,
  humidityScore,
  rainScore,
  temperatureScore,
  uvScore,
  windScore,
} from './runScore';
import { dartRound } from './time';

function factor({ label, sentenceName, value, factorScore, weight }) {
  const points = factorScore * weight;
  const maxPoints = 100 * weight;
  return {
    label, // e.g. "Rain chance"
    sentenceName, // e.g. "rain chance", used mid-sentence
    value, // formatted weather value, e.g. "30%"
    factorScore, // the factor's own score, 0–100
    weight, // e.g. 0.30
    points, // points this factor added to the Run Score
    maxPoints, // the most points it can add
    pointsLost: maxPoints - points, // compared with perfect conditions
  };
}

/**
 * Splits an hour's Run Score into its five weighted factors, most important
 * first. The points add up to `scoreHour(hour).score`.
 */
export function scoreBreakdown(hour) {
  return [
    factor({
      label: 'Feels-like temperature',
      sentenceName: 'feels-like temperature',
      value: `${dartRound(hour.apparentTemperature)}°C`,
      factorScore: temperatureScore(hour.apparentTemperature),
      weight: WEIGHTS.temperature,
    }),
    factor({
      label: 'Rain chance',
      sentenceName: 'rain chance',
      value: `${hour.precipitationProbability}%`,
      factorScore: rainScore(hour.precipitationProbability),
      weight: WEIGHTS.rain,
    }),
    factor({
      label: 'Wind',
      sentenceName: 'wind',
      value: `${dartRound(hour.windSpeed)} km/h`,
      factorScore: windScore(hour.windSpeed),
      weight: WEIGHTS.wind,
    }),
    factor({
      label: 'UV index',
      sentenceName: 'UV index',
      value: `${dartRound(hour.uvIndex)}`,
      factorScore: uvScore(hour.uvIndex),
      weight: WEIGHTS.uv,
    }),
    factor({
      label: 'Humidity',
      sentenceName: 'humidity',
      value: `${hour.relativeHumidity}%`,
      factorScore: humidityScore(hour.relativeHumidity),
      weight: WEIGHTS.humidity,
    }),
  ];
}

/** A one-word rating for a Run Score. */
export function runScoreRating(score) {
  if (score >= 80) return 'Great';
  if (score >= 60) return 'Good';
  if (score >= 40) return 'Fair';
  return 'Poor';
}

/**
 * A short sentence naming what lowered the score the most: factors that lost
 * at least 3 points, biggest loss first, up to two.
 *
 * Example: "Lowered mostly by the rain chance (70%) and feels-like
 * temperature (34°C)."
 */
export function explainScore(breakdown) {
  // Array.prototype.sort is stable, like Dart's sort for lists this short,
  // so equal losses keep the breakdown's order.
  const concerns = breakdown
    .filter((f) => f.pointsLost >= 3)
    .sort((a, b) => b.pointsLost - a.pointsLost);

  if (concerns.length === 0) {
    return 'Close to ideal running conditions on every factor.';
  }

  const names = concerns.slice(0, 2).map((f) => `${f.sentenceName} (${f.value})`);
  return `Lowered mostly by the ${names.join(' and ')}.`;
}
