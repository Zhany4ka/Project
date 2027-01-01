import React from 'react';
import { WEATHER_UNAVAILABLE_MESSAGE, weatherIconUrl } from '../weather';

/**
 * Presentational weather panel. `weather` is the normalised object returned
 * by normalizeWeather/loadWeather, or null when no data is available.
 */
function WeatherWidget({ weather, loading, onChooseCity }) {
  return (
    <div className="weather-widget">
      <button type="button" className="weather-change-btn" onClick={onChooseCity}>
        Выбрать город
      </button>
      {loading ? (
        <div role="status">Загрузка данных о погоде...</div>
      ) : weather ? (
        <div>
          <div className="weather-header">
            <h3>Погода в {weather.city}</h3>
          </div>
          <div className="weather-info">
            {weather.icon && (
              <img
                src={weatherIconUrl(weather.icon)}
                alt={weather.description}
                className="weather-icon"
              />
            )}
            <span className="weather-temperature">🌡 {Math.round(weather.temperature)}°C</span>
            {weather.humidity !== null && (
              <span className="weather-humidity">Влажность: {weather.humidity}%</span>
            )}
            <span className="weather-wind">Ветер: {weather.windSpeed} м/с</span>
            {weather.pressure !== null && (
              <span className="weather-pressure">Давление: {weather.pressure} гПа</span>
            )}
            {weather.temperature <= 0 && (
              <span className="weather-warning cold" role="img" aria-label="Морозно">❄️</span>
            )}
            {weather.temperature >= 30 && (
              <span className="weather-warning hot" role="img" aria-label="Жарко">🔥</span>
            )}
          </div>
        </div>
      ) : (
        <div role="status">{WEATHER_UNAVAILABLE_MESSAGE}</div>
      )}
    </div>
  );
}

export default WeatherWidget;
