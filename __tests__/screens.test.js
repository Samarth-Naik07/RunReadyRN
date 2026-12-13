/**
 * Screen tests: the real screens, layout, navigation and state, with only
 * the network replaced by a controllable fake repository.
 */
import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';

import RootLayout from '../src/app/_layout';
import HomeScreen from '../src/app/index';
import SearchScreen from '../src/app/search';
import PlanScreen from '../src/app/plan';
import HourScreen from '../src/app/hour/[time]';
import { networkError } from '../src/services/appError';
import { controllableRepository, panajiInstant, sampleForecast } from '../test-utils/fakeWeather';

// The app's layout builds the real repository; swap in the fake one.
let mockRepo;
jest.mock('../src/services/weatherRepository', () => ({
  createWeatherRepository: () => mockRepo,
}));

// Same for location search: keep the real parsing helpers, fake the API.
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
  jest.useFakeTimers({ now: panajiInstant(5, 10) }); // 05:10 in Panaji
});
afterEach(() => jest.useRealTimers());

async function openApp(forecast = sampleForecast()) {
  await renderRouter(routes, { initialUrl: '/' });
  await act(async () => mockRepo.calls[0].resolve(forecast));
}

describe('Home', () => {
  test('shows the location, current weather and Run Score', async () => {
    await openApp();

    expect(screen.getByText('Panaji, Goa')).toBeOnTheScreen();
    expect(screen.getByText('30 September, Wednesday')).toBeOnTheScreen();
    expect(screen.getByText('05:10 am')).toBeOnTheScreen();
    expect(screen.getByTestId('current-temperature')).toHaveTextContent('27°C');
    expect(screen.getByText('Feels like 15°C', { exact: false })).toBeOnTheScreen();

    // 05:00 has 40 % rain → 88/100 "Great", explained by the rain chance.
    const score = within(screen.getByTestId('home-run-score'));
    expect(score.getByText('88', { exact: false })).toBeOnTheScreen();
    expect(score.getByText('Great')).toBeOnTheScreen();
    expect(score.getByText('Lowered mostly by the rain chance (40%).')).toBeOnTheScreen();

    expect(screen.getByText('Now')).toBeOnTheScreen();
    expect(screen.queryByTestId('cached-notice')).toBeNull();
  });

  test('shows a friendly error with Retry', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await act(async () => mockRepo.calls[0].reject(networkError()));

    expect(screen.getByText("You're offline. Check your connection and try again.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('weather-retry'));
    expect(screen.getByTestId('weather-loading')).toBeOnTheScreen();

    await act(async () => mockRepo.calls[1].resolve(sampleForecast()));
    expect(screen.getByTestId('current-temperature')).toHaveTextContent('27°C');
  });

  test('marks cached data with its "Last updated" time on the location clock', async () => {
    // Fetched at 03:30 UTC = 09:00 in Panaji.
    await openApp(sampleForecast({ cachedAt: new Date('2026-09-30T03:30:00Z') }));
    const notice = within(screen.getByTestId('cached-notice'));
    expect(notice.getByText('Last updated 30 Sep, 9:00 AM')).toBeOnTheScreen();
  });
});

describe('Plan Your Run', () => {
  test('recommends the best window with a reason and ranked alternatives', async () => {
    await openApp();
    await fireEvent.press(screen.getByTestId('find-best-time'));

    const best = within(screen.getByTestId('best-window'));
    expect(best.getByText('Today')).toBeOnTheScreen();
    expect(best.getByText('6:00 AM – 8:00 AM')).toBeOnTheScreen();
    expect(best.getByText('100', { exact: false })).toBeOnTheScreen();
    expect(screen.getByTestId('best-window-reason')).toHaveTextContent(
      'Low rain chance and comfortable temperature.',
    );

    // #2 is 6–8 PM (97); later windows score 88.
    expect(within(screen.getByTestId('window-2')).getByText('6:00 PM – 8:00 PM')).toBeOnTheScreen();
  });

  test('sorting by earliest time keeps each window’s rank', async () => {
    await openApp();
    await fireEvent.press(screen.getByTestId('find-best-time'));

    const ranks = () => screen.getAllByTestId(/^window-/).map((el) => el.props.testID);
    expect(ranks()[0]).toBe('window-2');

    await fireEvent.press(screen.getByText('Earliest Time'));
    const earliest = ranks();
    expect(earliest[0]).not.toBe('window-2'); // 6–8 PM is no longer first
    expect(earliest).toContain('window-2');

    await fireEvent.press(screen.getByText('Highest Run Score'));
    expect(ranks()[0]).toBe('window-2');
  });

  test('a window that starts while the screen is open is no longer recommended', async () => {
    await openApp();
    await fireEvent.press(screen.getByTestId('find-best-time'));
    expect(within(screen.getByTestId('best-window')).getByText('6:00 AM – 8:00 AM')).toBeOnTheScreen();

    // Leave the screen open until 06:00:30.
    await act(async () => jest.advanceTimersByTime(51 * 60 * 1000));
    expect(within(screen.getByTestId('best-window')).queryByText('6:00 AM – 8:00 AM')).toBeNull();
    expect(within(screen.getByTestId('best-window')).getByText('6:00 PM – 8:00 PM')).toBeOnTheScreen();
  });
});

describe('Hour Details', () => {
  test('opens from the Run Score card with the full breakdown', async () => {
    await openApp();
    await fireEvent.press(screen.getByTestId('home-run-score'));

    expect(screen.getByText('Wednesday, 30 September')).toBeOnTheScreen();
    expect(screen.getByText('5 AM')).toBeOnTheScreen();
    expect(screen.getByText('Local time · Asia/Kolkata')).toBeOnTheScreen();
    expect(screen.getByText('Why this score?')).toBeOnTheScreen();
    expect(screen.getByText('18 / 30 pts')).toBeOnTheScreen(); // rain 40 %
    expect(screen.getByText('35 / 35 pts')).toBeOnTheScreen(); // feels-like 15 °C
  });
});

describe('Location Search', () => {
  const MUMBAI = {
    id: 1275339,
    name: 'Mumbai',
    latitude: 19.07283,
    longitude: 72.88261,
    region: 'Maharashtra',
    country: 'India',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
  };

  test('typing searches after a pause; picking a place loads its weather', async () => {
    mockLocationRepo = { search: jest.fn(async () => [MUMBAI]) };
    await openApp();
    await fireEvent.press(screen.getByTestId('location-header'));
    expect(screen.getByText('Type at least 2 letters to search.')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByTestId('search-input'), 'Mumbai');
    expect(screen.getByTestId('search-loading')).toBeOnTheScreen();
    await act(async () => jest.advanceTimersByTime(400));
    expect(mockLocationRepo.search).toHaveBeenCalledWith('Mumbai', expect.anything());
    expect(screen.getByText('Maharashtra, India')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('result-1275339'));
    expect(screen.getByText('Mumbai, Maharashtra')).toBeOnTheScreen(); // back on Home
    expect(screen.getByTestId('weather-loading')).toBeOnTheScreen();
    expect(mockRepo.calls[mockRepo.calls.length - 1]).toMatchObject({ latitude: 19.07283, longitude: 72.88261 });
  });

  test('shows a message when nothing matches', async () => {
    mockLocationRepo = { search: jest.fn(async () => []) };
    await openApp();
    await fireEvent.press(screen.getByTestId('location-header'));
    await fireEvent.changeText(screen.getByTestId('search-input'), 'Qwxyz ');
    await act(async () => jest.advanceTimersByTime(400));
    expect(screen.getByText('No places found for "Qwxyz".')).toBeOnTheScreen();
  });

  test('a failed search offers Retry', async () => {
    mockLocationRepo = { search: jest.fn().mockRejectedValueOnce(networkError()).mockResolvedValueOnce([MUMBAI]) };
    await openApp();
    await fireEvent.press(screen.getByTestId('location-header'));
    await fireEvent.changeText(screen.getByTestId('search-input'), 'Mumbai');
    await act(async () => jest.advanceTimersByTime(400));
    expect(screen.getByText("Couldn't search right now.")).toBeOnTheScreen();

    await act(async () => await fireEvent.press(screen.getByTestId('search-retry')));
    expect(screen.getByText('Maharashtra, India')).toBeOnTheScreen();
  });
});
