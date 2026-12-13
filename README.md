# RunReady (React Native)

**Find the best time to go for a run.** RunReady scores the weather for any
city from 0 to 100, for the next 24 hours or any day up to 10 days ahead, and
recommends the best two-hour running window, with alternatives and a
plain-English explanation of every score.

This is a React Native + Expo rewrite of my original
[Flutter RunReady app](https://github.com/Samarth-Naik07/RunReady). The Run
Score algorithm was ported exactly, and an automated parity test runs the
original Dart code and the JavaScript port on the same data to prove they
agree.

## Screenshots

_Screenshots from an Android phone are coming soon._

<!-- SCREENSHOTS: add images to screenshots/ and replace this comment, e.g.
| Home | Plan Your Run | Hour Details | Search |
|---|---|---|---|
| ![Home](screenshots/home-light.jpg) | ![Plan](screenshots/plan-light.jpg) | ![Hour](screenshots/hour-light.jpg) | ![Search](screenshots/search-light.jpg) |
-->

## Features

- **Home**: the selected location, current temperature and feels-like,
  wind, humidity, UV index, the **Run Score for this hour** with its rating
  (Great / Good / Fair / Poor) and what lowered it, plus a scrollable
  24-hour forecast with rain chance.
- **Select Date**: pick today or any day up to 10 days ahead from a themed
  calendar (past and later days are disabled). For a later day, Home shows
  the day's high and low, wind, humidity, UV, the Run Score of its best hour
  and all 24 hours; Plan Your Run finds the best window on that day. The
  chosen date is shared by every screen.
- **Location Search**: search any city worldwide (Open-Meteo Geocoding)
  with debounced typing, loading, "no results" and error/retry states.
- **Plan Your Run**: the best 2-hour window in the next 24 hours (or on the
  selected date) with a reason ("Low rain chance and light wind. Hot, so take water."), up to four
  non-overlapping alternatives, and sorting by highest score or earliest
  time. Night hours (midnight–5 AM) are never recommended.
- **Hour Details**: full weather for any hour and a factor-by-factor
  breakdown of its Run Score ("Rain chance · 40% — 18 / 30 pts").
- **Offline**: the last forecast for each location is cached on the device
  and shown with a "Last updated" notice when the network fails.
- **Light and dark themes** that follow the phone's setting, rotation and
  tablet support, and screen-reader labels.

## How the Run Score works

Each forecast hour gets a 0–100 score from five weighted factors:

| Factor | Weight | 100 points when | 0 points at |
|---|---|---|---|
| Feels-like temperature | 35% | 10–20 °C | −10 °C or 40 °C |
| Rain probability | 30% | 0% | 100% |
| Wind speed | 20% | ≤ 10 km/h | 40 km/h |
| UV index | 10% | ≤ 2 | 10 |
| Humidity | 5% | ≤ 60% | 100% |

Between the limits each factor falls linearly. A window's score is the
average of its two hours. The best window is the highest-scoring pair of
back-to-back hours between 5 AM and midnight that hasn't started yet; ties
go to the earlier window. Alternatives must not overlap and must score at
least 60. For Today the app searches the next 24 hours; for a selected later
date it searches that day.

## Tech stack

- **React Native 0.88** with **Expo SDK 58**, JavaScript only
- **Expo Router** (file-based navigation, native stack)
- **Open-Meteo** Forecast and Geocoding APIs (free, no API key)
- **AsyncStorage** for the offline forecast cache
- **Jest** (`jest-expo`) and **React Native Testing Library**
- **EAS Build** for the installable Android APK

## Architecture

Business logic is plain JavaScript with no React imports, so it is easy to
test and reason about. Screens only display what it returns.

```
src/
├── app/                    Screens (Expo Router: every file is a route)
│   ├── _layout.js          Root: theme, navigation stack, WeatherProvider
│   ├── index.js            Home
│   ├── search.js           Location Search
│   ├── plan.js             Plan Your Run
│   └── hour/[time].js      Hour Details  (/hour/2026-09-30T17:00)
├── domain/                 Pure logic, ported 1:1 from the Flutter app
│   ├── runScore.js         Factor scores, weights, windows, ranking
│   ├── scoreBreakdown.js   Points per factor, rating, explanation
│   ├── runWindows.js       Night filter, plan, sorting, window reasons
│   ├── forecastHours.js    Current / upcoming hours
│   ├── dates.js            Selectable dates (today + 10), hours by local date
│   ├── format.js           Dates, times, labels, weather codes
│   └── time.js             Timezone-safe "floating" times, Dart rounding
├── services/               Talking to the outside world
│   ├── http.js             fetch + 10 s timeout + cancellation + typed errors
│   ├── weatherApi.js       Open-Meteo request and response parsing
│   ├── weatherCache.js     AsyncStorage cache, one entry per location
│   ├── weatherRepository.js  Network first, cache fallback
│   ├── locationService.js  Geocoding search and location helpers
│   └── appError.js         Friendly error types and messages
├── state/                  React state shared between screens
│   ├── WeatherContext.js   Selected location + forecast (Context + reducer)
│   ├── useNow.js           A clock that ticks every minute
│   ├── useSelectedDay.js   The selected date, checked against the location's clock
│   └── useLocationSearch.js  Debounced search with stale-result protection
├── components/             Reusable UI (cards, tiles, date picker, icons…)
└── theme/theme.js          Light/dark palettes, type scale, layout rules
__tests__/                  Jest test suites
tools/parity/               Runs the original Dart code for the parity test
```

**Data flow:** `WeatherProvider` (in `_layout.js`) loads the forecast for the
selected location through `weatherRepository`. Screens read it with
`useWeather()` and pass it to pure functions such as `planRun(forecast, now)`.
Picking a city calls `selectLocation()`, which starts a new request and
cancels the old one. One request fetches 11 days (`forecast_days=11`), so
picking a date with `selectDate()` needs no new request: every screen
filters the same forecast by the location's local date.

### Improvements over the Flutter version

1. **No past windows when the app stays open.** The plan is recalculated
   every minute and when the app returns to the foreground, so a window that
   has started is never recommended.
2. **No stale "Last updated" after a failed location change.** Every request
   clears the previous forecast, and the offline notice only appears for
   data that belongs to the current location.
3. **Correct Today/Tomorrow across daylight-saving changes.** Labels compare
   calendar dates instead of 24-hour periods, and forecast times are stored
   as the location's wall-clock time, so the phone's timezone or DST can't
   shift them.

## Getting started

Requirements: Node.js 20 or newer, and the **Expo Go** app (for Expo SDK 58)
on an Android phone or iPhone.

```bash
git clone https://github.com/Samarth-Naik07/RunReadyRN.git
cd RunReadyRN
npm install
npx expo start
```

Scan the QR code shown in the terminal with Expo Go (Android) or the Camera
app (iPhone). The phone and computer must be on the same Wi-Fi network; if
they can't connect (e.g. on college or office Wi-Fi), use
`npx expo start --tunnel` instead.

Edits to files in `src/` reload on the phone automatically. No API keys or
environment variables are needed.

To build and install a native debug build instead (needs Android Studio's
SDK), use `npm run android`.

## Tests and quality checks

```bash
npm test                  # all Jest suites
npx expo lint             # ESLint
```

The suites cover the Run Score, explanations, best and alternative windows,
night filtering, sorting and tie-breaking, timezone and DST handling,
response parsing, the AsyncStorage cache, timeouts, API errors and retry,
location search (debounce, stale responses), date selection (disabled past
and out-of-range days, filtering by local date, per-date plans, date kept
across navigation, loading/error/cache) and all four screens.

**Parity with Flutter:** `__tests__/flutterParity.test.js` compares the
JavaScript port with output from the original Dart code on 166 generated
hours (including every threshold edge) and 23 planning times. To regenerate
the fixture with a Flutter checkout at `C:/projects/RunReady`:

```bash
node tools/parity/generateInput.js
dart run tools/parity/flutterParity.dart
```

## Building the Android APK

The project is configured for [EAS Build](https://docs.expo.dev/build/introduction/)
(`eas.json`). The `preview` profile produces an APK you can install directly:

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

When the build finishes, EAS prints a link to download the APK.

<!-- APK_LINK -->

## Credits

Weather and geocoding data by [Open-Meteo](https://open-meteo.com/)
(CC BY 4.0). Icons from Google's Material Icons.

## License

MIT, see [LICENSE](LICENSE).
