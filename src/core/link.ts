/**
 * The one place that decides whether a URL from a spec may be followed or loaded — a citation, a link in markdown, a
 * `navigate` action, and the media widgets (`media.ts`) all ask here, so none reads a scheme differently from the browser.
 */

/**
 * What the URL parser drops before it reads the scheme — C0 controls and spaces at the ends, tabs and line breaks anywhere —
 * and, wider than it, every control, whitespace and invisible character: dropping more only refuses more.
 */
const HIDDEN = /[\u0000-\u001F\u007F-\u009F\s\u00AD\u200B-\u200F\u2060\uFEFF]/g;

/** `url` without the characters that can hide its scheme — for reading what it is, not for loading it. */
export function bareUrl(url: string): string {
  return url.replace(HIDDEN, '');
}

/** `true` for a URL that runs or carries content of its own instead of leading somewhere: `javascript:`, `data:`, `vbscript:`. */
export function isScriptUrl(url: string): boolean {
  return /^(javascript|data|vbscript):/i.test(bareUrl(url));
}

/** The address to link to, as the browser reads it (without what the URL parser drops), or `''` when it must not be a link. */
export function safeLink(url: unknown): string {
  if (typeof url !== 'string' || isScriptUrl(url)) return '';
  return url.replace(/[\t\n\r]/g, '').replace(/^[\u0000-\u0020]+|[\u0000-\u0020]+$/g, '');
}
