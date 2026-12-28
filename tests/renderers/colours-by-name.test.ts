// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { toEChartsOption } from '../../src/renderers/echarts-adapter.js';
import { checkSpec } from '../../src/core/check-spec.js';
import type { UWidgetSpec } from '../../src/core/types.js';

type Mark = { name?: string; value?: unknown; itemStyle?: { color?: string } };
type Series = Mark & { data: (Mark | number)[] };
const draw = (spec: object) => toEChartsOption(spec as UWidgetSpec) as { series: Series[]; color?: unknown };
const colourOf = (marks: (Mark | number)[]) => Object.fromEntries((marks as Mark[]).map((s) => [s.name, s.itemStyle?.color]));

const colors = { done: '#16a34a', working: '#2563eb' };
const gantt = (states: string[]) => ({
  widget: 'chart.gantt', data: states.map((state, i) => ({ machine: `M${i}`, start: i, end: i + 1, state })),
  mapping: { y: 'machine', start: 'start', end: 'end', color: 'state' }, options: { colors },
});

describe('options.colors by name', () => {
  it('a group has its own colour whichever groups the data has, and in whatever order', () => {
    expect(colourOf(draw(gantt(['done', 'working'])).series)).toEqual(colors);
    expect(colourOf(draw(gantt(['working', 'done'])).series)).toEqual(colors);
    expect(colourOf(draw(gantt(['working'])).series)).toEqual({ working: '#2563eb' });
  });

  it('a group that is not listed is left to the palette, and so is a tone nobody has read from a theme', () => {
    const { series, color } = draw({ ...gantt(['toString', 'waiting', 'done']), options: { colors: { done: 'ok' } } });
    expect(colourOf(series)).toEqual({ toString: undefined, waiting: undefined, done: undefined });
    expect(color).toBeUndefined();
  });

  it('colours the groups of a scatter, the slices of a pie, the stages of a funnel and the areas of a treemap', () => {
    const rows = [{ state: 'working', n: 3, m: 1 }, { state: 'done', n: 5, m: 2 }];
    expect(colourOf(draw({ widget: 'chart.scatter', data: rows, mapping: { x: 'n', y: 'm', color: 'state' }, options: { colors } }).series)).toEqual(colors);
    for (const widget of ['chart.pie', 'chart.funnel']) expect(colourOf(draw({ widget, data: rows, options: { colors } }).series[0]!.data), widget).toEqual(colors);
    expect(colourOf(draw({ widget: 'chart.treemap', data: [{ name: 'done', value: 2 }, { name: 'working', value: 1 }], options: { colors } }).series[0]!.data)).toEqual(colors);
  });

  it('colours a chart of several measures by measure; a colour in options.series is nearer', () => {
    const spec = { widget: 'chart.bar', data: [{ day: 'Mon', done: 3, working: 1 }], mapping: { x: 'day', y: ['done', 'working'] } };
    expect(colourOf(draw({ ...spec, options: { colors } }).series)).toEqual(colors);
    expect(colourOf(draw({ ...spec, options: { colors, series: [{ color: '#000000' }] } }).series)).toEqual({ done: '#000000', working: '#2563eb' });
  });

  it.each([['upright', {}], ['horizontal', { horizontal: true }]])('colours the bars of one measure by category, %s — a conditional style is nearer', (_, more) => {
    const spec = { widget: 'chart.bar', data: [{ state: 'waiting', n: 9 }, { state: 'done', n: 5 }, { state: 'working', n: 3 }], mapping: { x: 'state', y: 'n' } };
    expect(draw({ ...spec, options: { colors, ...more } }).series[0]!.data).toEqual([9, { value: 5, itemStyle: { color: '#16a34a' } }, { value: 3, itemStyle: { color: '#2563eb' } }]);
    const marked = draw({ ...spec, options: { colors, ...more, conditionalStyles: [{ field: 'n', above: 4, color: '#dc2626' }] } }).series[0]!.data as Mark[];
    expect(marked[1]!.itemStyle!.color).toBe('#dc2626');
  });

  it('checkSpec takes a list or an object of names, and says what else it is', () => {
    const warnings = (value: unknown) => checkSpec({ widget: 'chart.pie', data: [{ a: 'x', b: 1 }], options: { colors: value } }).warnings;
    expect(warnings(['#111111'])).toEqual([]);
    expect(warnings({ x: 'ok' })).toEqual([]);
    expect(warnings({ x: 3 })).toHaveLength(1);
    expect(warnings('#111111')).toHaveLength(1);
  });
});
