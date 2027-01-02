// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { toEChartsOption } from '../../src/renderers/echarts-adapter.js';
import { checkSpec } from '../../src/core/check-spec.js';

type Series = { data: unknown[]; markLine?: { data: unknown[] }; markArea?: { data: [Record<string, unknown>, Record<string, unknown>][] } };
const at = (time: string) => `2026-12-02T${time}:00`;
const ms = (time: string) => new Date(2026, 11, 2, ...(time.split(':').map(Number) as [number, number])).getTime();
const rows = [{ t: at('08:00'), v: 61, e: null }, { t: at('09:00'), v: 64, e: 64 }, { t: at('12:00'), v: 58, e: 64 }, { t: at('13:00'), v: 60, e: null }];
const hole = { axis: 'x', value: at('09:00'), to: at('12:00'), label: 'Source down', style: 'hatch' };
const spec = (options: object, y: string | string[] = 'v', widget = 'chart.line') => ({ widget, data: rows, mapping: { x: 't', y }, options });
const option = (...args: Parameters<typeof spec>) => toEChartsOption(spec(...args) as never, { width: 800, height: 300 }) as unknown as { series: Series[]; xAxis: { type: string; min?: number; max?: number }; yAxis: { max?: number } };
const points = (s: Series) => s.data.map((d) => (d as { value?: unknown }).value ?? d);

describe('a line over an axis of time', () => {
  it('puts each point at its instant', () => {
    const { xAxis, series } = option({ xAxisType: 'time' });
    expect(xAxis.type).toBe('time');
    expect(points(series[0]!)).toEqual([[ms('08:00'), 61], [ms('09:00'), 64], [ms('12:00'), 58], [ms('13:00'), 60]]);
  });

  it('is broken over a hatched band, unless it is dashed', () => {
    const { series } = option({ xAxisType: 'time', referenceLines: [hole], series: [{}, { lineStyle: 'dashed' }] }, ['v', 'e']);
    expect(points(series[0]!)).toEqual([[ms('08:00'), 61], [ms('09:00'), 64], [ms('09:00'), null], [ms('12:00'), 58], [ms('13:00'), 60]]);
    expect(points(series[1]!)).toHaveLength(4);
    // A plain band — a shift — is not a gap.
    expect(points(option({ xAxisType: 'time', referenceLines: [{ ...hole, style: undefined }] }).series[0]!)).toHaveLength(4);
  });

  it('keeps the row of each point it was drawn from', () => {
    const { series } = option({ xAxisType: 'time', referenceLines: [hole] });
    expect(series[0]!.data.map((d) => (d as { rowIndex?: number }).rowIndex)).toEqual([0, 1, undefined, 2, 3]);
  });

  it('widens to a band that reaches past the data', () => {
    const { xAxis } = option({ xAxisType: 'time', referenceLines: [{ ...hole, value: at('06:00'), to: at('07:00') }] });
    expect(xAxis.min).toBeLessThanOrEqual(ms('06:00'));
  });
});

describe('a band', () => {
  it('stands between its ends, beside the lines', () => {
    const { series, yAxis } = option({ referenceLines: [{ value: 70, to: 90, label: 'Target' }, { value: 50 }] });
    expect(series[0]!.markLine!.data).toHaveLength(1);
    expect(series[0]!.markArea!.data).toMatchObject([[{ yAxis: 70, label: { formatter: 'Target' } }, { yAxis: 90 }]]);
    expect(yAxis.max).toBeGreaterThanOrEqual(90);
  });

  it('reaches between the nearest categories of a time axis of categories, and is left out past them', () => {
    const areas = (value: string, to: string) => option({ referenceLines: [{ ...hole, value: at(value), to: at(to) }] }).series[0]!.markArea?.data.map(([a, b]) => [a.xAxis, b.xAxis]);
    expect(areas('09:05', '12:10')).toEqual([[1, 2]]);
    expect(areas('05:00', '12:00')).toEqual([[0, 2]]);
    expect(areas('12:00', '20:00')).toEqual([[2, 3]]);
    expect(areas('14:00', '20:00')).toBeUndefined();
  });

  it('leaves out words with no room beside those of the band before', () => {
    const near = [['08:10', '08:12'], ['08:14', '08:16'], ['12:00', '12:30']].map(([a, b]) => ({ ...hole, value: at(a!), to: at(b!) }));
    const labels = option({ xAxisType: 'time', referenceLines: near }).series[0]!.markArea!.data.map(([a]) => (a.label as { show?: boolean }).show);
    expect(labels).toEqual([undefined, false, undefined]);
  });

  it('is checked', () => {
    expect(checkSpec(spec({ xAxisType: 'time', referenceLines: [hole] })).warnings).toEqual([]);
    expect(checkSpec(spec({ xAxisType: 'time', referenceLines: [{ ...hole, to: 'noon' }] })).warnings.join()).toContain('referenceLines[0].to "noon" is not a time');
    expect(JSON.stringify(checkSpec(spec({ xAxisType: 'date' })))).toContain('xAxisType');
  });
});
