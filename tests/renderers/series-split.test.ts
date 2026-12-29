// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { toEChartsOption } from '../../src/renderers/echarts-adapter.js';
import { chartTable } from '../../src/renderers/chart-table.js';
import { chartCategories } from '../../src/renderers/chart-categories.js';
import type { UWidgetSpec } from '../../src/core/types.js';

type Drawn = { xAxis: { data: string[] }; legend?: { data: string[] }; series: Record<string, any>[] };
const LONG = [
  { month: 'Jan', region: 'North', sales: 10 },
  { month: 'Jan', region: 'South', sales: 4 },
  { month: 'Feb', region: 'North', sales: 12 },
  { month: 'Feb', region: 'South', sales: 6 },
];
const spec = (over: Record<string, unknown> = {}) =>
  ({ widget: 'chart.bar', data: LONG, mapping: { x: 'month', y: 'sales', color: 'region' }, ...over }) as unknown as UWidgetSpec;
const draw = (over?: Record<string, unknown>) => toEChartsOption(spec(over)) as unknown as Drawn;
const values = (s: Record<string, any>) => s.data.map((d: any) => d?.value ?? d);

describe('mapping.color on a bar, line or area chart', () => {
  it('draws a series per value over categories that are not repeated', () => {
    const { xAxis, legend, series } = draw({ options: { stack: true } });
    expect(xAxis.data).toEqual(['Jan', 'Feb']);
    expect(series.map((s) => [s.name, s.stack, values(s)])).toEqual([['North', 'total', [10, 12]], ['South', 'total', [4, 6]]]);
    expect(legend?.data).toEqual(['North', 'South']);
  });

  it('says which row of the data each mark is', () => {
    expect(draw().series[1]!.data.map((d: any) => d.rowIndex)).toEqual([1, 3]);
  });

  it('colours a series by its name, and a point by its own row', () => {
    const { series } = draw({ options: { colors: { South: '#123456' }, conditionalStyles: [{ field: 'sales', above: 11, color: 'red' }] } });
    expect(series[1]!.itemStyle).toEqual({ color: '#123456' });
    expect(series[0]!.data.map((d: any) => d.itemStyle?.color)).toEqual([undefined, 'red']);
  });

  it('passes over a category the series has no row for, and stops at one without a value', () => {
    const rows = [...LONG.slice(0, 3), { month: 'Mar', region: 'South', sales: 7 }];
    const missing = draw({ widget: 'chart.line', data: rows });
    expect(values(missing.series[1]!)).toEqual([4, null, 7]);
    expect(missing.series[1]!.connectNulls).toBe(true);
    const empty = draw({ widget: 'chart.line', data: [...rows, { month: 'Feb', region: 'South', sales: null }] });
    expect(empty.series[1]!.connectNulls).toBeUndefined();
  });

  it('puts times taken by turns in one order', () => {
    const at = (h: number, s: string) => ({ t: `2026-11-06T0${h}:00:00`, s, v: h });
    const { xAxis, series } = draw({ widget: 'chart.line', data: [at(1, 'a'), at(3, 'a'), at(2, 'b'), at(4, 'b')], mapping: { x: 't', y: 'v', color: 's' }, options: { locale: 'en-GB' } });
    expect(xAxis.data).toEqual(['01:00', '02:00', '03:00', '04:00']);
    expect(values(series[1]!)).toEqual([null, 2, null, 4]);
  });

  it('keeps both of two rows for one category and series', () => {
    const { xAxis, series } = draw({ data: [...LONG, { month: 'Jan', region: 'North', sales: 99 }] });
    expect(xAxis.data).toEqual(['Jan', 'Jan', 'Feb']);
    expect(values(series[0]!)).toEqual([10, 99, 12]);
  });

  it('makes a series per pair of several y fields', () => {
    const rows = LONG.map((r) => ({ ...r, cost: r.sales / 2 }));
    expect(draw({ data: rows, mapping: { x: 'month', y: ['sales', 'cost'], color: 'region' } }).series.map((s) => s.name))
      .toEqual(['North sales', 'North cost', 'South sales', 'South cost']);
  });

  it('does not guess the splitting field as the category', () => {
    const rows = LONG.map(({ month, region, sales }) => ({ region, month, sales }));
    expect(draw({ data: rows, mapping: { y: 'sales', color: 'region' } }).xAxis.data).toEqual(['Jan', 'Feb']);
    expect(chartTable(spec({ data: rows, mapping: { color: 'region' } }), { count: '', range: '' })!.columns).toEqual(['month', 'sales', 'region']);
  });

  it('marks the last value of each series', () => {
    const { series } = draw({ widget: 'chart.line', data: LONG.slice(0, 3), options: { lastValue: true } });
    expect(series.map((s) => s.markPoint.data[0].coord)).toEqual([[1, 12], [0, 4]]);
  });

  it('lists the values as rows, each with its series', () => {
    const table = chartTable(spec({ options: { series: [{ label: 'Northern' }] } }), { count: '', range: '' })!;
    expect(table.columns).toEqual(['month', 'sales', 'region']);
    expect(table.rows[1]).toEqual(['Jan', '4', 'South']);
  });

  it('offers categories that are not rows', () => {
    const found = chartCategories(spec(), toEChartsOption(spec()))!;
    expect(found.areRows).toBe(false);
    expect(found.items.map((i) => i.text)).toEqual(['Jan, North 10, South 4', 'Feb, North 12, South 6']);
  });
});
