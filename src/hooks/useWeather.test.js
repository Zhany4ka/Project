import { act, renderHook, waitFor } from '@testing-library/react';
import { useWeather } from './useWeather';

const initialKey = process.env.REACT_APP_OPENWEATHER_API_KEY;
const initialFetch = global.fetch;
const initialGeolocation = Object.getOwnPropertyDescriptor(navigator, 'geolocation');

const payload = {
  name: 'New York',
  main: { temp: 15, humidity: 70, pressure: 1008 },
  wind: { speed: 3 },
  weather: [{ icon: '01d', description: 'clear sky' }],
};

function weatherResponse(data = payload) {
  return { ok: true, json: async () => data };
}

function setGeolocation(value) {
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value });
}

function denyLocation() {
  setGeolocation({ getCurrentPosition: (_success, denied) => denied() });
}

beforeEach(() => {
  process.env.REACT_APP_OPENWEATHER_API_KEY = 'weather-test-key';
  global.fetch = jest.fn().mockResolvedValue(weatherResponse());
  denyLocation();
});

afterEach(() => {
  if (initialKey === undefined) delete process.env.REACT_APP_OPENWEATHER_API_KEY;
  else process.env.REACT_APP_OPENWEATHER_API_KEY = initialKey;
  global.fetch = initialFetch;
  if (initialGeolocation) Object.defineProperty(navigator, 'geolocation', initialGeolocation);
  else delete navigator.geolocation;
});

test('is disabled without an API key and does not ask for geolocation', async () => {
  delete process.env.REACT_APP_OPENWEATHER_API_KEY;
  const getCurrentPosition = jest.fn();
  setGeolocation({ getCurrentPosition });

  const { result } = renderHook(() => useWeather());

  expect(result.current.enabled).toBe(false);
  expect(result.current.loading).toBe(false);
  expect(result.current.weather).toBeNull();
  expect(getCurrentPosition).not.toHaveBeenCalled();
  expect(global.fetch).not.toHaveBeenCalled();
});

test('finishes loading without data when geolocation is denied', async () => {
  const { result } = renderHook(() => useWeather());

  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.enabled).toBe(true);
  expect(result.current.weather).toBeNull();
  expect(global.fetch).not.toHaveBeenCalled();
});

test('finishes loading when the browser has no geolocation API', async () => {
  delete navigator.geolocation;
  const { result } = renderHook(() => useWeather());

  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.weather).toBeNull();
});

test('loads weather for the device coordinates', async () => {
  setGeolocation({
    getCurrentPosition: success => success({ coords: { latitude: 40.7, longitude: -74 } }),
  });

  const { result } = renderHook(() => useWeather());

  await waitFor(() => expect(result.current.weather).not.toBeNull());
  const url = new URL(global.fetch.mock.calls[0][0]);
  expect(url.searchParams.get('lat')).toBe('40.7');
  expect(url.searchParams.get('lon')).toBe('-74');
  expect(result.current.loading).toBe(false);
  expect(result.current.weather.city).toBe('New York');
});

test('allows choosing a city after geolocation was denied', async () => {
  const { result } = renderHook(() => useWeather());
  await waitFor(() => expect(result.current.loading).toBe(false));

  await act(async () => {
    await result.current.requestWeather({ q: 'New York' });
  });

  expect(result.current.weather.city).toBe('New York');
  expect(result.current.loading).toBe(false);
  expect(new URL(global.fetch.mock.calls[0][0]).searchParams.get('q')).toBe('New York');
});

test('keeps the unavailable state when the request fails', async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: false, json: async () => ({}) });
  const { result } = renderHook(() => useWeather());
  await waitFor(() => expect(result.current.loading).toBe(false));

  await act(async () => {
    await result.current.requestWeather({ q: 'Atlantis' });
  });

  expect(result.current.weather).toBeNull();
  expect(result.current.loading).toBe(false);
});

test('aborts a pending request and ignores its late result when a new city is chosen', async () => {
  let firstSignal;
  let resolveFirst;
  let resolveSecond;
  global.fetch = jest.fn()
    .mockImplementationOnce((_url, options) => {
      firstSignal = options.signal;
      return new Promise(resolve => { resolveFirst = resolve; });
    })
    .mockImplementationOnce(() => new Promise(resolve => { resolveSecond = resolve; }));

  const { result } = renderHook(() => useWeather());
  await waitFor(() => expect(result.current.loading).toBe(false));

  let firstCall;
  act(() => {
    firstCall = result.current.requestWeather({ q: 'First' });
  });
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));

  let secondCall;
  act(() => {
    secondCall = result.current.requestWeather({ q: 'Second' });
  });
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(2));
  expect(firstSignal.aborted).toBe(true);

  await act(async () => {
    resolveFirst(weatherResponse({ ...payload, name: 'First' }));
    await firstCall;
  });
  expect(result.current.weather).toBeNull();

  await act(async () => {
    resolveSecond(weatherResponse({ ...payload, name: 'Second' }));
    await secondCall;
  });
  expect(result.current.weather.city).toBe('Second');
  expect(result.current.loading).toBe(false);
});

test('aborts the pending request on unmount', async () => {
  let signal;
  global.fetch = jest.fn().mockImplementation((_url, options) => {
    signal = options.signal;
    return new Promise(() => {});
  });
  const { result, unmount } = renderHook(() => useWeather());
  await waitFor(() => expect(result.current.loading).toBe(false));

  act(() => {
    result.current.requestWeather({ q: 'Slow city' });
  });
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));

  unmount();
  expect(signal.aborted).toBe(true);
});

test('requestWeather without an API key does nothing', async () => {
  delete process.env.REACT_APP_OPENWEATHER_API_KEY;
  const { result } = renderHook(() => useWeather());

  await act(async () => {
    await result.current.requestWeather({ q: 'Paris' });
  });

  expect(global.fetch).not.toHaveBeenCalled();
  expect(result.current.weather).toBeNull();
  expect(result.current.loading).toBe(false);
});
