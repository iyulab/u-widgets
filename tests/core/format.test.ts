// @vitest-environment node
import { afterEach, describe, it, expect, vi } from 'vitest';
import { formatValue, plainCodeDigits, setNumberCodeReader, withUnit } from '../../src/core/format.js';

describe('formatValue', () => {
  it('blank text under a number format is no value, not a zero', () => {
    for (const format of ['number', 'number:1', 'compact', 'currency:KRW', 'percent', 'bytes', '#,##0', '0.0%']) {
      expect(formatValue('', format, 'en'), format).toBe('—');
      expect(formatValue('  ', format, 'en'), format).toBe('—');
      expect(formatValue(0, format, 'en'), format).toMatch(/0/);
    }
    // Text formats and no format at all write the text as it is.
    expect(formatValue('')).toBe('');
    expect(formatValue('', 'date')).toBe('');
  });

  it('returns em-dash for null/undefined', () => {
    // fc4e03e: null/undefined는 의도적으로 em-dash(—)로 렌더 (format.ts JSDoc 참조)
    expect(formatValue(null)).toBe('—');
    expect(formatValue(undefined)).toBe('—');
  });

  it('returns string as-is when no format', () => {
    expect(formatValue('hello')).toBe('hello');
    expect(formatValue(42)).toBe('42');
  });

  describe('number', () => {
    it('formats with thousand separator', () => {
      expect(formatValue(1234, 'number')).toBe('1,234');
      expect(formatValue(1234567, 'number')).toBe('1,234,567');
    });

    it('handles non-numeric', () => {
      expect(formatValue('abc', 'number')).toBe('abc');
    });

    it('keeps a value too small for three fraction digits — four significant digits, scientific', () => {
      expect(formatValue(7.7291e-8, 'number', 'en')).toBe('7.729E-8');
      expect(formatValue(-6.553e-8, 'number', 'en')).toBe('-6.553E-8');
      expect(formatValue(0.00012, 'number', 'en')).toBe('1.2E-4');
      expect(formatValue(7.7291e-8, 'number', 'de')).toBe('7,729E-8');
      // at and above the threshold, and zero, keep the plain default
      expect(formatValue(0.0005, 'number', 'en')).toBe('0.001');
      expect(formatValue(0.25, 'number', 'en')).toBe('0.25');
      expect(formatValue(0, 'number', 'en')).toBe('0');
    });

    it('number:N stays fixed-point — the author named the scale', () => {
      expect(formatValue(0.00012, 'number:4', 'en')).toBe('0.0001');
      expect(formatValue(7.7291e-8, 'number:4', 'en')).toBe('0.0000');
    });
  });

  describe('never a signed zero', () => {
    it('a negative value that rounds to zero is written as zero', () => {
      expect(formatValue(-6.553e-8, 'number:4', 'en')).toBe('0.0000');
      expect(formatValue(-0.0001, 'number:2', 'en')).toBe('0.00');
      expect(formatValue(-0, 'number', 'en')).toBe('0');
      expect(formatValue(-0.0004, 'percent', 'en')).toBe('0%');
      expect(formatValue(-0.001, 'percent:1')).toBe('0.0%');
      expect(formatValue(-0.001, 'currency:USD', 'en-US')).toBe('$0.00');
      expect(formatValue(-0.01, 'compact', 'en')).toBe('0');
    });

    it('a negative value that does not round to zero keeps its sign', () => {
      expect(formatValue(-0.006, 'number:2', 'en')).toBe('-0.01');
      expect(formatValue(-1234, 'number', 'en')).toBe('-1,234');
    });
  });

  describe('currency', () => {
    it('formats as USD by default', () => {
      expect(formatValue(1234, 'currency')).toBe('$1,234.00');
    });

    it('supports currency code via colon syntax', () => {
      expect(formatValue(1234, 'currency:EUR')).toBe('\u20AC1,234.00');
      expect(formatValue(1234, 'currency:KRW')).toBe('\u20A91,234');
      expect(formatValue(1234, 'currency:JPY')).toBe('\u00A51,234');
    });

    it('falls back to USD for invalid currency code', () => {
      expect(formatValue(1234, 'currency:INVALID')).toBe('$1,234.00');
    });

    it('KRW has no decimal places regardless of environment', () => {
      const result = formatValue(150000, 'currency:KRW');
      expect(result).not.toContain('.');
      expect(result).toBe('₩150,000');
    });

    it('JPY has no decimal places', () => {
      expect(formatValue(1234, 'currency:JPY')).not.toContain('.');
    });

    it('VND has no decimal places', () => {
      const result = formatValue(1234, 'currency:VND');
      expect(result).not.toContain('.');
    });
  });

  describe('percent', () => {
    it('adds percent sign', () => {
      expect(formatValue(73, 'percent')).toBe('73%');
    });
  });

  describe('date', () => {
    it('extracts date part from ISO string', () => {
      expect(formatValue('2025-01-15T14:30:00', 'date')).toBe('2025-01-15');
    });

    it('passes through non-date strings', () => {
      expect(formatValue('not-a-date', 'date')).toBe('not-a-date');
    });
  });

  describe('datetime', () => {
    it('extracts datetime part from ISO string', () => {
      expect(formatValue('2025-01-15T14:30:00', 'datetime')).toBe('2025-01-15 14:30');
    });
  });

  // Many public APIs write times as digits (`202501151430`) or with a space (`2025-01-15 14:30`).
  describe('short dates', () => {
    it('writes month and day in the order of the locale', () => {
      expect(formatValue('2026-12-28', 'date:short', 'ko')).toBe('12. 28.');
      expect(formatValue('2026-12-28', 'date:short', 'en-US')).toBe('12/28');
      expect(formatValue('2026-02-03', 'date:short')).toBe('02-03');
    });

    it('adds the day of the week', () => {
      expect(formatValue('2026-12-28', 'date:weekday', 'ko')).toBe('12. 28. (월)');
      expect(formatValue('2026-12-28', 'date:weekday', 'en-US')).toBe('Mon, 12/28');
      expect(formatValue('2026-12-28', 'date:weekday')).toBe('12-28 (Mon)');
    });

    it('works on a date with a time and on an epoch timestamp, in either order', () => {
      const at = new Date(2026, 11, 28, 14, 30).getTime();
      expect(formatValue('2026-12-28T14:30', 'datetime:short')).toBe('12-28 14:30');
      expect(formatValue(at, 'date:ms:short')).toBe('12-28');
      expect(formatValue(at, 'date:short:ms')).toBe('12-28');
      expect(formatValue(at / 1000, 'datetime:weekday:s')).toBe('12-28 (Mon) 14:30');
    });

    it('NEGATIVE: what is not a date is left as written', () => {
      expect(formatValue('next week', 'date:short', 'ko')).toBe('next week');
      expect(formatValue(20261228, 'date:short')).toBe('20261228');
    });
  });

  describe('dates as APIs write them', () => {
    it('reads compact digits as a date and time', () => {
      expect(formatValue('202501151430', 'datetime')).toBe('2025-01-15 14:30');
      expect(formatValue('20250115143005', 'datetime')).toBe('2025-01-15 14:30');
      expect(formatValue('20250115 1430', 'datetime')).toBe('2025-01-15 14:30');
      expect(formatValue('20250115', 'date')).toBe('2025-01-15');
      expect(formatValue('202501151430', 'date')).toBe('2025-01-15');
    });

    it('reads a space or dots between the parts', () => {
      expect(formatValue('2025-01-15 14:30', 'datetime')).toBe('2025-01-15 14:30');
      expect(formatValue('2025.01.15 14:30', 'datetime')).toBe('2025-01-15 14:30');
    });

    it('formats them in the locale, as the wall-clock time they write', () => {
      const result = formatValue('202501151430', 'datetime', 'de-DE');
      expect(result).toBe(new Intl.DateTimeFormat('de-DE', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(2025, 0, 15, 14, 30)));
    });

    it('keeps a date-only value on its own day in the locale, whatever the time zone', () => {
      expect(formatValue('2025-01-15', 'date', 'en-US')).toBe('01/15/2025');
    });

    it('shows the time alone with the time format — an axis of hours', () => {
      expect(formatValue('202501151430', 'time')).toBe('14:30');
      expect(formatValue('2025-01-15T09:05:00', 'time')).toBe('09:05');
      expect(formatValue('202501151430', 'time', 'en-US')).toBe(
        new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' }).format(new Date(2025, 0, 15, 14, 30))
      );
      // A date with no time of day has no time to show.
      expect(formatValue('2025-01-15', 'time')).toBe('2025-01-15');
    });

    it('leaves digits that are not a date as they are', () => {
      expect(formatValue('202513151430', 'datetime')).toBe('202513151430');
      expect(formatValue('12345678', 'date')).toBe('12345678');
    });
  });

  describe('bytes', () => {
    it('formats bytes', () => {
      expect(formatValue(500, 'bytes')).toBe('500 B');
    });

    it('formats kilobytes', () => {
      expect(formatValue(1536, 'bytes')).toBe('1.5 KB');
    });

    it('formats megabytes', () => {
      expect(formatValue(1048576, 'bytes')).toBe('1.0 MB');
    });

    it('formats gigabytes', () => {
      expect(formatValue(1288490189, 'bytes')).toBe('1.2 GB');
    });

    it('formats zero bytes', () => {
      expect(formatValue(0, 'bytes')).toBe('0 B');
    });

    it('formats terabytes', () => {
      expect(formatValue(1099511627776, 'bytes')).toBe('1.0 TB');
    });

    it('handles non-numeric for bytes', () => {
      expect(formatValue('abc', 'bytes')).toBe('abc');
    });
  });

  describe('locale support', () => {
    it('formats number with explicit locale', () => {
      expect(formatValue(1234.5, 'number', 'de-DE')).toBe('1.234,5');
    });

    it('formats currency with explicit locale', () => {
      const result = formatValue(1234, 'currency:EUR', 'de-DE');
      // German locale: 1.234,00 €
      expect(result).toContain('1.234');
      expect(result).toContain('€');
    });

    it('uses browser default when locale is undefined', () => {
      // Should not throw; uses Intl default
      const result = formatValue(1234, 'number');
      expect(result).toBeTruthy();
    });

    it('percent uses Intl when locale is provided', () => {
      // 73 → 73% → Intl formats as 73/100 = 0.73 → "73 %"
      const result = formatValue(73, 'percent', 'de-DE');
      expect(result).toContain('73');
      expect(result).toContain('%');
    });

    it('date uses Intl.DateTimeFormat when locale is provided', () => {
      const result = formatValue('2025-01-15T14:30:00', 'date', 'de-DE');
      // German format: DD.MM.YYYY
      expect(result).toContain('15');
      expect(result).toContain('01');
      expect(result).toContain('2025');
    });

    it('datetime uses Intl.DateTimeFormat when locale is provided', () => {
      const result = formatValue('2025-01-15T14:30:00', 'datetime', 'de-DE');
      expect(result).toContain('15');
      expect(result).toContain('01');
      expect(result).toContain('2025');
      expect(result).toContain('14');
      expect(result).toContain('30');
    });

    it('bytes ignores locale parameter', () => {
      expect(formatValue(1536, 'bytes', 'de-DE')).toBe('1.5 KB');
    });
  });

  describe('edge cases', () => {
    it('handles unknown format type as String()', () => {
      expect(formatValue(42, 'unknown')).toBe('42');
    });

    it('formats decimal percent', () => {
      expect(formatValue(73.5, 'percent')).toBe('73.5%');
    });

    it('handles non-numeric currency', () => {
      expect(formatValue('abc', 'currency')).toBe('abc');
    });

    it('handles non-numeric currency with code', () => {
      expect(formatValue('abc', 'currency:EUR')).toBe('abc');
    });

    it('formats date-only string', () => {
      expect(formatValue('2025-01-15', 'date')).toBe('2025-01-15');
    });

    it('handles numeric value for date format', () => {
      expect(formatValue(12345, 'date')).toBe('12345');
    });

    describe('an epoch timestamp, when the format names its unit', () => {
      const at = new Date(2025, 0, 15, 14, 30, 5);

      it('reads milliseconds as the local wall-clock time', () => {
        expect(formatValue(at.getTime(), 'date:ms')).toBe('2025-01-15');
        expect(formatValue(at.getTime(), 'datetime:ms')).toBe('2025-01-15 14:30');
        expect(formatValue(at.getTime(), 'time:ms')).toBe('14:30');
      });

      it('reads seconds', () => {
        expect(formatValue(Math.floor(at.getTime() / 1000), 'datetime:s')).toBe('2025-01-15 14:30');
      });

      it('follows the locale as a date string does', () => {
        expect(formatValue(at.getTime(), 'date:ms', 'en-US')).toBe(
          new Intl.DateTimeFormat('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(at)
        );
      });

      it('NEGATIVE: a number with no unit is still not a date — 20250115 may be a compact date', () => {
        expect(formatValue(at.getTime(), 'date')).toBe(String(at.getTime()));
        expect(formatValue(20250115, 'date')).toBe('20250115');
      });

      it('NEGATIVE: a value that is not a finite number is shown as it is', () => {
        expect(formatValue(NaN, 'date:ms')).toBe('NaN');
        expect(formatValue(Infinity, 'date:ms')).toBe('Infinity');
        expect(formatValue(String(at.getTime()), 'date:ms')).toBe(String(at.getTime()));
      });

      it('NEGATIVE: an unknown unit is no unit', () => {
        expect(formatValue(at.getTime(), 'date:us')).toBe(String(at.getTime()));
      });

      it('NEGATIVE: a timestamp beyond the year 9999 is left as it is', () => {
        expect(formatValue(8.64e15, 'date:ms')).toBe('8640000000000000');
      });
    });

    it('handles zero for number format', () => {
      expect(formatValue(0, 'number')).toBe('0');
    });

    it('formats negative number', () => {
      expect(formatValue(-1234, 'number')).toBe('-1,234');
    });

    it('formats negative bytes with correct unit', () => {
      expect(formatValue(-1536, 'bytes')).toBe('-1.5 KB');
    });

    it('percent without locale falls back to simple format', () => {
      expect(formatValue(73, 'percent')).toBe('73%');
    });

    it('date without locale falls back to ISO slice', () => {
      expect(formatValue('2025-01-15T14:30:00', 'date')).toBe('2025-01-15');
    });

    it('datetime without locale falls back to string replace', () => {
      expect(formatValue('2025-01-15T14:30:00', 'datetime')).toBe('2025-01-15 14:30');
    });
  });
});

describe('formatValue — fixed fraction digits (number:N · percent:N)', () => {
  it('🔴number:4 shows exactly four places in the locale', () => {
    expect(formatValue(0.97444, 'number:4', 'en')).toBe('0.9744');
    expect(formatValue(0.97444, 'number:4', 'de')).toBe('0,9744');
    expect(formatValue(55.03, 'number:2', 'de')).toBe('55,03');
    expect(formatValue(2, 'number:2', 'en')).toBe('2.00');
  });

  it('🔴percent:1 fixes the places', () => {
    expect(formatValue(73.456, 'percent:1', 'en')).toBe('73.5%');
  });

  it('compact writes a short figure — one fraction digit unless given, or a currency', () => {
    expect(formatValue(1_234_567, 'compact', 'en-US')).toBe('1.2M');
    expect(formatValue(1_234_567, 'compact:2', 'en-US')).toBe('1.23M');
    expect(formatValue(950, 'compact', 'en-US')).toBe('950');
    expect(formatValue(123_000_000, 'compact:KRW', 'ko-KR')).toBe(new Intl.NumberFormat('ko-KR', { notation: 'compact', compactDisplay: 'short', maximumFractionDigits: 1, style: 'currency', currency: 'KRW' }).format(123_000_000));
    expect(formatValue('n/a', 'compact', 'en-US')).toBe('n/a');
  });

  it('NEGATIVE — a parameter that is not a count is ignored (Intl default)', () => {
    expect(formatValue(1.23456, 'number:x', 'en')).toBe(formatValue(1.23456, 'number', 'en'));
    expect(formatValue(1.23456, 'number:99', 'en')).toBe(formatValue(1.23456, 'number', 'en'));
  });
});

describe('formatValue — spreadsheet number-format codes', () => {
  afterEach(() => {
    setNumberCodeReader(undefined);
    vi.restoreAllMocks();
  });

  it('without a reader the plain codes are read, and are the text the shared engine writes', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { applyNumberFormat } = await import('@iyulab/components/utilities/number-format');
    const codes = ['0', '#', '000', '#,##0', '#,###', '0.', '0.0', '0.00', '#.##', '0.0#', '#,##0.00', '#,##0.###', '0,000.0', '0%', '#%', '0.0%', '#,##0.00%'];
    const values = [0, -0, 0.5, 1.005, 2.5, -2.5, 0.07, 0.256, 999.995, 1234.5, -1234.5, 1234567.891, -0.00001, 1e21, 1e-9, Infinity, NaN, '1234.5', 'n/a', true];
    for (const locale of ['en', 'de', 'ko', 'es', 'fr', 'en-IN', 'pl', 'de-CH']) {
      for (const code of codes) {
        for (const value of values) {
          expect(formatValue(value, code, locale), `${String(value)} · ${code} · ${locale}`).toBe(applyNumberFormat(value, code, locale)!.text);
        }
      }
    }
    expect(formatValue(1234.5, '#,##0.00', 'en')).toBe('1,234.50');
    expect(formatValue(0.256, '0.0%', 'en')).toBe('25.6%');
    expect(warn).not.toHaveBeenCalled();
  });

  it('without a reader a plain code keeps the sign in a locale with its own digits, and an unknown locale falls back', () => {
    expect(formatValue(-1234.5, '#,##0.0', 'ar-EG')).toBe('-١٬٢٣٤٫٥');
    expect(formatValue(-0.001, '0.0', 'ar-EG')).toBe('٠٫٠');
    expect(formatValue(-Infinity, '0', 'en')).toBe('-∞');
    expect(formatValue(7, '000', 'not_a_locale')).toBe('007');
  });

  it('plainCodeDigits — the digits a plain code keeps of the value itself', () => {
    expect(['0', '#,##0.00', '0%', '0.0%'].map(plainCodeDigits)).toEqual([0, 2, 2, 3]);
    expect(['number', '#,##0원', '0;(0)', '[>1]0'].map(plainCodeDigits)).toEqual([undefined, undefined, undefined, undefined]);
  });

  it('without a reader any other code is shown as the plain value, with one warning per code', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(formatValue(1234.5, '#,##0.00-unread', 'en')).toBe('1234.5');
    expect(formatValue(7, '#,##0.00-unread', 'en')).toBe('7');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain("@iyulab/u-widgets/components");
  });

  it('a word u-widgets knows is never a code, and an unknown format with no digit placeholder stays plain', () => {
    const read = vi.fn(() => ({ text: 'read' }));
    setNumberCodeReader(read);
    expect(formatValue(1234.5, 'number', 'en')).toBe('1,234.5');
    expect(formatValue(73, 'percent:1', 'en')).toBe('73.0%');
    expect(formatValue(3, 'nonsense', 'en')).toBe('3');
    expect(read).not.toHaveBeenCalled();
  });

  it('a reader gets the whole code and the locale, and its text is the answer', () => {
    const read = vi.fn((_value: unknown, code: string) => ({ text: `<${code}>`, tone: 'danger' }));
    setNumberCodeReader(read);
    expect(formatValue(-5, '#,##0;[Red](#,##0)', 'de')).toBe('<#,##0;[Red](#,##0)>');
    expect(read).toHaveBeenCalledWith(-5, '#,##0;[Red](#,##0)', 'de');
  });

  it('a code the reader does not support shows the plain value, with one warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setNumberCodeReader(() => null);
    expect(formatValue(1234, '[>100]0.0-unsupported', 'en')).toBe('1234');
    expect(formatValue(5, '[>100]0.0-unsupported', 'en')).toBe('5');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('the shared engine, given more integer placeholders than the platform writes, shows the plain value', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { applyNumberFormat } = await import('@iyulab/components/utilities/number-format');
    setNumberCodeReader((value, code, locale) => applyNumberFormat(value, code, locale));
    expect(formatValue(1234.5, '0'.repeat(31), 'en')).toBe('1234.5');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('null stays the em-dash — no reader is asked', () => {
    const read = vi.fn(() => ({ text: 'read' }));
    setNumberCodeReader(read);
    expect(formatValue(null, '#,##0')).toBe('—');
    expect(read).not.toHaveBeenCalled();
  });

  it('the shared engine writes the same text the table and sheet write for one code', async () => {
    const { applyNumberFormat } = await import('@iyulab/components/utilities/number-format');
    setNumberCodeReader((value, code, locale) => applyNumberFormat(value, code, locale));
    expect(formatValue(1234.5, '#,##0.00', 'en')).toBe('1,234.50');
    expect(formatValue(0.256, '0.0%', 'en')).toBe('25.6%');
    expect(formatValue(-0.00001, '#,##0.00', 'en')).toBe('0.00');
    expect(formatValue(-1234, '#,##0;[Red](#,##0)', 'en')).toBe('(1,234)');
    expect(formatValue(1234.5, '#,##0.00', 'de')).toBe('1.234,50');
  });
});

describe('units and thousands', () => {
  it('a unit in Hangul, kana or Chinese characters stands on its figure, any other after a no-break space', () => {
    expect(['만', '명', '個', 'ヶ月'].map((u) => withUnit('4,493', u))).toEqual(['4,493만', '4,493명', '4,493個', '4,493ヶ月']);
    expect(['kg', '%', '°C'].map((u) => withUnit('4,493', u))).toEqual(['4,493\u00a0kg', '4,493\u00a0%', '4,493\u00a0°C']);
    expect(withUnit('7', undefined)).toBe('7');
  });

  it('compact groups thousands', () => {
    expect(formatValue(50_000_000, 'compact', 'ko')).toBe('5,000만');
    expect(formatValue(1234, 'compact', 'en')).toBe('1.2K');
  });
});

describe('withUnit', () => {
  it('writes the unit after the text, and nothing for none', () => {
    expect(withUnit('12', 'kg')).toBe('12\u00a0kg');
    expect(withUnit('12', 'kg', '')).toBe('12kg');
    expect(withUnit('12', '%')).toBe('12\u00a0%');
    expect(withUnit('12', undefined)).toBe('12');
    expect(withUnit('12', '')).toBe('12');
  });

  it('adds no second percent sign, wherever the locale puts the first', () => {
    for (const locale of ['en', 'de', 'tr', 'ar-EG']) {
      const text = formatValue(73, 'percent', locale);
      expect(withUnit(text, '%'), locale).toBe(text);
    }
    expect(withUnit('73%', '%RH')).toBe('73%\u00a0%RH');
  });
});
