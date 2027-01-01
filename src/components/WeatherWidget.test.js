import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import WeatherWidget from './WeatherWidget';

const weather = {
  city: 'New York',
  temperature: 15.4,
  humidity: 70,
  pressure: 1008,
  windSpeed: 3,
  description: 'clear sky',
  icon: '01d',
};

function renderWidget(props = {}) {
  const onChooseCity = jest.fn();
  const result = render(
    <WeatherWidget weather={null} loading={false} onChooseCity={onChooseCity} {...props} />,
  );
  return { ...result, onChooseCity };
}

test('shows a status message while loading', () => {
  renderWidget({ loading: true });
  expect(screen.getByRole('status')).toHaveTextContent('Загрузка данных о погоде...');
  expect(screen.queryByRole('heading')).not.toBeInTheDocument();
});

test('shows an unavailable message when there is no weather data', () => {
  renderWidget({ loading: false, weather: null });
  expect(screen.getByRole('status')).toHaveTextContent('Не удалось загрузить данные о погоде.');
});

test('renders a complete forecast', () => {
  renderWidget({ weather });

  expect(screen.getByRole('heading', { name: 'Погода в New York' })).toBeInTheDocument();
  expect(screen.getByText('🌡 15°C')).toBeInTheDocument();
  expect(screen.getByText('Влажность: 70%')).toBeInTheDocument();
  expect(screen.getByText('Ветер: 3 м/с')).toBeInTheDocument();
  expect(screen.getByText('Давление: 1008 гПа')).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'clear sky' })).toHaveAttribute(
    'src', 'https://openweathermap.org/img/wn/01d.png',
  );
});

test('hides measurements and the icon that are not available', () => {
  renderWidget({
    weather: { ...weather, humidity: null, pressure: null, icon: null },
  });

  expect(screen.getByRole('heading', { name: 'Погода в New York' })).toBeInTheDocument();
  expect(screen.getByText('Ветер: 3 м/с')).toBeInTheDocument();
  expect(screen.queryByText(/Влажность/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Давление/)).not.toBeInTheDocument();
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});

test('announces cold and hot temperatures as labelled images', () => {
  const { unmount: unmountCold } = renderWidget({ weather: { ...weather, temperature: 0 } });
  expect(screen.getByRole('img', { name: 'Морозно' })).toHaveTextContent('❄️');
  expect(screen.queryByRole('img', { name: 'Жарко' })).not.toBeInTheDocument();
  unmountCold();

  const { unmount: unmountHot } = renderWidget({ weather: { ...weather, temperature: 30 } });
  expect(screen.getByRole('img', { name: 'Жарко' })).toHaveTextContent('🔥');
  expect(screen.queryByRole('img', { name: 'Морозно' })).not.toBeInTheDocument();
  unmountHot();

  renderWidget({ weather });
  expect(screen.queryByRole('img', { name: 'Жарко' })).not.toBeInTheDocument();
  expect(screen.queryByRole('img', { name: 'Морозно' })).not.toBeInTheDocument();
});

test('never renders an icon image when the icon was rejected', () => {
  renderWidget({ weather: { ...weather, icon: null, description: '<img onerror=alert(1)>' } });
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});

test('asks the parent to choose another city', () => {
  const { onChooseCity } = renderWidget({ weather });
  fireEvent.click(screen.getByRole('button', { name: 'Выбрать город' }));
  expect(onChooseCity).toHaveBeenCalledTimes(1);
});
