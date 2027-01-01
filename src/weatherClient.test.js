import {
  WEATHER_API_URL,
  buildWeatherUrl,
  loadWeather,
  normalizeWeather,
  weatherIconUrl,
} from './weather';

const payload = {
  name: 'New York',
  main: { temp: 15.4, humidity: 70, pressure: 1008 },
  wind: { speed: 3 },
  weather: [{ icon: '01d', description: 'clear sky' }],
};

describe('buildWeatherUrl', () => {
  it('encodes the city query and applies the fixed parameters', () => {
    const url = new URL(buildWeatherUrl({ q: 'New York' }, 'weather-test-key'));
    expect(url.origin + url.pathname).toBe(WEATHER_API_URL);
    expect(url.searchParams.get('q')).toBe('New York');
    expect(url.searchParams.get('units')).toBe('metric');
    expect(url.searchParams.get('lang')).toBe('ru');
    expect(url.searchParams.get('appid')).toBe('weather-test-key');
  });

  it('supports coordinates', () => {
    const url = new URL(buildWeatherUrl({ lat: 51.5, lon: -0.12 }, 'key'));
    expect(url.searchParams.get('lat')).toBe('51.5');
    expect(url.searchParams.get('lon')).toBe('-0.12');
    expect(url.searchParams.has('q')).toBe(false);
  });

  it('does not let the query override units, language or the API key', () => {
    const url = new URL(buildWeatherUrl({
      q: 'Paris', units: 'imperial', lang: 'en', appid: 'attacker-key',
    }, 'real-key'));
    expect(url.searchParams.get('units')).toBe('metric');
    expect(url.searchParams.get('lang')).toBe('ru');
    expect(url.searchParams.get('appid')).toBe('real-key');
  });

  it('encodes non-Latin city names', () => {
    const url = new URL(buildWeatherUrl({ q: 'Москва' }, 'key'));
    expect(url.searchParams.get('q')).toBe('Москва');
  });
});

describe('weatherIconUrl', () => {
  it('builds an OpenWeatherMap icon URL', () => {
    expect(weatherIconUrl('01d')).toBe('https://openweathermap.org/img/wn/01d.png');
  });

  it('returns null without an icon', () => {
    expect(weatherIconUrl(null)).toBeNull();
    expect(weatherIconUrl('')).toBeNull();
  });
});

describe('normalizeWeather', () => {
  it('flattens a complete payload', () => {
    expect(normalizeWeather(payload)).toEqual({
      city: 'New York',
      temperature: 15.4,
      humidity: 70,
      pressure: 1008,
      windSpeed: 3,
      description: 'clear sky',
      icon: '01d',
    });
  });

  it('trims the city name and ignores unknown fields', () => {
    const result = normalizeWeather({ ...payload, name: '  New York  ', extra: 'ignored' });
    expect(result.city).toBe('New York');
    expect(result).not.toHaveProperty('extra');
  });

  it('turns missing optional measurements into null', () => {
    const result = normalizeWeather({
      ...payload,
      main: { temp: 15 },
      weather: [{ description: 'clear sky' }],
    });
    expect(result.humidity).toBeNull();
    expect(result.pressure).toBeNull();
    expect(result.icon).toBeNull();
  });

  it.each(['01d', '04n', '50d'])('keeps a valid OpenWeatherMap icon code: %s', icon => {
    const result = normalizeWeather({ ...payload, weather: [{ icon, description: 'sky' }] });
    expect(result.icon).toBe(icon);
  });

  it.each([
    '', '1d', '001d', '01x', '01D', '01d.png', '../01d', '01d/../../evil',
    'https://evil.example/icon.png', 42, null,
  ])('drops an icon code that is not a real OpenWeatherMap code: %p', icon => {
    const result = normalizeWeather({ ...payload, weather: [{ icon, description: 'sky' }] });
    expect(result.icon).toBeNull();
  });

  it('rejects non-finite optional measurements', () => {
    const result = normalizeWeather({
      ...payload,
      main: { temp: 15, humidity: NaN, pressure: '1008' },
    });
    expect(result.humidity).toBeNull();
    expect(result.pressure).toBeNull();
  });

  it.each([
    ['null', null],
    ['a string', 'weather'],
    ['an array', []],
    ['missing main', { ...payload, main: undefined }],
    ['missing wind', { ...payload, wind: undefined }],
    ['missing weather', { ...payload, weather: undefined }],
    ['empty weather', { ...payload, weather: [] }],
    ['missing condition', { ...payload, weather: [{}] }],
    ['missing description', { ...payload, weather: [{ icon: '01d' }] }],
    ['empty description', { ...payload, weather: [{ icon: '01d', description: '  ' }] }],
    ['missing city', { ...payload, name: '' }],
    ['non-string city', { ...payload, name: 42 }],
    ['string temperature', { ...payload, main: { temp: '15' } }],
    ['infinite temperature', { ...payload, main: { temp: Infinity } }],
    ['missing wind speed', { ...payload, wind: {} }],
    ['string wind speed', { ...payload, wind: { speed: '3' } }],
  ])('rejects an invalid payload: %s', (_label, data) => {
    expect(normalizeWeather(data)).toBeNull();
  });
});

describe('loadWeather', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('requests the built URL with the abort signal and resolves normalised data', async () => {
    const signal = new AbortController().signal;
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => payload });

    const result = await loadWeather({ q: 'New York' }, 'weather-test-key', signal);

    expect(result.city).toBe('New York');
    const [url, options] = global.fetch.mock.calls[0];
    expect(new URL(url).searchParams.get('q')).toBe('New York');
    expect(options).toEqual({ signal });
  });

  it('rejects a non-2xx response', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, json: async () => payload });
    await expect(loadWeather({ q: 'New York' }, 'key')).rejects.toThrow('weather-request-failed');
  });

  it('rejects invalid JSON', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => { throw new SyntaxError('Unexpected token'); },
    });
    await expect(loadWeather({ q: 'New York' }, 'key')).rejects.toThrow('weather-invalid-response');
  });

  it('rejects an incomplete payload', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ name: 'New York' }) });
    await expect(loadWeather({ q: 'New York' }, 'key')).rejects.toThrow('weather-incomplete');
  });

  it('propagates an aborted request', async () => {
    const abortError = new Error('The operation was aborted');
    abortError.name = 'AbortError';
    global.fetch = jest.fn().mockRejectedValue(abortError);
    await expect(loadWeather({ q: 'New York' }, 'key')).rejects.toThrow('aborted');
  });
});
