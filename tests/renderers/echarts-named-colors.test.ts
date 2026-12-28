import { describe, it, expect } from 'vitest';
import { toEChartsOption, stackTotals } from '../../src/renderers/echarts-adapter.js';
import type { UWidgetSpec } from '../../src/core/types.js';

type Mark = { name?: string; itemStyle?: { color?: string }; lineStyle?: { color?: string }; data?: unknown[]; children?: Mark[] };
const option = (spec: Record<string, unknown>) => toEChartsOption(spec as unknown as UWidgetSpec);
const series = (spec: Record<string, unknown>) => option(spec).series as Mark[];
const colorOf = (mark: unknown) => (mark as Mark)?.itemStyle?.color;

const colors = { Done: '#00aa00', Late: '#cc0000' };
const wide = [{ day: 'Mon', Done: 3, Late: 1, Open: 2 }, { day: 'Tue', Done: 4, Late: 0, Open: 5 }];
const long = [{ state: 'Late', n: 2, x: 1 }, { state: 'Open', n: 3, x: 2 }, { state: 'Done', n: 5, x: 3 }];

describe('options.colors by value', () => {
  it('colours a series by its field, and leaves the others to the palette', () => {
    for (const widget of ['chart.bar', 'chart.line', 'chart.area']) {
      const drawn = series({ widget, data: wide, mapping: { x: 'day', y: ['Done', 'Late', 'Open'] }, options: { colors } });
      expect(drawn.map(colorOf)).toEqual(['#00aa00', '#cc0000', undefined]);
      expect(drawn[0]!.lineStyle?.color).toBe('#00aa00');
    }
    expect(option({ widget: 'chart.bar', data: wide, mapping: { x: 'day', y: ['Done'] }, options: { colors } }).color).toBeUndefined();
  });

  it('finds a series by the label it was given, and its own colour wins', () => {
    const drawn = series({
      widget: 'chart.line', data: [{ day: 'Mon', a: 1, b: 2 }], mapping: { x: 'day', y: ['a', 'b'] },
      options: { colors, series: [{ label: 'Late' }, { label: 'Done', color: '#123456' }] },
    });
    expect(drawn.map(colorOf)).toEqual(['#cc0000', '#123456']);
  });

  it('colours each bar of one series by its category', () => {
    const [bar] = series({ widget: 'chart.bar', data: long, mapping: { x: 'state', y: 'n' }, options: { colors } });
    expect(bar!.data!.map(colorOf)).toEqual(['#cc0000', undefined, '#00aa00']);
  });

  it('colours slices, stages, nodes, groups and a radar by name', () => {
    for (const widget of ['chart.pie', 'chart.funnel']) {
      expect(series({ widget, data: long, mapping: { label: 'state', value: 'n' }, options: { colors } })[0]!.data!.map(colorOf)).toEqual(['#cc0000', undefined, '#00aa00']);
    }
    const [tree] = series({ widget: 'chart.treemap', data: [{ name: 'All', children: [{ name: 'Late', value: 1 }] }], options: { colors } });
    expect(colorOf((tree!.data![0] as Mark).children![0])).toBe('#cc0000');
    expect(series({ widget: 'chart.scatter', data: long, mapping: { x: 'x', y: 'n', color: 'state' }, options: { colors } }).map(colorOf)).toEqual(['#cc0000', undefined, '#00aa00']);
    const jobs = [{ m: 'A', s: 1, e: 2, state: 'Late' }, { m: 'A', s: 2, e: 3, state: 'Open' }];
    expect(series({ widget: 'chart.gantt', data: jobs, mapping: { y: 'm', start: 's', end: 'e', color: 'state' }, options: { colors } }).map(colorOf)).toEqual(['#cc0000', undefined]);
    expect(series({ widget: 'chart.radar', data: wide, mapping: { axis: 'day', y: ['Done', 'Open'] }, options: { colors } })[0]!.data!.map(colorOf)).toEqual(['#00aa00', undefined]);
  });

  it('colours the rises, falls and totals of a waterfall', () => {
    const drawn = series({
      widget: 'chart.waterfall', data: [{ k: 'a', v: 3 }, { k: 'b', v: -1 }, { k: 'c', v: 2, t: true }], mapping: { x: 'k', y: 'v', total: 't' },
      options: { colors: { Negative: '#cc0000', Total: '#111111' } },
    });
    expect(drawn.slice(1).map((s) => [s.name, colorOf(s)])).toEqual([['Positive', undefined], ['Negative', '#cc0000'], ['Total', '#111111']]);
  });

  it('NEGATIVE: a value named like an object method has no colour', () => {
    expect(colorOf(series({ widget: 'chart.pie', data: [{ s: 'toString', n: 1 }], mapping: { label: 's', value: 'n' }, options: { colors } })[0]!.data![0])).toBeUndefined();
  });
});

describe('showLabel "total"', () => {
  const draw = (data: unknown[], options: Record<string, unknown> = {}) =>
    option({ widget: 'chart.bar', data, mapping: { x: 'day', y: ['a', 'b'] }, options: { stack: true, showLabel: 'total', locale: 'en-US', ...options } });
  type End = { id?: string; name?: string; label?: { position: string; formatter: (p: { data: unknown }) => string }; data: unknown[] };
  const written = (o: Record<string, unknown>) => (o.series as End[]).filter((s) => s.id).map((s) => s.data.map((d) => s.label!.formatter({ data: d })));

  it('writes the sum of each stack, over it or under one below zero, in the value format and unit', () => {
    const o = draw([{ day: 'Mon', a: 1000, b: 234.5 }, { day: 'Tue', a: -2, b: -3 }, { day: 'Wed', a: null, b: null }], { yFormat: 'number:1', unit: 'kg' });
    expect(written(o)).toEqual([['1,234.5\u00a0kg', '', ''], ['', '-5.0\u00a0kg', '']]);
    expect((o.series as End[]).slice(2).map((s) => s.label!.position)).toEqual(['top', 'bottom']);
    expect((o.series as End[]).slice(0, 2).every((s) => s.label === undefined)).toBe(true);
    expect((o.legend as { data: string[] }).data).toEqual(['a', 'b']);
  });

  it('has no floating-point tail', () => {
    expect(written(draw([{ day: 'Mon', a: 0.1, b: 0.2 }]))[0]).toEqual(['0.3']);
  });

  it('counts again without a series that is off', () => {
    const totals = stackTotals(draw([{ day: 'Mon', a: 5, b: 7 }]), (name) => name !== 'b')!;
    expect(totals[0]!.data).toEqual([{ value: 0, total: 5 }]);
    expect(stackTotals(draw([{ day: 'Mon', a: 5, b: 7 }], { showLabel: true }))).toBeUndefined();
  });

  it('on bars that are not stacked writes each value', () => {
    const o = draw([{ day: 'Mon', a: 5, b: 7 }], { stack: false });
    expect((o.series as End[]).map((s) => s.label?.position)).toEqual(['top', 'top']);
  });
});
