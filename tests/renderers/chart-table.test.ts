// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { chartTable } from '../../src/renderers/chart-table.js';
import type { UWidgetSpec } from '../../src/core/types.js';
import '../../src/locales/ko.js';

const table = (spec: object) => {
  const t = chartTable(spec as UWidgetSpec);
  return t && { head: t.columns.map((c) => c.label), rows: t.rows.map((r) => r.map((text) => text.replace(/\u00a0/g, ' '))), numeric: t.columns.map((c) => c.numeric) };
};

describe('chartTable', () => {
  it('a chart with axes: its categories and measures under the names, formats and unit it draws them with', () => {
    expect(table({
      widget: 'chart.line', data: [{ year: 2025, pm: 1234.5, limit: 1500 }, { year: 2026, pm: null, limit: 1500 }], mapping: { x: 'year', y: ['pm', 'limit'] },
      options: { locale: 'en', unit: 'kg', yFormat: 'number:1', series: [{ label: 'Output' }], echarts: { xAxis: { name: 'Year' } } },
    })).toEqual({ head: ['Year', 'Output', 'limit'], rows: [['2025', '1,234.5 kg', '1,500.0 kg'], ['2026', '—', '1,500.0 kg']], numeric: [true, true, true] });
  });

  it('a horizontal bar reads its formats and names from the axes it has turned', () => {
    expect(table({ widget: 'chart.bar', data: [{ m: 'A', v: 0.5 }], options: { locale: 'en', horizontal: true, xFormat: 'number:2', echarts: { xAxis: { name: 'Hours' }, yAxis: { name: 'Machine' } } } }))
      .toMatchObject({ head: ['Machine', 'Hours'], rows: [['A', '0.50']] });
  });

  it('a figure without a format keeps every digit it has', () => {
    expect(table({ widget: 'chart.scatter', data: [{ a: 1234.56789, b: 7.7e-8 }], options: { locale: 'en' } })!.rows).toEqual([['1,234.56789', '0.000000077']]);
  });

  it('a histogram lists the bins it draws, a treemap its leaves under what holds them', () => {
    const bins = table({ widget: 'chart.histogram', data: [1, 1, 2, 9], options: { bins: 2, locale: 'ko' } })!;
    expect(bins.head).toEqual(['구간', '개수']);
    expect(bins.rows.map((r) => r[1])).toEqual(['3', '1']);
    expect(table({ widget: 'chart.treemap', data: [{ name: 'Plant', children: [{ name: 'A', value: 2 }, { name: 'B', value: 3 }] }, { name: 'Yard', value: 1 }] }))
      .toMatchObject({ head: ['Name', 'Value'], rows: [['Plant / A', '2'], ['Plant / B', '3'], ['Yard', '1']] });
  });

  it('an interval chart lists row, label, start, end and group — a field that is both label and group once', () => {
    const data = [{ m: 'M1', job: 'J1', from: '2026-03-02', to: '2026-03-13' }];
    expect(table({ widget: 'chart.gantt', data, mapping: { y: 'm', start: 'from', end: 'to', label: 'job', color: 'job' } }))
      .toMatchObject({ head: ['m', 'job', 'from', 'to'], rows: [['M1', 'J1', '2026-03-02', '2026-03-13']] });
  });

  it.each([
    ['chart.pie', [{ k: 'a', v: 1 }], ['k', 'v']],
    ['chart.funnel', [{ k: 'a', v: 1 }], ['k', 'v']],
    ['chart.radar', [{ k: 'a', v: 1, w: 2 }], ['k', 'v', 'w']],
    ['chart.heatmap', [{ k: 'a', j: 'b', v: 1 }], ['k', 'j', 'v']],
    ['chart.waterfall', [{ k: 'a', v: 1 }], ['k', 'v']],
    ['chart.area', [{ k: 'a', v: 1 }], ['k', 'v']],
    ['chart.box', [{ k: 'a', min: 1, q1: 2, median: 3, q3: 4, max: 5 }], ['k', 'min', 'q1', 'median', 'q3', 'max']],
  ])('%s lists the fields it draws, found in the data when no mapping names them', (widget, data, head) => {
    expect(table({ widget, data })).toMatchObject({ head, rows: [Object.values(data[0]!).map(String)] });
  });

  it('mapping.columns names the columns; without data there is no table', () => {
    expect(table({ widget: 'chart.pie', data: [{ k: 'a', v: 0.25, note: 'n' }], mapping: { label: 'k', value: 'v', columns: [{ field: 'note', label: 'Note' }, { field: 'v', format: '0%' }] } }))
      .toMatchObject({ head: ['Note', 'v'], rows: [['n', '25%']] });
    for (const data of [[], undefined, {}]) expect(table({ widget: 'chart.bar', data })).toBeNull();
  });
});
