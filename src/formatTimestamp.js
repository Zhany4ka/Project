export const EMPTY_TIMESTAMP = '—';

/**
 * Converts a stored timestamp into a valid Date, or null when it is missing
 * or cannot be parsed.
 */
export function parseTimestamp(timestamp) {
  if (timestamp instanceof Date) {
    return Number.isNaN(timestamp.getTime()) ? null : timestamp;
  }
  if (typeof timestamp === 'string' && timestamp.trim() === '') return null;
  if (typeof timestamp !== 'string' && typeof timestamp !== 'number') return null;
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? null : date;
}

function pad(value) {
  return String(value).padStart(2, '0');
}

/**
 * Formats the time of day as HH:MM:SS in the viewer's local time zone.
 * Messages saved by versions that predate timestamps render as an em dash.
 */
export function formatTimestamp(timestamp) {
  const date = parseTimestamp(timestamp);
  if (!date) return EMPTY_TIMESTAMP;
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/**
 * Full local date and time, used as the tooltip of the message timestamp.
 */
export function formatFullTimestamp(timestamp) {
  const date = parseTimestamp(timestamp);
  if (!date) return '';
  return date.toLocaleString('ru-RU');
}
