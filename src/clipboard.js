function fallbackCopy(text) {
  if (typeof document === 'undefined' || typeof document.execCommand !== 'function') {
    return false;
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '-1000px';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  area.remove();
  return copied === true;
}

/**
 * Copies text to the clipboard. Uses the async Clipboard API when available
 * and falls back to a temporary textarea + execCommand for older browsers or
 * when the permission is denied. Resolves to true only when a copy succeeded.
 */
export function copyText(text) {
  if (typeof text !== 'string') return Promise.resolve(false);

  const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
  if (clipboard && typeof clipboard.writeText === 'function') {
    return Promise.resolve()
      .then(() => clipboard.writeText(text))
      .then(() => true)
      .catch(() => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}
