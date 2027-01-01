import { useCallback, useEffect, useRef, useState } from 'react';
import { loadWeather } from '../weather';

/**
 * Optional weather feature.
 *
 * `enabled` is false when REACT_APP_OPENWEATHER_API_KEY is not configured.
 * When it is configured the hook asks for the device location once, loads the
 * weather for those coordinates and exposes requestWeather(query) so the user
 * can pick a city instead. Every new request aborts the previous one and the
 * pending request is aborted on unmount.
 */
export function useWeather() {
  const weatherKey = process.env.REACT_APP_OPENWEATHER_API_KEY;
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(Boolean(weatherKey));
  const requestRef = useRef(null);

  const requestWeather = useCallback(async (query) => {
    if (!weatherKey) {
      setLoading(false);
      setWeather(null);
      return;
    }

    if (requestRef.current) requestRef.current.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setWeather(null);

    try {
      const data = await loadWeather(query, weatherKey, controller.signal);
      if (!controller.signal.aborted) setWeather(data);
    } catch {
      // Keep the city selector available after a failed request.
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [weatherKey]);

  useEffect(() => {
    let mounted = true;
    if (!weatherKey) {
      setLoading(false);
      return undefined;
    }

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        if (mounted && !requestRef.current) {
          requestWeather({ lat: coords.latitude, lon: coords.longitude });
        }
      }, () => {
        if (mounted && !requestRef.current) setLoading(false);
      }, { timeout: 10000 });
    } else {
      setLoading(false);
    }

    return () => {
      mounted = false;
      if (requestRef.current) requestRef.current.abort();
      requestRef.current = null;
    };
  }, [requestWeather, weatherKey]);

  return {
    enabled: Boolean(weatherKey),
    weather,
    loading,
    requestWeather,
  };
}
