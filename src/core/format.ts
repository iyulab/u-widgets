type FormatType = 'number' | 'compact' | 'currency' | 'percent' | 'date' | 'datetime' | 'time' | 'bytes';

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];

/**
 * Reads a spreadsheet number-format code (`#,##0.00`, `0.0%`, `#,##0;[Red](#,##0)`). Answers `null` when the code uses
 * syntax it does not support. A code's section color (`[Red]`) may come back as a `tone`; `formatValue` writes the text
 * and leaves the tone to the host.
 */
export type NumberCodeReader = (value: unknown, code: string, locale?: string) => { text: string; tone?: string } | null;

let codeReader: NumberCodeReader | undefined;

/**
 * Turn on reading of every spreadsheet format code — what `@iyulab/u-widgets/components` does by importing it, with the
 * engine `@iyulab/components` shares with its table and sheet. Without a reader the plain codes (digits, thousands,
 * `%` — `PLAIN_CODE`) are still read here; any other code is written as the plain value, with a console warning.
 */
export function setNumberCodeReader(reader: NumberCodeReader | undefined): void {
  codeReader = reader;
}

/** The words a format string begins with — `formatValue`'s own list. */
export const FORMAT_WORDS: readonly string[] = ['number', 'compact', 'currency', 'percent', 'date', 'datetime', 'time', 'bytes'] satisfies FormatType[];

/** Those of them that write a number. */
const NUMBER_WORDS: readonly string[] = ['number', 'compact', 'currency', 'percent', 'bytes'] satisfies FormatType[];

/** Whether `format` is written in the grammar `formatValue` reads: one of its words (with its `:` parameter) or a spreadsheet number-format code. */
export function isKnownFormat(format: string): boolean {
  return FORMAT_WORDS.includes(format.split(':')[0]!) || isNumberCode(format);
}

/** A `format` that is none of u-widgets' words but carries a digit placeholder (`0` `#` `?`) is a spreadsheet code. */
function isNumberCode(format: string | undefined): format is string {
  return format !== undefined && /[0#?]/.test(format);
}

const warned = new Set<string>();

function warnOnce(message: string): void {
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(`[@iyulab/u-widgets] ${message}`);
}

/** The codes read without a reader: digit placeholders, thousands grouping, a fraction, a `%` — `0` · `#,##0` · `#,##0.00` · `0.0%`. */
const PLAIN_CODE = /^([0#]+(?:,[0#]+)*)(?:\.([0#]*))?(%?)$/;

/**
 * The fraction digits a plain code keeps of the value itself — `#,##0.0` keeps one, `0%` two (a percent code multiplies
 * by 100). `undefined` for any other format.
 */
export function plainCodeDigits(format: string): number | undefined {
  const match = PLAIN_CODE.exec(format);
  return match ? (match[2]?.length ?? 0) + (match[3] ? 2 : 0) : undefined;
}

/** A plain code's text, the same the shared engine writes; `null` when the code is not plain (or asks for more digits than `Intl` writes). */
function formatByPlainCode(value: unknown, code: string, locale?: string): string | null {
  const match = PLAIN_CODE.exec(code);
  if (!match) return null;
  const [, whole, fraction = '', percent] = match;
  const wholeDigits = whole!.replace(/[^0]/g, '').length;
  if (wholeDigits > 21 || fraction.length > 100) return null;
  const num = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (isNaN(num)) return String(value);

  const options: Intl.NumberFormatOptions = {
    minimumIntegerDigits: Math.max(1, wholeDigits),
    minimumFractionDigits: fraction.replace(/#/g, '').length,
    maximumFractionDigits: fraction.length,
    useGrouping: whole!.includes(','),
  };
  let nf: Intl.NumberFormat;
  try {
    nf = new Intl.NumberFormat(locale, options);
  } catch {
    nf = new Intl.NumberFormat(undefined, options);
  }
  const abs = Math.abs(num);
  let text = nf.format(percent ? abs * 100 : abs);
  const sign = num < 0 && text !== nf.format(0) ? '-' : '';
  // `#` alone writes no zero before the point (`#.##` → `.5`), and nothing at all for zero.
  if (wholeDigits === 0) {
    const zero = new Intl.NumberFormat(nf.resolvedOptions().locale, { maximumFractionDigits: 0 }).format(0);
    if (text.startsWith(zero)) text = text.slice(zero.length);
  }
  return sign + text + percent;
}

function formatByCode(value: unknown, code: string, locale?: string): string {
  if (!codeReader) {
    const plain = formatByPlainCode(value, code, locale);
    if (plain !== null) return plain;
    warnOnce(`format "${code}" is a spreadsheet number-format code beyond digits, thousands and % — import '@iyulab/u-widgets/components' to read it; the value is shown as is.`);
    return String(value);
  }
  const read = codeReader(value, code, locale);
  if (read) return read.text;
  warnOnce(`format "${code}" uses syntax the number-format engine does not support — the value is shown as is.`);
  return String(value);
}

// ISO 4217 zero-decimal currencies — no fractional digits by standard
const ZERO_DECIMAL_CURRENCIES = new Set([
  'KRW', 'JPY', 'VND', 'IDR', 'BIF', 'CLP', 'GNF', 'ISK',
  'KMF', 'MGA', 'PYG', 'RWF', 'UGX', 'UYI', 'VUV', 'XAF', 'XOF', 'XPF',
]);

/**
 * A value's text with its unit after it. A text that already carries a percent sign (a `percent` format, a `0.0%` code)
 * is not given a second one by the unit `%`: a field may name its unit and its format both. Between the two is a no-break space, and
 * nothing before a unit written in Hangul, kana or Chinese characters, which stands on the figure («4,493만», «12명»).
 */
export function withUnit(text: string, unit: unknown, gap?: string): string {
  if (unit == null || unit === '' || (unit === '%' && /[%٪]/.test(text))) return text;
  return `${text}${gap ?? (/^[\p{Script=Hangul}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(String(unit)) ? '' : '\u00a0')}${String(unit)}`;
}

/**
 * Format a value according to a format hint string.
 *
 * Supported formats: `"number"` (a value too small for three fraction digits keeps four significant digits, in
 * scientific notation — `7.729E-8`), `"number:2"` (fixed fraction digits), `"compact"`, `"compact:2"` (`1.2K`, `3.4M` — up to
 * that many fraction digits, one by default), `"compact:KRW"` (a currency, compact — `₩1.2억`), `"currency"`,
 * `"currency:EUR"`, `"percent"`, `"percent:1"`, `"date"`, `"datetime"`, `"time"` (`"date:ms"` · `"datetime:s"` — the value is an epoch
 * timestamp in milliseconds / seconds, written as local wall-clock time; without `:ms` / `:s` a number is not read as a date, since digits
 * such as `20250115` are as likely a compact date), `"date:short"` (month and day, in the locale's order — `12. 28.`, `12/28`) and
 * `"date:weekday"` (the same with the day of the week — `12. 28. (월)`, `Mon, 12/28`), both also on `datetime` and with a unit
 * (`"date:ms:short"`), `"bytes"`. Returns `String(value)` for
 * unknown formats, except a spreadsheet number-format code: digits, thousands and `%` (`"#,##0.00"`, `"0.0%"` — a ratio,
 * 0.256 is `25.6%`) are read as they are, and the rest of the code language (`"#,##0;[Red](#,##0)"`, `"#,##0원"`) once
 * `@iyulab/u-widgets/components` is imported, with the engine `@iyulab/components` shares with its table and sheet. It is the one grammar a format is written in — a value's `format`, a column's, a chart axis's.
 *
 * @param value - The value to format (coerced to number where needed).
 * @param format - Format hint, optionally with a parameter after `:` (e.g., `"currency:USD"`).
 * @param locale - BCP 47 locale tag for number/currency formatting. Falls back to browser default.
 * @returns Formatted string. Null/undefined values, and blank text under a number format, render as `—` (em-dash) so
 * empty cells in tables/metrics are visually distinct from "0".
 *
 * @example
 * ```ts
 * formatValue(1234.5, 'number')       // "1,234.5"
 * formatValue(0.97444, 'number:4')    // "0.9744"
 * formatValue(7.7291e-8, 'number')    // "7.729E-8"
 * formatValue(-0.00001, 'number:2')   // "0.00" — never "-0.00"
 * formatValue(1234567, 'compact')     // "1.2M"
 * formatValue(1234.5, 'currency:EUR') // "€1,234.50"
 * formatValue(73, 'percent')          // "73%"
 * formatValue(1536000, 'bytes')       // "1.5 MB"
 * formatValue(new Date(2025, 0, 15, 14, 30).getTime(), 'datetime:ms') // "2025-01-15 14:30" — the local wall clock
 * formatValue('2026-12-28', 'date:weekday', 'ko') // "12. 28. (월)"
 * formatValue(null, 'currency:KRW')   // "—"
 * ```
 */
export function formatValue(value: unknown, format?: string, locale?: string): string {
  if (value == null) return '—';

  // Parse format string: 'currency:USD' → type='currency', param='USD'
  const [type, ...params] = format?.split(':') ?? [];
  const param = params[0];

  // Blank text under a number format is a value that is not there — `Number('')` would make it a zero nobody measured.
  if (typeof value === 'string' && value.trim() === '' && (NUMBER_WORDS.includes(type!) || isNumberCode(format))) return '—';

  switch (type as FormatType) {
    case 'number':
      return formatNumber(value, locale, digits(param));
    case 'compact':
      return formatCompact(value, param, locale);
    case 'currency':
      return formatCurrency(value, param, locale);
    case 'percent':
      return formatPercent(value, locale, digits(param));
    case 'date':
      return formatDate(epochText(value, params), locale, dateLength(params));
    case 'datetime':
      return formatDatetime(epochText(value, params), locale, dateLength(params));
    case 'time':
      return formatTime(epochText(value, params), locale);
    case 'bytes':
      return formatBytes(value);
    default:
      return isNumberCode(format) ? formatByCode(value, format, locale) : String(value);
  }
}

/** `number:2` · `percent:1` — the fraction digits after the colon (0–20), or `undefined` when absent or not a count. */
function digits(param: string | undefined): number | undefined {
  if (param === undefined || !/^\d{1,2}$/.test(param)) return undefined;
  const n = Number(param);
  return n <= 20 ? n : undefined;
}

/**
 * Format with `nf`, never as a signed zero: a negative value that rounds to zero is written as zero — the sign of
 * something too small to show is not information, and «-0» / «-0.00» reads as a defect.
 */
function fmt(nf: Intl.NumberFormat, num: number): string {
  const text = nf.format(num);
  return (num < 0 || Object.is(num, -0)) && text === nf.format(-0) ? nf.format(0) : text;
}

/**
 * Below this, the default of `number` (at most three fraction digits) would write a nonzero value as `0`.
 * Such a value is written in scientific notation with four significant digits instead (`7.729E-8`).
 */
const SMALLEST_FIXED = 0.0005;

function formatNumber(value: unknown, locale?: string, fractionDigits?: number): string {
  const num = Number(value);
  if (isNaN(num)) return String(value);
  // `number` without digits names no scale — a value it would erase keeps its significant digits.
  // `number:N` names the scale: fixed-point, as asked.
  const fixed: Intl.NumberFormatOptions =
    fractionDigits !== undefined
      ? { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits }
      : num !== 0 && Math.abs(num) < SMALLEST_FIXED
        ? { notation: 'scientific', maximumSignificantDigits: 4 }
        : {};
  try {
    return fmt(new Intl.NumberFormat(locale, fixed), num);
  } catch {
    return fmt(new Intl.NumberFormat(undefined, fixed), num);
  }
}

/** `compact` · `compact:2` (fraction digits, one by default) · `compact:KRW` (a currency, compact). */
function formatCompact(value: unknown, param: string | undefined, locale?: string): string {
  const num = Number(value);
  if (isNaN(num)) return String(value);
  const currency = param !== undefined && /^[A-Za-z]{3}$/.test(param) ? param.toUpperCase() : undefined;
  const options: Intl.NumberFormatOptions = {
    notation: 'compact',
    compactDisplay: 'short',
    // Compact notation groups only from five digits by default: a Korean «5000만» beside a «5,000».
    useGrouping: 'always',
    maximumFractionDigits: currency ? 1 : (digits(param) ?? 1),
    ...(currency && { style: 'currency', currency }),
  };
  try {
    return fmt(new Intl.NumberFormat(locale ?? (currency ? 'en-US' : undefined), options), num);
  } catch {
    return fmt(new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }), num);
  }
}

function formatCurrency(value: unknown, currencyCode?: string, locale?: string): string {
  const num = Number(value);
  if (isNaN(num)) return String(value);
  const currency = currencyCode || 'USD';
  // Default to en-US so symbol rendering (e.g. "$" not "US$") stays consistent
  // regardless of the host OS locale when the caller doesn't specify one.
  const resolvedLocale = locale ?? 'en-US';
  try {
    const isZeroDecimal = ZERO_DECIMAL_CURRENCIES.has(currency.toUpperCase());
    return fmt(new Intl.NumberFormat(resolvedLocale, {
      style: 'currency',
      currency,
      ...(isZeroDecimal && {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }),
    }), num);
  } catch {
    return fmt(new Intl.NumberFormat(resolvedLocale, {
      style: 'currency',
      currency: 'USD',
    }), num);
  }
}

function formatPercent(value: unknown, locale?: string, fractionDigits?: number): string {
  const num = Number(value);
  if (isNaN(num)) return String(value);
  if (locale) {
    try {
      return fmt(new Intl.NumberFormat(locale, {
        style: 'percent',
        ...(fractionDigits === undefined
          ? { maximumFractionDigits: 2 }
          : { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits }),
      }), num / 100);
    } catch {
      // Invalid locale fallback
    }
  }
  const text = fractionDigits === undefined ? String(num) : num.toFixed(fractionDigits);
  return (Number(text) === 0 ? text.replace(/^-/, '') : text) + '%';
}

/** A timestamp as a local wall-clock ISO string (`YYYY-MM-DDTHH:mm:ss.sss`) — no UTC shift. */
export function localIsoString(ms: number): string {
  const offset = new Date(ms).getTimezoneOffset() * 60_000;
  return new Date(ms - offset).toISOString().slice(0, 23);
}

/**
 * `date:ms` · `date:s` (and `datetime` · `time`) — a finite number is an epoch timestamp in milliseconds or seconds and becomes the local
 * wall-clock text the date formats read. Any other parameter, no parameter, or a value that is not a finite number is returned as it
 * came: a number is not a date by itself (`12345` stays `12345`; `20250115` could be a compact date), only the host that says
 * the unit makes it one. A timestamp beyond the years 0000–9999 is left as it is too.
 */
function epochText(value: unknown, params: readonly string[]): unknown {
  const unit = params.find((p) => p === 'ms' || p === 's');
  if (!unit || typeof value !== 'number' || !Number.isFinite(value)) return value;
  const ms = unit === 's' ? value * 1000 : value;
  const date = new Date(ms);
  const year = date.getFullYear();
  if (Number.isNaN(date.getTime()) || year < 0 || year > 9999) return value;
  return localIsoString(ms);
}

/** A date (and time) as a string writes it: ISO 8601 (`2025-01-15T14:30:00Z`) and the variations APIs use —
 *  a space or dots between the parts (`2025-01-15 14:30`, `2025.01.15`) — or compact digits (`20250115`,
 *  `202501151430`, `20250115 1430`). `offset` is the string's own (`Z`, `+09:00`, `+0900`, `+09`), when it gives one. */
interface DateParts {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  second?: number;
  rest: string;
  offset?: string;
}

const DELIMITED_DATE = /^(\d{4})[-./](\d{2})[-./](\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(\.\d+)?)?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/i;
const COMPACT_DATE = /^(\d{4})(\d{2})(\d{2})(?:[T ]?(\d{2})(\d{2})(\d{2})?)?$/;

function dateParts(value: string): DateParts | null {
  const text = value.trim();
  const match = DELIMITED_DATE.exec(text) ?? COMPACT_DATE.exec(text);
  if (!match) return null;
  const [, y, mo, d, h, mi, s, fraction, offset] = match;
  const parts: DateParts = {
    year: Number(y),
    month: Number(mo),
    day: Number(d),
    ...(h !== undefined && { hour: Number(h), minute: Number(mi), second: Number(s ?? 0) }),
    rest: fraction ?? '',
    ...(offset !== undefined && { offset }),
  };
  // A month 13 or the 31st of a 30-day month is not a date — digits like that are an id or a code.
  const check = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour ?? 0, parts.minute ?? 0, parts.second ?? 0));
  if (
    check.getUTCMonth() !== parts.month - 1 ||
    check.getUTCDate() !== parts.day ||
    check.getUTCHours() !== (parts.hour ?? 0) ||
    check.getUTCMinutes() !== (parts.minute ?? 0)
  ) {
    return null;
  }
  return parts;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** The instant the parts name: with the string's own offset, the moment it gives; without one, the wall-clock
 *  time it writes, read in the local time zone — a date alone is its local midnight, not UTC's, so it stays
 *  on its own day west of UTC. */
function instantOf(p: DateParts): Date {
  if (p.offset) {
    // `+09`, `+0900` and `+09:00` are one offset; the Date parser takes only the last.
    const offset = /^z$/i.test(p.offset) ? 'Z' : p.offset.replace(/^([+-]\d{2}):?(\d{2})?$/, (_, hours: string, minutes?: string) => `${hours}:${minutes ?? '00'}`);
    return new Date(`${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour ?? 0)}:${pad(p.minute ?? 0)}:${pad(p.second ?? 0)}${p.rest}${offset}`);
  }
  return new Date(p.year, p.month - 1, p.day, p.hour ?? 0, p.minute ?? 0, p.second ?? 0);
}

/**
 * Reads date text by the same rule the date formats use — `null` when it is not a real date in one of their
 * shapes. A date alone is local midnight (`Date.parse('2026-01-01')` is UTC midnight: the previous evening west
 * of UTC, nine hours into the day in Seoul); a date-time without an offset is local wall clock; one with an offset
 * is that moment.
 */
export function parseDateText(value: string): Date | null {
  const parts = dateParts(value);
  return parts ? instantOf(parts) : null;
}

/** How much of a date is written: all of it, the month and day (`short`), or those with the day of the week (`weekday`). */
type DateLength = 'full' | 'short' | 'weekday';

function dateLength(params: readonly string[]): DateLength {
  return params.includes('weekday') ? 'weekday' : params.includes('short') ? 'short' : 'full';
}

const DATE_FIELDS: Record<DateLength, Intl.DateTimeFormatOptions> = {
  full: { year: 'numeric', month: '2-digit', day: '2-digit' },
  short: { month: 'numeric', day: 'numeric' },
  weekday: { month: 'numeric', day: 'numeric', weekday: 'short' },
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** The date without a locale — `2025-01-15`, `01-15`, `01-15 (Wed)`. */
function plainDate(parts: DateParts, length: DateLength): string {
  const day = `${pad(parts.month)}-${pad(parts.day)}`;
  if (length === 'full') return `${parts.year}-${day}`;
  return length === 'short' ? day : `${day} (${WEEKDAYS[new Date(parts.year, parts.month - 1, parts.day).getDay()]})`;
}

function formatDate(value: unknown, locale?: string, length: DateLength = 'full'): string {
  const parts = typeof value === 'string' ? dateParts(value) : null;
  if (!parts) return String(value);
  if (locale) {
    try {
      return new Intl.DateTimeFormat(locale, DATE_FIELDS[length]).format(instantOf(parts));
    } catch {
      // Invalid locale fallback
    }
  }
  return plainDate(parts, length);
}

function formatDatetime(value: unknown, locale?: string, length: DateLength = 'full'): string {
  const parts = typeof value === 'string' ? dateParts(value) : null;
  if (!parts) return String(value);
  if (locale) {
    try {
      return new Intl.DateTimeFormat(locale, {
        ...DATE_FIELDS[length],
        hour: '2-digit',
        minute: '2-digit',
      }).format(instantOf(parts));
    } catch {
      // Invalid locale fallback
    }
  }
  const date = plainDate(parts, length);
  return parts.hour === undefined ? date : `${date} ${pad(parts.hour)}:${pad(parts.minute ?? 0)}`;
}

/** The time of day alone — what an axis of hours or a "last updated" cell needs. A date without a time of day
 *  has none to show, and is shown as written. */
function formatTime(value: unknown, locale?: string): string {
  const parts = typeof value === 'string' ? dateParts(value) : null;
  if (!parts || parts.hour === undefined) return String(value);
  if (locale) {
    try {
      return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(instantOf(parts));
    } catch {
      // Invalid locale fallback
    }
  }
  return `${pad(parts.hour)}:${pad(parts.minute ?? 0)}`;
}

function formatBytes(value: unknown): string {
  const raw = Number(value);
  if (isNaN(raw)) return String(value);

  const sign = raw < 0 ? '-' : '';
  let num = Math.abs(raw);

  let i = 0;
  while (num >= 1024 && i < BYTE_UNITS.length - 1) {
    num /= 1024;
    i++;
  }
  return sign + (i === 0 ? num : num.toFixed(1)) + ' ' + BYTE_UNITS[i];
}
