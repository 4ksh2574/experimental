/**
 * Validates URLs to allow only safe web protocols or root-relative local asset paths.
 * Blocks javascript:, data:, vbscript:, and protocol-relative URLs.
 */
export function isSafeHref(raw: string): boolean {
  const value = raw.trim();
  if (!value) return false;
  if (value.startsWith('/')) {
    return !value.startsWith('//');
  }
  try {
    const parsed = new URL(value);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

export function sanitizeHref(raw: string | undefined | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  return isSafeHref(trimmed) ? trimmed : '';
}

export function isSafeImageUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value) return true; // empty triggers tasteful fallback surface
  if (value.startsWith('/src/assets/images/')) {
    return !value.includes('..');
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
