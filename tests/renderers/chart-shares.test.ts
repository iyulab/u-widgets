import { describe, it, expect } from 'vitest';
import { toEChartsOption } from '../../src/renderers/echarts-adapter.js';
import { renderToSvgString } from '../../src/static.js';

const data = [{ n: 'Alpha', v: 5 }, { n: 'Beta', v: -3 }, { n: 'Gamma', v: 4 }];

describe.each(['chart.pie', 'chart.funnel'])('%s with a value below zero', (widget) => {
  const spec = { widget, data, mapping: { label: 'n', value: 'v' } };

  it('draws the rest, each with its row in the data', () => {
    const [series] = toEChartsOption(spec).series as { data: { name: string; rowIndex: number }[] }[];
    expect(series!.data.map(({ name, rowIndex }) => [name, rowIndex])).toEqual([['Alpha', 0], ['Gamma', 2]]);
  });

  it('does not name it in the legend, and still says its value in the description', () => {
    const svg = renderToSvgString(spec, { width: 600, height: 400 });
    const [, described, drawn] = /<desc[^>]*>(.*?)<\/desc>(.*)/s.exec(svg)!;
    expect(described).toContain('Beta');
    expect(drawn).toContain('Gamma');
    expect(drawn).not.toContain('Beta');
  });
});
