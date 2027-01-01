import { validateAttachment } from './messageRules';

/**
 * Reads a File as a data: URL so the attachment can be kept in localStorage
 * and still work after a page reload. Object URLs (blob:) are tied to the
 * document that created them and become invalid on reload.
 */
export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('attachment-read-failed'));
    reader.onabort = () => reject(new Error('attachment-read-failed'));
    reader.readAsDataURL(file);
  });
}

/**
 * Resolves to { ok: true, file: dataUrl, fileName } or
 * { ok: false, error: 'attachment-read-failed' }.
 */
export async function prepareAttachment(file) {
  if (!file) return { ok: false, error: 'attachment-read-failed' };
  const sizeCheck = validateAttachment(file);
  if (!sizeCheck.valid) return { ok: false, error: sizeCheck.error };

  try {
    const dataUrl = await readFileAsDataUrl(file);
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
      return { ok: false, error: 'attachment-read-failed' };
    }
    const rawName = typeof file.name === 'string' ? file.name.trim() : '';
    return {
      ok: true,
      error: null,
      file: dataUrl,
      fileName: rawName || 'attachment',
    };
  } catch {
    return { ok: false, error: 'attachment-read-failed' };
  }
}
