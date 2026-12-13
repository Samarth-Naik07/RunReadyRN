/**
 * Generates tools/parity/input.json: deterministic weather data that stresses
 * the Run Score thresholds. Run with `node tools/parity/generateInput.js`.
 * The same file is fed to the original Dart code (flutterParity.dart) and
 * to the JavaScript port (__tests__/flutterParity.test.js).
 */
const fs = require('fs');
const path = require('path');

// Small seeded PRNG (mulberry32) so the data never changes between runs.
let seed = 20260930;
function random() {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (list) => list[Math.floor(random() * list.length)];
const round1 = (n) => Math.round(n * 10) / 10;

// Values exactly on, just below and just above every threshold.
const feelsEdge = [-12, -10, -2.5, -0.5, 0, 4.9, 5, 9.9, 10, 20, 20.1, 24, 24.1, 30, 30.1, 34.5, 40, 41];
const rainEdge = [0, 1, 20, 21, 49, 50, 51, 100];
const windEdge = [0, 9.9, 10, 15, 15.1, 25, 25.1, 39.9, 40, 55];
const uvEdge = [0, 1.5, 2, 2.5, 5.95, 6, 8, 10, 11.2];
const humEdge = [10, 60, 61, 80, 99, 100];

const hours = [];
const start = Date.UTC(2026, 8, 30, 0); // 30 Sep 2026 00:00 (floating local)
for (let i = 0; i < 168; i++) {
  if (i === 70 || i === 71) continue; // a gap: windows must not span it
  const t = new Date(start + i * 3600000).toISOString().slice(0, 16);
  const edge = random() < 0.35;
  const feels = edge ? pick(feelsEdge) : round1(-12 + random() * 55);
  hours.push({
    time: t,
    temperature: round1(feels - 3 + random() * 6),
    apparentTemperature: feels,
    precipitationProbability: edge ? pick(rainEdge) : Math.floor(random() * 101),
    relativeHumidity: edge ? pick(humEdge) : 30 + Math.floor(random() * 71),
    windSpeed: edge ? pick(windEdge) : round1(random() * 50),
    uvIndex: edge ? pick(uvEdge) : round1(random() * 11),
    weatherCode: pick([0, 1, 2, 3, 45, 51, 61, 80, 95]),
  });
}

// "Now" values: every 7 hours plus some awkward minutes.
const nows = [];
for (let i = 0; i < 160; i += 7) {
  nows.push(new Date(start + i * 3600000 + pick([0, 1, 30, 59]) * 60000).toISOString().slice(0, 16));
}

fs.writeFileSync(path.join(__dirname, 'input.json'), JSON.stringify({ hours, nows }, null, 1) + '\n');
console.log(`Wrote ${hours.length} hours and ${nows.length} "now" values.`);
