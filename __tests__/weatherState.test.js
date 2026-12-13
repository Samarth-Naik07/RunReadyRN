import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { networkError } from '../src/services/appError';
import { PANAJI } from '../src/services/locationService';
import { useWeather, WeatherProvider } from '../src/state/WeatherContext';
import { controllableRepository, sampleForecast } from '../test-utils/fakeWeather';

const MUMBAI = { ...PANAJI, id: 1275339, name: 'Mumbai', region: 'Maharashtra', latitude: 19.07, longitude: 72.88 };
const PUNE = { ...PANAJI, id: 1259229, name: 'Pune', region: 'Maharashtra', latitude: 18.52, longitude: 73.86 };

/** Renders the weather state as text, and exposes the actions. */
let actions;
function Probe() {
  const weather = useWeather();
  actions = weather;
  const temperature = weather.forecast?.hours[0].temperature ?? '-';
  const cached = weather.forecast?.cachedAt ? 'cached' : 'fresh';
  return <Text testID="probe">{`${weather.location.name}|${weather.status}|${temperature}|${cached}`}</Text>;
}

async function setup() {
  const repo = controllableRepository();
  await render(
    <WeatherProvider repository={repo}>
      <Probe />
    </WeatherProvider>,
  );
  return repo;
}

const probe = () => screen.getByTestId('probe').props.children;

test('starts by loading the forecast for Panaji', async () => {
  const repo = await setup();
  expect(probe()).toBe('Panaji|loading|-|fresh');
  expect(repo.calls[0]).toMatchObject({ latitude: 15.4909, longitude: 73.8278 });

  await act(async () => repo.calls[0].resolve(sampleForecast({ temperature: 27 })));
  expect(probe()).toBe('Panaji|success|27|fresh');
});

test('an outdated response never replaces a newer location', async () => {
  const repo = await setup();
  await act(() => actions.selectLocation(MUMBAI));
  await act(() => actions.selectLocation(PUNE));

  // Pune answers first, then the slow Mumbai response arrives.
  const pune = repo.calls.find((c) => c.latitude === PUNE.latitude);
  const mumbai = repo.calls.find((c) => c.latitude === MUMBAI.latitude);
  await act(async () => pune.resolve(sampleForecast({ temperature: 31 })));
  await act(async () => mumbai.resolve(sampleForecast({ temperature: 99 })));

  expect(probe()).toBe('Pune|success|31|fresh');
});

test('changing location cancels the previous request', async () => {
  const repo = await setup();
  await act(() => actions.selectLocation(MUMBAI));
  expect(repo.calls[0].signal.aborted).toBe(true);
  expect(repo.calls[repo.calls.length - 1].signal.aborted).toBe(false);
});

test('a failed location change does not keep the old "Last updated" data', async () => {
  // Fix for the Flutter app, which kept showing the previous location's
  // cached forecast time after a failed switch.
  const repo = await setup();
  await act(async () => repo.calls[0].resolve(sampleForecast({ cachedAt: new Date('2026-09-30T04:00:00Z') })));
  expect(probe()).toBe('Panaji|success|27|cached');

  await act(() => actions.selectLocation(MUMBAI));
  expect(probe()).toBe('Mumbai|loading|-|fresh'); // nothing stale while loading

  const last = repo.calls[repo.calls.length - 1];
  await act(async () => last.reject(networkError()));
  expect(probe()).toBe('Mumbai|error|-|fresh');
  expect(actions.forecast).toBeNull();
  expect(actions.error.userMessage).toBe("You're offline. Check your connection and try again.");
});

test('Retry requests the same location again and shows the new result', async () => {
  const repo = await setup();
  await act(async () => repo.calls[0].reject(networkError()));
  expect(probe()).toBe('Panaji|error|-|fresh');

  await act(() => actions.retry());
  expect(probe()).toBe('Panaji|loading|-|fresh');
  const retried = repo.calls[repo.calls.length - 1];
  expect(retried.latitude).toBe(PANAJI.latitude);

  await act(async () => retried.resolve(sampleForecast({ temperature: 25 })));
  expect(probe()).toBe('Panaji|success|25|fresh');
});
