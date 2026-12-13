/**
 * The date-selection feature end to end: real screens, navigation and
 * state, with only the network replaced.
 */
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';

import RootLayout from '../src/app/_layout';
import HomeScreen from '../src/app/index';
import SearchScreen from '../src/app/search';
import PlanScreen from '../src/app/plan';
import HourScreen from '../src/app/hour/[time]';
import { networkError } from '../src/services/appError';
import { controllableRepository, multiDayForecast, panajiInstant } from '../test-utils/fakeWeather';

let mockRepo;
jest.mock('../src/services/weatherRepository', () => ({
  createWeatherRepository: () => mockRepo,
}));
let mockLocationRepo;
jest.mock('../src/services/locationService', () => ({
  ...jest.requireActual('../src/services/locationService'),
  createLocationRepository: () => mockLocationRepo,
}));

const routes = {
  _layout: RootLayout,
  index: HomeScreen,
  search: SearchScreen,
  plan: PlanScreen,
  'hour/[time]': HourScreen,
};

beforeEach(() => {
  mockRepo = controllableRepository();
  jest.useFakeTimers({ now: panajiInstant(5, 10) }); // 05:10 on Wed 30 Sep in Panaji
});
afterEach(() => jest.useRealTimers());

async function openApp(forecast = multiDayForecast()) {
  await renderRouter(routes, { initialUrl: '/' });
  await act(async () => mockRepo.calls[0].resolve(forecast));
}

/** Opens the calendar from the current screen and confirms a date. */
async function pickDate(key, { nextMonth = key.startsWith('2026-10'), previousMonth = false } = {}) {
  await fireEvent.press(screen.getByTestId('date-selector'));
  if (nextMonth) await fireEvent.press(screen.getByTestId('next-month'));
  if (previousMonth) await fireEvent.press(screen.getByTestId('previous-month'));
  await fireEvent.press(screen.getByTestId(`day-${key}`));
  await fireEvent.press(screen.getByTestId('date-picker-ok'));
}

const selectorLabel = () => screen.getByTestId('date-selector-label');

test('Home starts on Today with the original current conditions', async () => {
  await openApp();
  expect(selectorLabel()).toHaveTextContent('Today');
  expect(screen.getByText('Now')).toBeOnTheScreen();
  expect(screen.getByTestId('current-temperature')).toHaveTextContent('20°C');
});

test('selecting a future date shows that day on Home with its Run Score', async () => {
  await openApp();
  await pickDate('2026-10-03');

  expect(selectorLabel()).toHaveTextContent('Sat, 3 Oct');
  expect(screen.getByTestId('day-overview')).toBeOnTheScreen();
  expect(screen.getByTestId('day-high')).toHaveTextContent('23°C'); // day 3 is 23 °C all day
  expect(screen.queryByText('Now')).toBeNull();

  // Best hour on 3 Oct is 9 AM, a perfect 100 ("Great").
  const score = within(screen.getByTestId('home-run-score'));
  expect(score.getByText('Best hour · 9 AM')).toBeOnTheScreen();
  expect(score.getByText('Great')).toBeOnTheScreen();
  expect(score.getByText('Close to ideal running conditions on every factor.')).toBeOnTheScreen();

  // The strip shows that day's 24 hours, from midnight.
  expect(within(screen.getByTestId('hourly-list')).getByText('12 AM')).toBeOnTheScreen();
  // No new request: the one forecast covers every date.
  expect(mockRepo.calls).toHaveLength(1);
});

test('Plan Your Run uses the selected date, and the date survives navigation', async () => {
  await openApp();
  await pickDate('2026-10-03');

  await fireEvent.press(screen.getByTestId('find-best-time'));
  expect(selectorLabel()).toHaveTextContent('Sat, 3 Oct');
  expect(screen.getByTestId('plan-period')).toHaveTextContent(
    'Scored for Saturday, 3 October using feels-like temperature',
    { exact: false },
  );
  const best = within(screen.getByTestId('best-window'));
  expect(best.getByText('Saturday')).toBeOnTheScreen();
  expect(best.getByText('9:00 AM – 11:00 AM')).toBeOnTheScreen();

  // Back to Home: still 3 Oct. Then into Hour Details for the best hour.
  await act(async () => router.back());
  expect(selectorLabel()).toHaveTextContent('Sat, 3 Oct');
  await fireEvent.press(screen.getByTestId('home-run-score'));
  expect(screen.getByText('Saturday, 3 October')).toBeOnTheScreen();
  expect(screen.getByText('9 AM')).toBeOnTheScreen();
  expect(screen.getByText('Why this score?')).toBeOnTheScreen();

  await act(async () => router.back());
  expect(selectorLabel()).toHaveTextContent('Sat, 3 Oct');
});

test('changing the date on Plan Your Run updates Home too', async () => {
  await openApp();
  await fireEvent.press(screen.getByTestId('find-best-time'));
  await pickDate('2026-10-05');
  expect(within(screen.getByTestId('best-window')).getByText('11:00 AM – 1:00 PM')).toBeOnTheScreen();

  await act(async () => router.back());
  expect(selectorLabel()).toHaveTextContent('Mon, 5 Oct');
  expect(within(screen.getByTestId('home-run-score')).getByText('Best hour · 11 AM')).toBeOnTheScreen();
});

test('picking Today again returns to current conditions', async () => {
  await openApp();
  await pickDate('2026-10-03');
  await pickDate('2026-09-30', { nextMonth: false, previousMonth: true }); // picker opens on October
  expect(selectorLabel()).toHaveTextContent('Today');
  expect(screen.getByText('Now')).toBeOnTheScreen();
});

test('a date the forecast does not cover is explained, with Refresh', async () => {
  await openApp(multiDayForecast({ days: 2 })); // e.g. an older cached forecast
  await pickDate('2026-10-05');
  expect(screen.getByText('No forecast is available for Mon, 5 Oct yet. Try refreshing, or pick another date.')).toBeOnTheScreen();

  await fireEvent.press(screen.getByTestId('date-refresh'));
  expect(screen.getByTestId('weather-loading')).toBeOnTheScreen();
  await act(async () => mockRepo.calls[1].resolve(multiDayForecast()));
  expect(selectorLabel()).toHaveTextContent('Mon, 5 Oct'); // date kept
  expect(screen.getByTestId('day-overview')).toBeOnTheScreen();
});

test('offline: cached data is shown for the selected date with its "Last updated" notice', async () => {
  await openApp(multiDayForecast({ cachedAt: new Date('2026-09-29T23:00:00Z') }));
  await pickDate('2026-10-03');
  expect(within(screen.getByTestId('cached-notice')).getByText('Last updated 30 Sep, 4:30 AM')).toBeOnTheScreen();
  expect(screen.getByTestId('day-overview')).toBeOnTheScreen();
});

test('a failed load shows the error and Retry, then the selected day', async () => {
  await renderRouter(routes, { initialUrl: '/' });
  await act(async () => mockRepo.calls[0].reject(networkError()));
  expect(screen.getByText("You're offline. Check your connection and try again.")).toBeOnTheScreen();

  await pickDate('2026-10-03'); // the picker works without data
  await fireEvent.press(screen.getByTestId('weather-retry'));
  await act(async () => mockRepo.calls[1].resolve(multiDayForecast()));
  expect(selectorLabel()).toHaveTextContent('Sat, 3 Oct');
  expect(screen.getByTestId('day-overview')).toBeOnTheScreen();
});

test('Plan Your Run shows loading, then the selected date’s plan', async () => {
  await renderRouter(routes, { initialUrl: '/' });
  await fireEvent.press(screen.getByTestId('find-best-time'));
  expect(screen.getByText('Finding the best time…')).toBeOnTheScreen();
  await pickDate('2026-10-02');
  await act(async () => mockRepo.calls[0].resolve(multiDayForecast()));
  expect(within(screen.getByTestId('best-window')).getByText('8:00 AM – 10:00 AM')).toBeOnTheScreen();
});

test('switching city keeps the selected date and loads the new forecast', async () => {
  mockLocationRepo = {
    search: jest.fn(async () => [
      { id: 1275339, name: 'Mumbai', latitude: 19.07, longitude: 72.88, region: 'Maharashtra', country: 'India', countryCode: 'IN', timezone: 'Asia/Kolkata' },
    ]),
  };
  await openApp();
  await pickDate('2026-10-03');
  await fireEvent.press(screen.getByTestId('location-header'));
  await fireEvent.changeText(screen.getByTestId('search-input'), 'Mumbai');
  await act(async () => jest.advanceTimersByTime(400));
  await fireEvent.press(screen.getByTestId('result-1275339'));

  expect(screen.getByText('Mumbai, Maharashtra')).toBeOnTheScreen();
  expect(selectorLabel()).toHaveTextContent('Sat, 3 Oct');
  await act(async () => mockRepo.calls.at(-1).resolve(multiDayForecast()));
  expect(screen.getByTestId('day-overview')).toBeOnTheScreen();
});
