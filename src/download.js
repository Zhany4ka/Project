/**
 * Triggers a browser download of a text file. Returns false when the browser
 * lacks the Blob/object-URL APIs or the click fails; the temporary anchor and
 * object URL are always cleaned up.
 */
export function downloadTextFile(fileName, content, mimeType = 'application/json') {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return false;
  }
  if (typeof URL.createObjectURL !== 'function' || typeof URL.revokeObjectURL !== 'function') {
    return false;
  }

  let url;
  try {
    const blob = new Blob([content], { type: mimeType });
    url = URL.createObjectURL(blob);
  } catch {
    return false;
  }

  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);

  try {
    link.click();
  } catch {
    link.remove();
    URL.revokeObjectURL(url);
    return false;
  }

  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return true;
}
