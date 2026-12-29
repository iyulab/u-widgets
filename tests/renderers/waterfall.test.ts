// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { toEChartsOption } from '../../src/renderers/echarts-adapter.js';
import type { UWidgetSpec } from '../../src/core/types.js';

type Obj = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const P_AND_L = [
  { step: 'Revenue', amount: 500, sum: true, state: 'info' },
  { step: 'Cost', amount: -620 },
  { step: 'Subsidy', amount: 50 },
  { step: 'Refund', amount: 100 },
  { step: 'Result', amount: 30, sum: true, state: 'ok' },
];
const draw = (options: Obj = {}, data: Obj[] = P_AND_L, mapping: Obj = { x: 'step', y: 'amount', total: 'sum', tone: 'state' }): Obj =>
  toEChartsOption({ widget: 'chart.waterfall', data, mapping, options } as unknown as UWidgetSpec) as Obj;

/** Where a bar's parts end up, stacked as ECharts stacks them: values above zero on each other, values below zero on each other. */
function span(option: Obj, row: number): [number, number] {
  let up = 0;
  let down = 0;
  const parts: number[] = [];
  for (const s of option.series as Obj[]) {
    const cell = s.data[row];
    const value: number | null = cell && typeof cell === 'object' ? cell.value : cell;
    if (value === null || value === 0) continue;
    const from = value > 0 ? up : down;
    if (value > 0) up += value; else down += value;
    if (s.name !== 'Base') parts.push(from, from + value);
  }
  return [Math.min(...parts), Math.max(...parts)];
}

describe('chart.waterfall', () => {
  it('draws every bar between the levels before and after it, also across and below zero', () => {
    const option = draw();
    expect(P_AND_L.map((_, i) => span(option, i))).toEqual([[0, 500], [-120, 500], [-120, -70], [-70, 30], [0, 30]]);
  });

  it('draws a total below zero down from zero', () => {
    expect(span(draw({}, [{ step: 'Loss', amount: -40, sum: true }]), 0)).toEqual([-40, 0]);
  });

  it('the part under zero is in a series of the same name, so it has the same colour', () => {
    expect((draw().series as Obj[]).map((s) => s.name)).toEqual(['Base', 'Positive', 'Negative', 'Total', 'Positive', 'Negative']);
  });

  it('connectors run from each bar to the next at the level between them', () => {
    expect((draw().series as Obj[]).some((s) => s.name === 'Connectors')).toBe(false);
    const line = (draw({ connectors: true }).series as Obj[]).slice(-1)[0];
    expect(line.data).toEqual([[0, 500], [1, -120], [2, -70], [3, 30]]);
    // A band of 100 with its bar on the middle 80: the line fills the gap of 20 and no more.
    const api = { value: (d: number) => [1, -120][d], coord: ([x]: number[]) => [x * 100 + 50, 40], size: () => [100, 0], visual: () => 'red' };
    expect(line.renderItem({}, api).shape).toEqual({ x1: 190, y1: 40.5, x2: 210, y2: 40.5 });
  });

  it('connectors leave no room for a label they do not have', () => {
    expect(draw({ connectors: true }).grid).toEqual(draw().grid);
  });

  it('a name wider than its place wraps, every one is written, and many steps are left to the axis', () => {
    const sized = (n: number) => toEChartsOption({
      widget: 'chart.waterfall', mapping: { x: 's', y: 'v' }, data: Array.from({ length: n }, (_, i) => ({ s: `Step ${i}`, v: 1 })),
    } as unknown as UWidgetSpec, { width: 390, height: 300 }) as Obj;
    const { interval, overflow, width } = sized(5).xAxis.axisLabel;
    expect([interval, overflow]).toEqual([0, 'break']);
    expect(width).toBeGreaterThan(50);
    expect(width).toBeLessThan(78);
    expect(sized(20).xAxis.axisLabel?.interval).toBeUndefined();
  });

  it('valueAxis: false hides the axis and keeps room for a value over the highest bar', () => {
    const hidden = draw({ valueAxis: false, showLabel: true });
    expect([hidden.yAxis.show, hidden.yAxis.splitLine.show]).toEqual([false, false]);
    expect(hidden.grid.top).toBeGreaterThan(draw({ showLabel: true }).grid.top);
  });

  it('writes a value of −0 as 0', () => {
    const option = draw({ showLabel: true }, [{ step: 'A', amount: -0 }]);
    expect((option.series as Obj[])[1].label.formatter({ dataIndex: 0 })).toBe('0');
  });

  it('showLabel writes each value once, a change with its sign, in the value format, unit and locale', () => {
    const option = draw({ showLabel: true, yFormat: 'number:1', unit: 'M', locale: 'de' });
    const seen: string[] = [];
    for (const s of option.series as Obj[]) {
      s.data.forEach((cell: unknown, dataIndex: number) => {
        if (cell !== null && s.label) seen[dataIndex] = (seen[dataIndex] ?? '') + s.label.formatter({ dataIndex });
      });
    }
    expect(seen).toEqual(['500,0\u00a0M', '-620,0\u00a0M', '+50,0\u00a0M', '+100,0\u00a0M', '30,0\u00a0M']);
  });

  it('a row\'s tone is its bar\'s colour; a row without one keeps the series colour', () => {
    const total = (draw().series as Obj[]).find((s) => s.name === 'Total')!;
    expect(total.data[0].itemStyle.color).toBe('var(--u-widget-tone-info)');
    expect(total.data[4].itemStyle.color).toBe('var(--u-widget-tone-ok)');
    expect((draw().series as Obj[])[2].data[1]).toBe(500);
  });

  it('options.colors is increase, decrease, total', () => {
    const colorOf = (option: Obj, name: string) => (option.series as Obj[]).find((s) => s.name === name)!.itemStyle?.color;
    const two = draw({ colors: ['green', 'red'] });
    expect(['Positive', 'Negative', 'Total'].map((k) => colorOf(two, k))).toEqual(['green', 'red', '#607d8b']);
    expect(colorOf(draw({ colors: ['green', 'red', 'grey'] }), 'Total')).toBe('grey');
    expect(colorOf(draw(), 'Positive')).toBeUndefined();
  });

  it('the tooltip names the bar and its value, not the stack, and escapes the name', () => {
    const { formatter } = draw({}, [{ step: '<b>A</b>', amount: 5 }]).tooltip;
    expect(formatter([{ dataIndex: 0 }, { dataIndex: 0 }])).toBe('&lt;b&gt;A&lt;/b&gt;<br/><b>+5</b>');
  });
});
