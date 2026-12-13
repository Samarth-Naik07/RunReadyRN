import { act, renderHook } from '@testing-library/react-native';

import { networkError } from '../src/services/appError';
import { useLocationSearch } from '../src/state/useLocationSearch';
import { deferred } from '../test-utils/fakeWeather';

const place = (id, name) => ({ id, name, latitude: 1, longitude: 2, region: null, country: 'India' });

/** A repository whose search calls the test resolves by hand. */
function fakeRepository() {
  const calls = [];
  return {
    calls,
    search: jest.fn((query, { signal }) => {
      const call = { query, signal, ...deferred() };
      calls.push(call);
      return call.promise;
    }),
  };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

async function setup() {
  const repository = fakeRepository();
  const hook = await renderHook(() => useLocationSearch({ repository }));
  return { repository, hook, results: () => hook.result.current.results };
}

test('stays idle for queries under 2 letters, without a request', async () => {
  const { repository, hook, results } = await setup();
  await act(() => hook.result.current.onQueryChanged(' m '));
  await act(() => jest.advanceTimersByTime(1000));
  expect(results()).toBeNull();
  expect(repository.search).not.toHaveBeenCalled();
});

test('waits 400 ms after typing stops, then searches once', async () => {
  const { repository, hook, results } = await setup();
  await act(() => hook.result.current.onQueryChanged('Mu'));
  await act(() => jest.advanceTimersByTime(200));
  await act(() => hook.result.current.onQueryChanged('Mum'));
  await act(() => jest.advanceTimersByTime(200));
  await act(() => hook.result.current.onQueryChanged('Mumbai '));
  expect(results()).toEqual({ status: 'loading' });

  await act(() => jest.advanceTimersByTime(399));
  expect(repository.search).not.toHaveBeenCalled();
  await act(() => jest.advanceTimersByTime(1));
  expect(repository.search).toHaveBeenCalledTimes(1);
  expect(repository.calls[0].query).toBe('Mumbai');

  await act(async () => repository.calls[0].resolve([place(1, 'Mumbai')]));
  expect(results()).toEqual({ status: 'data', locations: [place(1, 'Mumbai')] });
});

test('an outdated response is ignored and its request cancelled', async () => {
  const { repository, hook, results } = await setup();
  await act(() => hook.result.current.onQueryChanged('Paris'));
  await act(() => jest.advanceTimersByTime(400));
  await act(() => hook.result.current.onQueryChanged('Pune'));
  await act(() => jest.advanceTimersByTime(400));

  expect(repository.calls[0].signal.aborted).toBe(true);
  await act(async () => repository.calls[1].resolve([place(2, 'Pune')]));
  await act(async () => repository.calls[0].resolve([place(3, 'Paris')])); // too late
  expect(results().locations.map((l) => l.name)).toEqual(['Pune']);
});

test('empty results are data, not an error', async () => {
  const { repository, hook, results } = await setup();
  await act(() => hook.result.current.onQueryChanged('zzzz'));
  await act(() => jest.advanceTimersByTime(400));
  await act(async () => repository.calls[0].resolve([]));
  expect(results()).toEqual({ status: 'data', locations: [] });
});

test('a failure shows an error, and Retry searches again straight away', async () => {
  const { repository, hook, results } = await setup();
  await act(() => hook.result.current.onQueryChanged('Goa'));
  await act(() => jest.advanceTimersByTime(400));
  await act(async () => repository.calls[0].reject(networkError()));
  expect(results().status).toBe('error');

  await act(() => hook.result.current.retry());
  expect(results()).toEqual({ status: 'loading' });
  expect(repository.calls[1].query).toBe('Goa'); // no debounce wait
  await act(async () => repository.calls[1].resolve([place(4, 'Goa')]));
  expect(results().status).toBe('data');
});

test('clearing the box goes back to idle and cancels the search', async () => {
  const { repository, hook, results } = await setup();
  await act(() => hook.result.current.onQueryChanged('Delhi'));
  await act(() => jest.advanceTimersByTime(400));
  await act(() => hook.result.current.onQueryChanged(''));
  expect(results()).toBeNull();
  expect(repository.calls[0].signal.aborted).toBe(true);
});
