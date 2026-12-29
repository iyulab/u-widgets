/**
 * Where a widget may link to.
 *
 * `citation`, a `markdown` link and a `navigate` action take a URL from the spec, and a spec can come from somewhere the
 * host does not trust (a model's output, a retrieved document). This is the one place that decides, for each of them,
 * whether a URL becomes a link.
 *
 * It names what is allowed, not what is refused, and reads the scheme as a browser does: the URL standard drops control
 * characters and spaces around a URL, and tabs and line breaks anywhere in it, before it looks for one. A check that reads
 * the text differently passes a URL the browser then takes for a script.
 */

const LINK_SCHEMES: ReadonlySet<string> = new Set(['http', 'https', 'mailto', 'tel', 'sms']);

/** Invisible characters, which no browser drops and no writer means. */
const INVISIBLE = '\\u200B-\\u200F\\u2060\\uFEFF\\u00AD';
const AROUND = new RegExp(`^[\\u0000-\\u0020${INVISIBLE}]+|[\\u0000-\\u0020${INVISIBLE}]+$`, 'g');
const ANYWHERE = new RegExp(`[\\u0000-\\u0020\\u007F-\\u00A0${INVISIBLE}]`, 'g');

/** The scheme written at the start of `url`, in lower case, or `undefined` for a relative URL. */
const schemeOf = (url: string): string | undefined => /^([a-z][a-z0-9+.-]*):/i.exec(url)?.[1]?.toLowerCase();

/**
 * `raw` as a URL a widget may link to, without what a browser would drop from it, or `undefined` when it may not be
 * linked to: only `http:`, `https:`, `mailto:`, `tel:`, `sms:` and relative URLs are. One whose scheme is broken up by
 * characters that do not show (`java&#8203;script:`) is refused with the scheme it reads as.
 */
export function safeLinkUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const url = raw.replace(AROUND, '').replace(/[\t\n\r]/g, '');
  if (!url) return undefined;
  for (const scheme of [schemeOf(url), schemeOf(url.replace(ANYWHERE, ''))]) {
    if (scheme !== undefined && !LINK_SCHEMES.has(scheme)) return undefined;
  }
  return url;
}
