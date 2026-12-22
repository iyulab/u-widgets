import { describe, it, expect } from 'vitest';
import { toEChartsOption, fadeAreas } from '../../src/renderers/echarts-adapter';
import type { UWidgetSpec } from '../../src/core/types';

type Series = Record<string, unknown> & { markPoint?: { data: { coord: number[]; value: number }[]; label: { formatter: (p: { value: unknown }) => string } } };
const rows = (values: (number | null)[]) => values.map((v, i) => ({ t: `h${i}`, v, w: 10 }));
const series = (spec: Partial<UWidgetSpec>, i = 0) =>
  (toEChartsOption({ widget: 'chart.line', mapping: { x: 't', y: 'v' }, ...spec } as UWidgetSpec).series as Series[])[i];

describe('lastValue', () => {
  it('marks the newest point that has a value, written with the unit', () => {
    const s = series({ data: rows([3, 5, 1234, null]), options: { lastValue: true, unit: 'kW', locale: 'en' } });
    expect(s.markPoint!.data).toEqual([{ coord: [2, 1234], value: 1234 }]);
    expect(s.markPoint!.label.formatter({ value: 1234 })).toBe('1,234\u00a0kW');
  });
  it('sits at the drawn height of a stacked line, and still writes its own value', () => {
    const s = series({ data: rows([3, 5]), mapping: { x: 't', y: ['w', 'v'] }, options: { lastValue: true, stack: true } }, 1);
    expect(s.markPoint!.data).toEqual([{ coord: [1, 15], value: 5 }]);
  });
  it('NEGATIVE — draws nothing without the option, or without a value', () => {
    expect(series({ data: rows([3, 5]) }).markPoint).toBeUndefined();
    expect(series({ data: rows([null, null]), options: { lastValue: true } }).markPoint).toBeUndefined();
  });
});

describe('the dots of a long line', () => {
  const long = Array.from({ length: 24 }, (_, i) => i);
  it('are left out past sixteen points', () => {
    expect(series({ data: rows(long) }).showSymbol).toBe(false);
    expect(series({ data: rows(long.slice(0, 16)) }).showSymbol).toBeUndefined();
  });
  it('stay where the series names a symbol, or a point stands alone between gaps', () => {
    expect(series({ data: rows(long), options: { series: [{ symbol: 'rect' }] } }).showSymbol).toBeUndefined();
    expect(series({ data: rows([...long, null, 7, null]) }).showSymbol).toBeUndefined();
  });
});

describe('fadeAreas', () => {
  const alpha = (c: string, a: number) => (c === 'odd' ? undefined : `${c}/${a}`);
  const faded = (spec: Partial<UWidgetSpec>, color = 'blue') => {
    const option: Record<string, unknown> = { ...toEChartsOption({ widget: 'chart.area', mapping: { x: 't', y: 'v' }, ...spec } as UWidgetSpec), color: [color] };
    fadeAreas(option, alpha);
    return (option.series as Series[])[0].areaStyle as { color?: { colorStops: { color: string }[] } };
  };
  it("fades in the series' colour — its own, else the palette's", () => {
    expect(faded({ data: rows([1, 2]) }).color!.colorStops.map((s) => s.color)).toEqual(['blue/0.42', 'blue/0.03']);
    expect(faded({ data: rows([1, 2]), options: { series: [{ color: 'red' }] } }).color!.colorStops[0].color).toBe('red/0.42');
  });
  it('NEGATIVE — leaves a stacked area, one below zero, one with its own style and a colour it cannot read', () => {
    expect(faded({ data: rows([1, 2]), options: { stack: true } })).toEqual({});
    expect(faded({ data: rows([1, -2]) })).toEqual({});
    expect(faded({ data: rows([1, 2]), options: { echarts: { series: [{ areaStyle: { opacity: 0.2 } }] } } })).toEqual({ opacity: 0.2 });
    expect(faded({ data: rows([1, 2]) }, 'odd')).toEqual({});
  });
});
