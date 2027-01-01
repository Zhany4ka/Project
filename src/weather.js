export const WEATHER_API_URL = 'https://api.openweathermap.org/data/2.5/weather';
export const WEATHER_ICON_BASE_URL = 'https://openweathermap.org/img/wn/';
export const WEATHER_UNAVAILABLE_MESSAGE = 'Не удалось загрузить данные о погоде.';

/**
 * Builds the OpenWeatherMap request URL. The application's units, language
 * and API key always win over anything present in the query object.
 */
export function buildWeatherUrl(query, apiKey) {
  const params = new URLSearchParams({
    ...query,
    units: 'metric',
    lang: 'ru',
    appid: apiKey,
  });
  return `${WEATHER_API_URL}?${params.toString()}`;
}

export function weatherIconUrl(icon) {
  return icon ? `${WEATHER_ICON_BASE_URL}${icon}.png` : null;
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

// OpenWeatherMap icon codes are two digits followed by d (day) or n (night).
// The code is interpolated into an image URL, so anything else is dropped.
const WEATHER_ICON_PATTERN = /^\d{2}[dn]$/;

/**
 * Converts an OpenWeatherMap payload into the flat shape the widget renders.
 * Returns null when a required field is missing or has an unexpected type;
 * optional measurements become null so the widget can hide them.
 */
export function normalizeWeather(data) {
  if (!data || typeof data !== 'object') return null;

  const condition = Array.isArray(data.weather) ? data.weather[0] : null;
  if (!condition || typeof condition !== 'object') return null;
  if (!data.main || typeof data.main !== 'object') return null;
  if (!data.wind || typeof data.wind !== 'object') return null;

  const city = typeof data.name === 'string' ? data.name.trim() : '';
  if (!city) return null;
  if (!isFiniteNumber(data.main.temp)) return null;
  if (!isFiniteNumber(data.wind.speed)) return null;
  if (typeof condition.description !== 'string' || !condition.description.trim()) return null;

  return {
    city,
    temperature: data.main.temp,
    humidity: isFiniteNumber(data.main.humidity) ? data.main.humidity : null,
    pressure: isFiniteNumber(data.main.pressure) ? data.main.pressure : null,
    windSpeed: data.wind.speed,
    description: condition.description,
    icon: typeof condition.icon === 'string' && WEATHER_ICON_PATTERN.test(condition.icon)
      ? condition.icon
      : null,
  };
}

/**
 * Requests the current weather and resolves to the normalised object.
 * Rejects for network errors, non-2xx responses, invalid JSON and payloads
 * that fail validation. The optional AbortSignal is passed to fetch.
 */
export async function loadWeather(query, apiKey, signal) {
  const response = await fetch(buildWeatherUrl(query, apiKey), { signal });
  if (!response.ok) {
    throw new Error('weather-request-failed');
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('weather-invalid-response');
  }

  const weather = normalizeWeather(data);
  if (!weather) {
    throw new Error('weather-incomplete');
  }
  return weather;
}
