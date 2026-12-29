// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { toEChartsOption } from '../../src/renderers/echarts-adapter.js';
import { checkSpec } from '../../src/core/check-spec.js';
import type { UWidgetSpec } from '../../src/core/types.js';

const chart = (times: string[], line: Record<string, unknown>, options: Record<string, unknown> = {}) =>
  ({ widget: 'chart.line', data: times.map((t, i) => ({ t, v: i })), mapping: { x: 't', y: 'v' }, options: { referenceLines: [{ axis: 'x', ...line }], ...options } }) as unknown as UWidgetSpec;
const lines = (spec: UWidgetSpec) => ((toEChartsOption(spec).series as any[])[0].markLine?.data ?? []) as any[];
const at = (times: string[], value: unknown, options?: Record<string, unknown>) => lines(chart(times, { value }, options))[0]?.xAxis;

const DAYS = ['2026-11-05', '2026-11-06', '2026-11-07'];
const HOURS = ['2026-11-05T22:00:00', '2026-11-06T08:00:00', '2026-11-06T09:00:00', '2026-11-06T10:00:00'];

describe('a reference line over an axis of times', () => {
  it.each(['en', 'ko', 'de'])('stands at its day whatever the axis writes (%s)', (locale) => {
    expect(at(DAYS, '2026-11-06', { locale })).toBe(1);
    expect(at(DAYS, '2026-11-06T17:00:00', { locale })).toBe(1);
  });

  it('stands at its moment, or the nearest one', () => {
    expect(at(HOURS, '2026-11-06T09:00:00')).toBe(2);
    expect(at(HOURS, '2026-11-06T09:40:00')).toBe(3);
  });

  it('takes a day on an axis of moments to that day\'s first', () => {
    expect(at(HOURS, '2026-11-06')).toBe(1);
  });

  it('holds with an axis format of the spec', () => {
    expect(at(HOURS, '2026-11-06T09:00:00', { xFormat: 'time' })).toBe(2);
  });

  it('writes the time it was given where it has no label', () => {
    expect(lines(chart(HOURS, { value: '2026-11-06T09:40:00' }, { xFormat: 'time', locale: 'en-GB' }))[0].label.formatter).toBe('09:40');
    expect(lines(chart(DAYS, { value: '2026-11-06', label: 'Start' }))[0].label.formatter).toBe('Start');
  });

  it('is not drawn outside the times, and the check says so', () => {
    const outside = chart(DAYS, { value: '2026-12-01' });
    expect(lines(outside)).toEqual([]);
    expect(checkSpec(outside).warnings).toEqual(['options.referenceLines[0].value "2026-12-01" is outside the times of the data — the line is not drawn']);
    expect(checkSpec(chart(DAYS, { value: '2026-11-06' })).warnings).toEqual([]);
    expect(checkSpec(chart(DAYS, { value: '11/06' })).warnings).toEqual(['options.referenceLines[0].value "11/06" is not a time — write it as the data writes "t"']);
  });

  it('leaves names as they are', () => {
    expect(at(['Jan', 'Feb'], 'Feb')).toBe('Feb');
  });
});
