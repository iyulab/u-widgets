import { describe, it, expect } from 'vitest';
import { toEChartsOption } from '../../src/renderers/echarts-adapter.js';

type Obj = Record<string, any>;
const line = (options: Obj, x = 'value') => toEChartsOption({
  widget: 'chart.line', data: [{ x: 900, y: 1 }, { x: 1050, y: 2.5 }], mapping: { x: 'x', y: 'y' },
  options: { xAxisType: x, locale: 'de', ...options },
} as never) as Obj;
const header = (option: Obj, value: number) => option.xAxis.axisPointer.label.formatter({ value });
const said = (option: Obj, i = 0) => option.series[0].markLine.data[i].label.formatter;

describe('the tooltip header over a numeric x axis', () => {
  it('is in the locale, a long fraction short', () => {
    const option = line({});
    expect([1050, 480000, 132.48291, 0.15, 1234.5, 0, -0.012345].map((v) => header(option, v)))
      .toEqual(['1.050', '480.000', '132,5', '0,15', '1.234,5', '0', '-0,01235']);
  });

  it('follows the axis format, and a formatter the passthrough gives wins', () => {
    expect(header(line({ xFormat: 'number:2' }), 1050)).toBe(line({ xFormat: 'number:2' }).xAxis.axisLabel.formatter(1050));
    expect(header(line({ echarts: { xAxis: { axisLabel: { formatter: '{value} h' } } } }), 2.5)).toBe('2,5 h');
    const own = () => 'own';
    expect(line({ echarts: { xAxis: { axisPointer: { label: { formatter: own } } } } }).xAxis.axisPointer.label.formatter).toBe(own);
  });

  it('NEGATIVE — a category axis is left alone', () => {
    expect(line({}, 'category').xAxis.axisPointer).toBeUndefined();
  });
});

describe('a reference line without a label', () => {
  it('writes its value as its axis does', () => {
    expect(said(line({ referenceLines: [{ axis: 'y', value: 5.76 }] }))).toBe('5,76');
    expect(said(line({ unit: 'kW', referenceLines: [{ axis: 'y', value: 1500 }] }))).toBe('1.500\u00a0kW');
    expect(said(line({ referenceLines: [{ axis: 'x', value: 1000.5 }] }))).toBe('1.000,5');
  });

  it('writes the value, not the bin, on a histogram', () => {
    const option = toEChartsOption({ widget: 'chart.histogram', data: [1, 2, 3, 4, 5, 6], options: { locale: 'de', referenceLines: [{ axis: 'x', value: 2.5 }] } } as never) as Obj;
    expect(said(option)).toBe('2,5');
  });

  it('NEGATIVE — a label is kept, and a line at a category says what the chart engine says', () => {
    expect(said(line({ referenceLines: [{ axis: 'y', value: 2, label: 'Limit' }] }))).toBe('Limit');
    expect(said(line({ referenceLines: [{ axis: 'x', value: '900' }] }, 'category'))).toBeUndefined();
  });
});
