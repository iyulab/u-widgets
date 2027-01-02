// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { chartTable } from '../../src/renderers/chart-table.js';
import type { UWidgetSpec } from '../../src/core/types.js';

const table = (spec: Record<string, unknown>) => chartTable({ ...spec, options: { locale: 'en-US', ...(spec.options as object) } } as unknown as UWidgetSpec, { count: 'Count', range: 'Range' });

describe('the table of a chart', () => {
  it('has a column per field a cartesian chart draws, in its names, formats and unit', () => {
    expect(table({
      widget: 'chart.bar', data: [{ day: 'Mon', a: 1200, b: null, note: 'x' }, { day: 'Tue', a: 3, b: 4 }], mapping: { x: 'day', y: ['a', 'b'] },
      options: { series: [{ label: 'Good' }], unit: 'kg', yFormat: 'number:1' },
    })).toEqual({ columns: ['day', 'Good', 'b'], rows: [['Mon', '1,200.0\u00a0kg', '—'], ['Tue', '3.0\u00a0kg', '4.0\u00a0kg']], more: 0 });
  });

  it('heads a column with the name its axis is drawn with, turned with the chart; a scatter writes each axis in its format', () => {
    const names = { echarts: { xAxis: { name: 'Hours' }, yAxis: { name: 'Machine' } } };
    expect(table({ widget: 'chart.bar', data: [{ m: 1, v: 0.5 }], mapping: { x: 'm', y: 'v' }, options: { horizontal: true, xFormat: 'number:2', yFormat: 'number:1', ...names } }))
      .toMatchObject({ columns: ['Machine', 'Hours'], rows: [['1.0', '0.50']] });
    expect(table({ widget: 'chart.bar', data: [{ m: 'A', v: 1, w: 2 }], options: { series: [{ label: 'Good' }], ...names } })).toMatchObject({ columns: ['Hours', 'Good', 'w'] });
    expect(table({ widget: 'chart.scatter', data: [{ a: 1, b: 2 }], options: { xFormat: 'number:1', yFormat: 'number:2', ...names } })).toMatchObject({ columns: ['Hours', 'Machine'], rows: [['1.0', '2.00']] });
  });

  it('heads a column as the spec names its field, before a series label and an axis name', () => {
    const fieldLabels = { name: 'Punkt', value: 'LOF-Wert', start: 'Beginn', job: 'Auftrag', toString: 5 };
    expect(table({ widget: 'chart.bar', data: [{ name: 'P1', value: 1, toString: 2 }], mapping: { x: 'name', y: ['value', 'toString'] }, options: { fieldLabels, series: [{ label: 'S' }], echarts: { xAxis: { name: 'X' } } } }))
      .toMatchObject({ columns: ['Punkt', 'LOF-Wert', 'toString'] });
    expect(table({ widget: 'chart.gantt', data: [{ machine: 'M1', job: 'A', start: 0, end: 3 }], mapping: { y: 'machine', label: 'job', start: 'start', end: 'end' }, options: { fieldLabels } })!.columns)
      .toEqual(['machine', 'Auftrag', 'Beginn', 'end']);
    expect(table({ widget: 'chart.treemap', data: [{ name: 'a', value: 1 }], options: { fieldLabels } })!.columns).toEqual(['Punkt', 'LOF-Wert']);
    expect(table({ widget: 'chart.histogram', data: [{ value: 1 }, { value: 2 }], mapping: { value: 'value' }, options: { fieldLabels: { value: 'Load', count: 'Parts' } } })!.columns).toEqual(['Load', 'Parts']);
  });

  it('writes an x that is measured in the locale, rounded like y — and a numeric category as it came', () => {
    const x = (spec: object, options: object = {}) => table({ data: [{ x: 16.666666666666668, y: 1.13 }], mapping: { x: 'x', y: 'y' }, ...spec, options: { locale: 'de', ...options } })!.rows[0]![0];
    expect(x({ widget: 'chart.line' }, { xAxisType: 'value' })).toBe('16,667');
    expect(x({ widget: 'chart.area', data: [{ x: '1234.5', y: 1 }] }, { xAxisType: 'value' })).toBe('1.234,5');
    expect(x({ widget: 'chart.scatter' })).toBe('16,667');
    expect(x({ widget: 'chart.line' }, { xAxisType: 'value', xFormat: 'number:1' })).toBe('16,7');
    expect(x({ widget: 'chart.line', data: [{ x: 2026, y: 1 }] })).toBe('2026');
  });

  it('does not guess what the mapping already says', () => {
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => {});
    table({ widget: 'chart.line', data: [{ x: 1, y: 2 }], mapping: { x: 'x', y: 'y' }, options: { xAxisType: 'value' } });
    expect(debug).not.toHaveBeenCalled();
    debug.mockRestore();
  });

  it('guesses the fields the drawing guesses', () => {
    expect(table({ widget: 'chart.pie', data: [{ state: 'Late', n: 4 }] })).toMatchObject({ columns: ['state', 'n'], rows: [['Late', '4']] });
    expect(table({ widget: 'chart.line', data: [{ day: 'Mon', a: 1, b: 2 }], mapping: { y: 'b' } })).toMatchObject({ columns: ['day', 'b'] });
  });

  it('writes times as the axis does', () => {
    const rows = table({ widget: 'chart.line', data: [{ t: '2026-10-23T09:00:00', v: 1 }, { t: '2026-10-23T10:00:00', v: 2 }], mapping: { x: 't', y: 'v' } })!.rows;
    expect(rows.map((r) => r[0])).toEqual(['09:00 AM', '10:00 AM']);
  });

  it('reads a gantt row first, a heatmap by its two names, and leaves a point its group', () => {
    expect(table({ widget: 'chart.gantt', data: [{ m: 'A', s: '2026-12-28', e: '2026-12-30', st: 'Done' }], mapping: { y: 'm', start: 's', end: 'e', color: 'st' }, options: { xFormat: 'date:short' } }))
      .toMatchObject({ columns: ['m', 's', 'e', 'st'], rows: [['A', '12/28', '12/30', 'Done']] });
    expect(table({ widget: 'chart.heatmap', data: [{ x: 'Mon', y: 'AM', v: 1234 }], mapping: { x: 'x', y: 'y', value: 'v' } })).toMatchObject({ rows: [['Mon', 'AM', '1,234']] });
    expect(table({ widget: 'chart.scatter', data: [{ a: 1, b: 2, g: 'North' }], mapping: { x: 'a', y: 'b', color: 'g' } })).toMatchObject({ columns: ['a', 'b', 'g'], rows: [['1', '2', 'North']] });
  });

  it('is the bins of a histogram and the nodes of a treemap', () => {
    const bins = table({ widget: 'chart.histogram', data: [1, 2, 2, 3], options: { bins: 2 } })!;
    expect(bins.columns).toEqual(['Range', 'Count']);
    expect(table({ widget: 'chart.histogram', data: [{ weight: 1 }, { weight: 2 }] })!.columns).toEqual(['weight', 'Count']);
    expect(bins.rows.map((r) => r[1])).toEqual(['1', '3']);
    expect(table({ widget: 'chart.treemap', data: [{ name: 'All', children: [{ name: 'A', value: 5 }, { name: 'B', value: 1000 }] }] })!.rows).toEqual([['All / A', '5'], ['All / B', '1,000']]);
  });

  it('stops at two hundred rows and says how many more', () => {
    const long = table({ widget: 'chart.line', data: Array.from({ length: 250 }, (_, i) => ({ x: `p${i}`, y: i })) })!;
    expect([long.rows.length, long.more]).toEqual([200, 50]);
  });

  it('NEGATIVE: is not there without data', () => {
    expect(table({ widget: 'chart.bar', data: [] })).toBeNull();
    expect(table({ widget: 'chart.bar', options: { echarts: { series: [] } } })).toBeNull();
  });
});
