export const AUTH_ERROR_MESSAGES = {
  'username-required': 'Введите имя пользователя.',
  'username-too-short': 'Имя пользователя должно содержать минимум 2 символа.',
  'username-too-long': 'Имя пользователя не должно превышать 32 символа.',
  'username-invalid':
    'Имя пользователя может содержать только буквы, цифры, точку, дефис и подчёркивание.',
  'password-required': 'Введите пароль.',
  'password-too-short': 'Пароль должен содержать минимум 8 символов.',
  'password-too-long': 'Пароль не должен превышать 128 символов.',
  'password-same-as-username': 'Пароль не должен совпадать с именем пользователя.',
  'password-mismatch': 'Пароли не совпадают.',
  'username-taken': 'Это имя пользователя уже занято.',
  'invalid-credentials': 'Неправильный логин или пароль.',
  'crypto-unavailable':
    'Не удалось безопасно обработать пароль: браузер не поддерживает Web Crypto. Откройте приложение по HTTPS или через localhost.',
  'storage-unavailable':
    'Не удалось получить доступ к локальному хранилищу браузера. Проверьте настройки конфиденциальности и свободное место.',
};

export const AUTH_FALLBACK_MESSAGE = 'Не удалось выполнить действие. Попробуйте ещё раз.';

/**
 * Maps a stable auth error code to a message that is safe to show to a user.
 * Unknown codes never leak to the interface verbatim.
 */
export function authErrorMessage(code) {
  return AUTH_ERROR_MESSAGES[code] || AUTH_FALLBACK_MESSAGE;
}
