import { describe, it, expect } from 'vitest';
import { readCategories } from '../../src/renderers/chart-categories.js';
import { chartTable } from '../../src/renderers/chart-table.js';
import { applyChartTheme, withToneColors, type ChartTheme } from '../../src/renderers/chart-theme.js';
import { toEChartsOption } from '../../src/renderers/echarts-adapter.js';
import type { UWidgetSpec } from '../../src/core/types.js';

const steps: UWidgetSpec = {
  widget: 'chart.waterfall',
  data: [{ n: 'Revenue', v: 900 }, { n: 'Costs', v: -400 }],
  mapping: { x: 'n', y: 'v' },
};

describe('chart options that meet', () => {
  it("a waterfall's colours by name stand over the page's step colours, a tone among them", () => {
    const tokens: Record<string, string> = {
      '--u-widget-tone-warn': '#b45309',
      '--u-widget-chart-increase': '#00aa00',
      '--u-widget-chart-decrease': '#aa0000',
    };
    const theme: ChartTheme = { token: (name) => tokens[name] ?? '', fontPx: () => 0 };
    const spec = withToneColors({ ...steps, options: { colors: { Negative: 'warn' } } }, theme);
    const option = toEChartsOption(spec);
    applyChartTheme(spec, option, theme, { parse: () => undefined, lum: () => 1, modifyAlpha: () => undefined });
    const color = (name: string) => (option.series as { name: string; itemStyle?: { color?: string } }[]).find((s) => s.name === name)?.itemStyle?.color;
    expect([color('Positive'), color('Negative')]).toEqual(['#00aa00', '#b45309']);
  });

  it("a waterfall's table writes its values as the chart does", () => {
    const table = chartTable({ ...steps, options: { yFormat: 'number:1', unit: 'kg' } }, { count: 'Count', range: 'Range' });
    expect(table?.rows).toEqual([['Revenue', '900.0\u00a0kg'], ['Costs', '-400.0\u00a0kg']]);
  });

  it('a category of a stack with totals is named by its series alone', () => {
    const option = toEChartsOption({
      widget: 'chart.bar', data: [{ x: 'A', a: 1, b: 2 }], mapping: { x: 'x', y: ['a', 'b'] }, options: { stack: true, showLabel: 'total' },
    });
    expect(readCategories(option, 'no value')?.items[0].text).toBe('A, a 1, b 2');
  });
});
