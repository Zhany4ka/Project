import { fireEvent, render, screen, within } from '@testing-library/react';
import ChatComponent from './ChatComponent';

const initialKey = process.env.REACT_APP_OPENWEATHER_API_KEY;
const initialFetch = global.fetch;
const initialGeolocation = Object.getOwnPropertyDescriptor(navigator, 'geolocation');

const payload = {
  name: 'Paris',
  main: { temp: 20, humidity: 50, pressure: 1000 },
  wind: { speed: 2 },
  weather: [{ icon: '01d', description: 'clear sky' }],
};

beforeEach(() => {
  process.env.REACT_APP_OPENWEATHER_API_KEY = 'weather-test-key';
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: (_success, denied) => denied() },
  });
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => payload });
});

afterEach(() => {
  if (initialKey === undefined) delete process.env.REACT_APP_OPENWEATHER_API_KEY;
  else process.env.REACT_APP_OPENWEATHER_API_KEY = initialKey;
  global.fetch = initialFetch;
  if (initialGeolocation) Object.defineProperty(navigator, 'geolocation', initialGeolocation);
  else delete navigator.geolocation;
});

function openCityDialog() {
  render(<ChatComponent currentUser="Alice" />);
  fireEvent.click(screen.getByRole('button', { name: 'Выбрать город' }));
  return screen.getByRole('dialog', { name: 'Введите город' });
}

test('rejects an empty city inline and requests weather only for a real name', async () => {
  const dialog = openCityDialog();
  const field = within(dialog).getByLabelText('Название города');

  fireEvent.click(within(dialog).getByRole('button', { name: 'Ок' }));
  expect(within(dialog).getByRole('alert')).toHaveTextContent('Введите название города.');
  expect(global.fetch).not.toHaveBeenCalled();

  fireEvent.change(field, { target: { value: '   ' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Ок' }));
  expect(within(dialog).getByRole('alert')).toHaveTextContent('Введите название города.');
  expect(global.fetch).not.toHaveBeenCalled();

  fireEvent.change(field, { target: { value: '  Paris  ' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Ок' }));

  expect(await screen.findByRole('heading', { name: 'Погода в Paris' })).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  const url = new URL(global.fetch.mock.calls[0][0]);
  expect(url.searchParams.get('q')).toBe('Paris');
  expect(url.searchParams.get('appid')).toBe('weather-test-key');
});

test('closes the city dialog with Escape without requesting weather', () => {
  const dialog = openCityDialog();
  fireEvent.change(within(dialog).getByLabelText('Название города'), { target: { value: 'Paris' } });

  fireEvent.keyDown(document, { key: 'Escape' });

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalled();
});

test('closes the city dialog with the Cancel button without requesting weather', () => {
  const dialog = openCityDialog();
  fireEvent.change(within(dialog).getByLabelText('Название города'), { target: { value: 'Paris' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Отмена' }));

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalled();
});
