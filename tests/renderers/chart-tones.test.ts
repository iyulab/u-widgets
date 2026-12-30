// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { toEChartsOption } from '../../src/renderers/echarts-adapter.js';
import { validate } from '../../src/core/schema.js';
import type { UWidgetSpec } from '../../src/core/types.js';

type Series = Record<string, any>;
const ROWS = [{ at: 'A', v: 9, w: 1, g: 'p', s: 'ok' }, { at: 'B', v: 4, w: 2, g: 'q', s: 'alarm' }, { at: 'C', v: 6, w: 3, g: 'p' }];
const spec = (widget: string, over: Record<string, unknown> = {}) =>
  ({ widget, data: ROWS, mapping: { x: 'at', y: 'v', tone: 's' }, ...over }) as unknown as UWidgetSpec;
const series = (widget: string, over?: Record<string, unknown>) => (toEChartsOption(spec(widget, over)) as { series: Series[] }).series;
const colors = (s: Series) => s.data.map((d: any) => d?.itemStyle?.color);
const OK = 'var(--u-widget-tone-ok)', ALARM = 'var(--u-widget-tone-alarm)';

describe('mapping.tone on a chart of one series', () => {
  it.each(['chart.bar', 'chart.line', 'chart.area'])('colours the marks of a %s, and leaves a row without a tone', (widget) => {
    const [s] = series(widget);
    expect(colors(s!)).toEqual([OK, ALARM, undefined]);
    expect(s!.data.map((d: any) => d?.value ?? d)).toEqual([9, 4, 6]);
    expect(s!.itemStyle).toBeUndefined();
    expect(s!.lineStyle).toBeUndefined();
  });

  it('colours the points of a scatter, faded ones too', () => {
    const mapping = { x: 'w', y: 'v', tone: 's' };
    expect(colors(series('chart.scatter', { mapping })[0]!)).toEqual([OK, ALARM, undefined]);
    const [first] = series('chart.scatter', { mapping: { ...mapping, opacity: 'v' } })[0]!.data;
    expect(first.itemStyle).toEqual({ color: OK, opacity: 1 });
  });

  it('wins over the colours of the chart; a rule that matches the row wins over it', () => {
    expect(colors(series('chart.bar', { options: { colors: { A: '#111111', C: '#333333' } } })[0]!)).toEqual([OK, ALARM, '#333333']);
    expect(colors(series('chart.bar', { options: { conditionalStyles: [{ field: 'v', below: 5, color: '#222222' }] } })[0]!)).toEqual([OK, '#222222', undefined]);
  });

  it('is not drawn where a colour says which series a mark is in, and the check says so', () => {
    for (const mapping of [{ x: 'at', y: ['v', 'w'], tone: 's' }, { x: 'at', y: 'v', color: 'g', tone: 's' }]) {
      for (const s of series('chart.bar', { mapping })) expect(colors(s).filter(Boolean)).toEqual([]);
      expect(validate(spec('chart.bar', { mapping })).warnings.join()).toContain('mapping.tone');
    }
    const mapping = { x: 'w', y: 'v', color: 'g', tone: 's' };
    for (const s of series('chart.scatter', { mapping })) expect(colors(s).filter(Boolean)).toEqual([]);
    expect(validate(spec('chart.scatter', { mapping })).warnings.join()).toContain('mapping.tone');
    expect(validate(spec('chart.bar')).warnings).toEqual([]);
  });

  describe('a line of more points than have room for a dot', () => {
    const data = Array.from({ length: 40 }, (_, i) => ({ at: `t${i}`, v: i, s: i === 20 ? 'warn' : 'ok' }));
    it('marks the ones that ask for attention', () => {
      const [s] = series('chart.line', { data });
      expect(s!.showSymbol).toBeUndefined();
      expect(s!.showAllSymbol).toBe(true);
      expect(s!.data.flatMap((d: any, i: number) => (d.symbol === 'none' ? [] : [i]))).toEqual([20]);
    });
    it('draws every point where the series names a symbol, and none where no row has a tone', () => {
      expect(series('chart.line', { data, options: { series: [{ symbol: 'circle' }] } })[0]!.data.every((d: any) => d.symbol === undefined)).toBe(true);
      const plain = series('chart.line', { data: data.map(({ s: _s, ...row }) => row) })[0]!;
      expect(plain.showSymbol).toBe(false);
      expect(plain.data[0]).toBe(0);
    });
  });
});
