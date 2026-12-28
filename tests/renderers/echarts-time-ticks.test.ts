import { describe, it, expect } from 'vitest';
import { toEChartsOption } from '../../src/renderers/echarts-adapter.js';

type Tick = (value: number, index?: number, tick?: { level?: number }) => string;
type Option = { xAxis: { axisLabel: { formatter: Tick; hideOverlap?: boolean } } };
const gantt = (locale: string, options: Record<string, unknown> = {}) => (toEChartsOption({
  widget: 'chart.gantt', data: [{ row: 'A', start: '2026-12-29', end: '2027-01-05' }], mapping: { y: 'row', start: 'start', end: 'end' }, options: { locale, ...options },
} as never) as unknown as Option).xAxis.axisLabel;
const at = (...parts: [number, number, number, number?, number?]) => new Date(parts[0], parts[1], parts[2], parts[3] ?? 0, parts[4] ?? 0).getTime();

describe('the default ticks of a time axis', () => {
  it('name the month in the locale, and leave the year and the day to figures alone', () => {
    const { formatter, hideOverlap } = gantt('ko');
    expect([at(2027, 0, 1), at(2026, 11, 1), at(2026, 11, 29)].map((t) => formatter(t))).toEqual(['{yyyy}', '12월', '{d}']);
    expect(gantt('de').formatter(at(2026, 11, 1))).toBe('Dez');
    expect(hideOverlap).toBe(true);
  });

  it('have the same month name as before in English', () => {
    expect(gantt('en').formatter(at(2026, 11, 1))).toBe('Dec');
  });

  it('leave the clock to the chart engine, and keep a tick a step up in bold', () => {
    const { formatter } = gantt('ko');
    expect(formatter(at(2026, 11, 29, 14, 30))).toBe('{HH}:{mm}');
    expect(formatter(at(2026, 11, 1), 0, { level: 1 })).toBe('{primary|12월}');
  });

  it('are on a time axis that only options.echarts declares', () => {
    const o = toEChartsOption({ widget: 'chart.line', data: [{ t: '2026-12-01', v: 1 }, { t: '2027-01-02', v: 2 }], mapping: { x: 't', y: 'v' }, options: { locale: 'ko', echarts: { xAxis: { type: 'time' } } } } as never) as unknown as Option;
    expect(o.xAxis.axisLabel.formatter(at(2026, 11, 1))).toBe('12월');
  });

  it('NEGATIVE — xFormat and a formatter in options.echarts win', () => {
    expect(gantt('ko', { xFormat: 'date' }).formatter(at(2026, 11, 29))).toContain('2026');
    expect(gantt('ko', { echarts: { xAxis: { axisLabel: { formatter: '{MM}/{dd}' } } } }).formatter).toBe('{MM}/{dd}');
  });
});
