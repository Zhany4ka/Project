import { fireEvent, render, screen } from '@testing-library/react';
import ChatComponent from './ChatComponent';

const initialKey = process.env.REACT_APP_OPENWEATHER_API_KEY;
const initialFetch = global.fetch;
const initialGeolocation = Object.getOwnPropertyDescriptor(navigator, 'geolocation');

afterEach(() => {
  if (initialKey === undefined) delete process.env.REACT_APP_OPENWEATHER_API_KEY;
  else process.env.REACT_APP_OPENWEATHER_API_KEY = initialKey;
  global.fetch = initialFetch;
  if (initialGeolocation) Object.defineProperty(navigator, 'geolocation', initialGeolocation);
  else delete navigator.geolocation;
});

test('allows selecting a city after geolocation is denied', async () => {
  process.env.REACT_APP_OPENWEATHER_API_KEY = 'weather-test-key';
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: (_success, denied) => denied() },
  });
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      name: 'New York',
      main: { temp: 15, humidity: 70, pressure: 1008 },
      wind: { speed: 3 },
      weather: [{ icon: '01d', description: 'clear sky' }],
    }),
  });

  render(<ChatComponent currentUser="Example" />);
  expect(screen.getByText('Не удалось загрузить данные о погоде.')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Выбрать город' }));
  fireEvent.change(document.querySelector('.modal-input'), { target: { value: ' New York ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ок' }));

  expect(await screen.findByRole('heading', { name: 'Погода в New York' })).toBeInTheDocument();
  const requestUrl = new URL(global.fetch.mock.calls[0][0]);
  expect(requestUrl.searchParams.get('q')).toBe('New York');
  expect(requestUrl.searchParams.get('appid')).toBe('weather-test-key');
  expect(screen.getByRole('img', { name: 'clear sky' })).toHaveAttribute(
    'src', 'https://openweathermap.org/img/wn/01d.png',
  );
});
