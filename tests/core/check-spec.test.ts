// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { checkSpec } from '../../src/core/check-spec.js';
import { setMediaOrigins } from '../../src/core/media.js';
import { help } from '../../src/core/catalog.js';
import { getWidgetOptions } from '../../src/core/widget-meta.js';
import { specErrorMessage } from '../../src/core/schema.js';
import type { WidgetDetail } from '../../src/core/catalog.js';

describe('checkSpec', () => {
  it('takes every example the catalog gives, with nothing to warn about', () => {
    for (const { widget } of help()) {
      for (const { label, spec } of (help(widget) as WidgetDetail).examples ?? []) {
        expect(checkSpec(spec), `${widget} — ${label}`).toMatchObject({ valid: true, warnings: [] });
      }
    }
  });

  it('refuses a widget the library does not have, and names the near spelling', () => {
    const result = checkSpec({ widget: 'lst', data: [] });
    expect(result.valid).toBe(false);
    expect(result.issues).toEqual([{ code: 'widget-unknown', params: { widget: 'lst' }, path: [] }]);
    expect(result.errors).toEqual([specErrorMessage(result.issues[0])]);
    expect(result.warnings).toEqual(['did you mean "list"?']);
    expect(checkSpec({ widget: 'chart.bars' }).warnings).toEqual(['did you mean "chart.bar"?']);
  });

  it('warns of a key no widget reads, naming the keys a spec takes', () => {
    const { valid, warnings } = checkSpec({ widget: 'list', data: [{ a: 1 }], rows: [1] });
    expect(valid).toBe(true);
    expect(warnings).toEqual([expect.stringMatching(/^"rows" is not read by any widget — a spec takes id, title, .*data, mapping/)]);
  });

  it('takes a frame for any widget, as every widget reads it — and warns of a word that is not one', () => {
    const base = { widget: 'header', data: { title: 'Plant' } };
    expect(checkSpec({ ...base, options: { frame: 'block' } }).warnings).toEqual([]);
    expect(checkSpec({ ...base, options: { frame: 'none' } }).warnings).toEqual([]);
    expect(checkSpec({ widget: 'chart.line', data: [{ x: 1, y: 2 }], options: { frame: 'double' } }).warnings).toEqual([]);
    expect(checkSpec({ widget: 'chart.line', data: [{ x: 1, y: 2 }], options: { frame: 'card', compact: true } }).warnings).toEqual([]);
    expect(checkSpec({ widget: 'chart.line', data: [{ x: 1, y: 2 }], options: { compact: 'yes' } }).warnings).toEqual([expect.stringContaining('options.compact')]);
    expect(checkSpec({ ...base, options: { frame: 'frilly' } }).warnings).toEqual([expect.stringContaining('options.frame "frilly" is not a frame — card, glass, flat, glow')]);
    // other options a widget does not have still warn
    expect(checkSpec({ ...base, options: { frame: 'card', bogus: 1 } }).warnings).toEqual([expect.stringContaining('options.bogus is not an option of header')]);
  });

  it('says to move an option of the widget written at the top level into options', () => {
    const { warnings } = checkSpec({ widget: 'list', data: [{ a: 1 }], compact: true });
    expect(warnings).toEqual(['"compact" is an option of list — put it in options: { "compact": … }']);
  });

  it('warns of an option the widget does not have, and of an option value of the wrong type', () => {
    expect(checkSpec({ widget: 'list', data: [], options: { compact: 'yes', dense: true } }).warnings).toEqual([
      'options.compact should be a boolean, not "yes"',
      'options.dense is not an option of list — it takes compact, layout, maxItems, empty',
    ]);
    expect(checkSpec({ widget: 'gauge', data: { value: 3 }, options: { max: '100' } }).warnings).toEqual(['options.max should be a number, not "100"']);
    expect(checkSpec({ widget: 'metric', data: { value: 3 }, options: { unit: 'kW' } }).warnings).toEqual(['options.unit is not an option of metric — it takes format']);
  });

  it('takes the options each chart draws — an area chart its reference lines, as a line chart does', () => {
    const referenceLines = [{ axis: 'y', value: 5 }];
    for (const widget of ['chart.line', 'chart.area', 'chart.bar'])
      expect(checkSpec({ widget, data: [{ x: 'a', y: 1 }], options: { referenceLines } }).warnings, widget).toEqual([]);
  });

  it('takes the raw ECharts option on every chart, as documented', () => {
    for (const widget of ['chart.bar', 'chart.funnel', 'chart.gantt'])
      expect(checkSpec({ widget, data: [], options: { echarts: { xAxis: { axisLabel: { interval: 0 } } } } }).warnings, widget).toEqual([]);
  });

  it('names a field a reference line or a series does not have, and a value of the wrong kind', () => {
    const warnings = checkSpec({
      widget: 'chart.bar',
      data: [{ x: 'a', y: 1 }],
      options: {
        referenceLines: [{ value: 30, label: 'Target', lineStyle: 'dashed' }, { axis: 'z', value: 1, style: 'dashed' }],
        series: [{ label: 'mph', lineStyle: 'dash' }, { lineStyle: { type: 'dashed' } }],
      },
    }).warnings;
    expect(warnings).toEqual([
      'options.referenceLines[0].lineStyle is not a field of a reference line — it takes axis, value, to, label, color, style',
      'options.referenceLines[1].axis should be one of "x", "y", not "z"',
      'options.series[0].lineStyle should be one of "solid", "dashed", "dotted", not "dash"',
    ]);
  });

  it('names what a chart option that is a list of settings takes — a list, and the fields each item has', () => {
    const warn = (options: Record<string, unknown>) => checkSpec({ widget: 'chart.line', data: [{ x: 'a', y: 1 }], options }).warnings;
    // the ECharts shape a reference line is often written in: none of its words are the ones a reference line takes
    expect(warn({ referenceLines: [{ type: 'line', yAxis: 20, lineStyle: { type: 'dashed' }, label: { formatter: '20' } }] })).toEqual([
      'options.referenceLines[0].type is not a field of a reference line — it takes axis, value, to, label, color, style',
      'options.referenceLines[0].yAxis is not a field of a reference line — it takes axis, value, to, label, color, style',
      'options.referenceLines[0].lineStyle is not a field of a reference line — it takes axis, value, to, label, color, style',
      'options.referenceLines[0].label should be a string, not {"formatter":"20"}',
    ]);
    // an object where the list goes: the chart calls a list's method on it and draws nothing
    expect(warn({ referenceLines: { y: [{ value: 20 }] } })).toEqual(['options.referenceLines should be a list of objects, not {"y":[{"value":20}]}']);
    expect(warn({ series: 'x' })).toEqual(['options.series should be a list of objects, not "x"']);
    // what a reference line takes is taken, a series' lineStyle is a word or an ECharts lineStyle object
    expect(warn({ referenceLines: [{ value: 20, label: 'Target', axis: 'y', color: '#c00', style: 'dashed' }, { value: '2026-04-06', axis: 'x' }] })).toEqual([]);
    expect(warn({ series: [{ lineStyle: 'dotted' }, { lineStyle: { type: 'dashed' }, yAxisIndex: 1 }] })).toEqual([]);
  });

  it('says the fields of a list option in the metadata the catalog and the tools read', () => {
    const referenceLines = getWidgetOptions('chart.line').find((o) => o.key === 'referenceLines')!;
    expect(referenceLines.type).toBe('object[]');
    expect(Object.keys(referenceLines.items ?? {})).toEqual(['axis', 'value', 'to', 'label', 'color', 'style']);
    expect(referenceLines.items!.axis!.enum).toEqual(['x', 'y']);
    // the description a model reads says the shape of an item, as the other list options' do
    expect(referenceLines.desc).toContain('{value, axis?');
    expect(getWidgetOptions('chart.line').find((o) => o.key === 'series')!.items).toHaveProperty('lineStyle');
    // an option that is not a list of settings carries none
    expect(getWidgetOptions('chart.line').find((o) => o.key === 'smooth')!.items).toBeUndefined();
  });

  it('answers as validate does when the structure itself is wrong', () => {
    expect(checkSpec({ widget: 'gauge', data: [1] }).issues[0].code).toBe('data-not-object');
  });
});

describe('checkSpec — inside a compose', () => {
  const compose = (...children: object[]) => checkSpec({ widget: 'compose', children });
  const rows = [{ m: 'Jan', v: 1 }];

  it('an unknown child is an error, named by its place', () => {
    const checked = compose({ widget: 'metric', data: { value: 1 } }, { widget: 'chart.lin', data: rows });
    expect(checked.valid).toBe(false);
    expect(checked.issues).toEqual([{ code: 'widget-unknown', params: { widget: 'chart.lin' }, path: ['children[1]'] }]);
    expect(checked.warnings.join()).toMatch(/children\[1\]: did you mean .*"chart\.line"/);
  });

  it('options, keys and types of a child are warnings, two levels down as well', () => {
    const inner = { widget: 'compose', children: [{ widget: 'chart.bar', data: rows, horizontal: true, options: { nope: 1, legend: 'yes' } }] };
    const { valid, warnings } = compose(inner);
    expect(valid).toBe(true);
    expect(warnings).toHaveLength(3);
    for (const w of warnings) expect(w).toMatch(/^children\[0\]: children\[0\]: /);
  });

  it('says nothing about sound children', () => {
    expect(compose({ widget: 'chart.bar', data: rows, options: { legend: false } }, { widget: 'metric', data: { value: 1 } }).warnings).toEqual([]);
  });

  it('a media URL a child may not load is named', () => {
    setMediaOrigins(['https://media.example']);
    try {
      expect(compose({ widget: 'image', data: { src: 'https://other.example/a.png', alt: 'a' } }).warnings.join()).toMatch(/^children\[0\]: data\.src is outside/);
    } finally {
      setMediaOrigins(null);
    }
  });

  it('a chart with an empty list is a warning, unless ECharts\' own option draws it', () => {
    expect(checkSpec({ widget: 'chart.line', data: [] }).warnings.join()).toMatch(/data is empty/);
    expect(checkSpec({ widget: 'chart.line', data: [], options: { echarts: { series: [] } } }).warnings).toEqual([]);
  });
});

describe('checkSpec — options that take a word or an object besides', () => {
  const warn = (widget: string, options: Record<string, unknown>) => checkSpec({ widget, data: [{ x: 'a', y: 1 }], options }).warnings;

  it('takes showLabel "total" on bars, and says what it takes otherwise', () => {
    expect(warn('chart.bar', { showLabel: 'total', stack: true })).toEqual([]);
    expect(warn('chart.bar', { showLabel: true })).toEqual([]);
    expect(warn('chart.bar', { showLabel: 'sum' })).toEqual(['options.showLabel should be true, false or "total", not "sum"']);
    expect(warn('chart.line', { showLabel: 'total' })).toEqual(['options.showLabel should be a boolean, not "total"']);
    expect(warn('chart.line', { step: 'middle' })).toEqual([]);
  });

  it('takes colors as a list or by value', () => {
    expect(warn('chart.bar', { colors: ['#111'] })).toEqual([]);
    expect(warn('chart.bar', { colors: { Late: '#111' } })).toEqual([]);
    expect(warn('chart.bar', { colors: { Late: 3 } })[0]).toContain('options.colors should be a list of strings, or an object of strings by value');
    expect(warn('chart.histogram', { colors: { Late: '#111' } })[0]).toContain('options.colors should be a list of strings');
  });
});

describe('checkSpec — a chart that would not show what the data says', () => {
  const warned = (spec: object) => checkSpec(spec).warnings;

  it('names a value below zero in a pie, a funnel and a treemap, mapped or guessed', () => {
    const data = [{ n: 'a', v: 5 }, { n: 'b', v: -3 }, { n: 'c', v: -1 }];
    for (const widget of ['chart.pie', 'chart.funnel']) {
      expect(warned({ widget, data, mapping: { label: 'n', value: 'v' } })).toEqual([expect.stringContaining('data[1].v -3 (and 1 more) is below zero')]);
      expect(warned({ widget, data })).toHaveLength(1);
      expect(warned({ widget, data: [{ n: 'a', v: 5 }, { n: 'b', v: 0 }] })).toEqual([]);
    }
    expect(warned({ widget: 'chart.bar', data })).toEqual([]);
    const tree = [{ name: 'A', value: 5 }, { name: 'B', children: [{ name: 'C', value: 2 }, { name: 'D', value: -3 }] }];
    expect(warned({ widget: 'chart.treemap', data: tree })).toEqual([expect.stringContaining('data[1].children[1].value -3 is below zero')]);
  });

  const line = (x: unknown[], options: object = {}, widget = 'chart.line') => warned({ widget, data: x.map((t, i) => ({ t, v: i })), mapping: { x: 't', y: 'v' }, options });

  it('says that uneven times are drawn evenly, and what places them', () => {
    const uneven = ['2026-01-01', '2026-01-02', '2026-06-01'];
    expect(line(uneven)).toEqual([expect.stringMatching(/"t" are unevenly spaced.*150 times.*xAxisType: "time"/)]);
    expect(line([...uneven].reverse(), { xAxisType: 'category' }, 'chart.area')).toHaveLength(1);
    expect(line(['2026-01-05T09:00:00', '2026-01-05T09:10:00', '2026-01-05T12:00:00'])).toHaveLength(1);
    // A bar stands for its date; nothing is read from the slope between two.
    expect(line(uneven, {}, 'chart.bar')).toEqual([]);
  });

  it('says nothing of months, working days, a missing reading, repeated times, or what is not a time', () => {
    for (const x of [
      ['2026-01-01', '2026-02-01', '2026-03-01', '2026-04-01'],
      ['2026-01-08', '2026-01-09', '2026-01-12', '2026-01-13'],
      ['2026-01-02T00:00:00', '2026-01-03T00:00:00', '2026-01-05T00:00:00'],
      ['2026-01-01', '2026-01-01', '2026-01-02', '2026-01-02', '2026-01-03'],
      ['2026-01-01', '2026-06-01'],
      ['Q1', 'Q2', 'Q3'],
    ]) expect(line(x), x.join()).toEqual([]);
  });

  it('names a point the axis has no place for', () => {
    expect(line(['2026-01-01', 'later'], { xAxisType: 'time' })).toEqual([expect.stringContaining('data[1].t "later" is not a time')]);
    expect(line(['2026-01-01', '2026-01-02'], { xAxisType: 'value' })).toEqual([expect.stringMatching(/data\[0\]\.t "2026-01-01" \(and 1 more\) is not a number.*"time" places dates/)]);
    expect(line([0, '62.5', 300], { xAxisType: 'value' })).toEqual([]);
    expect(line(['2026-01-01', '2026-01-02', '2026-06-01'], { xAxisType: 'time' })).toEqual([]);
  });

  it('refuses an x axis type it does not have', () => {
    expect(line(['a', 'b'], { xAxisType: 'tiem' })).toEqual([expect.stringContaining('options.xAxisType should be one of')]);
  });
});
