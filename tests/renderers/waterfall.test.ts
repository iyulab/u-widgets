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
    expect(draw().series[0].markLine).toBeUndefined();
    const lines = draw({ connectors: true }).series[0].markLine.data as Obj[][];
    expect(lines.map(([from, to]) => [from.coord, to.coord])).toEqual([
      [[0, 500], [1, 500]], [[1, -120], [2, -120]], [[2, -70], [3, -70]], [[3, 30], [4, 30]],
    ]);
  });

  it('connectors leave no room for a label they do not have', () => {
    expect(draw({ connectors: true }).grid).toEqual(draw().grid);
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

  it('the tooltip names the bar and its value, not the stack, and escapes the name', () => {
    const { formatter } = draw({}, [{ step: '<b>A</b>', amount: 5 }]).tooltip;
    expect(formatter([{ dataIndex: 0 }, { dataIndex: 0 }])).toBe('&lt;b&gt;A&lt;/b&gt;<br/><b>+5</b>');
  });
});
