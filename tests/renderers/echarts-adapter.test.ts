// @vitest-environment node
import { describe, it, expect, vi, afterEach } from 'vitest';
import { toEChartsOption } from '../../src/renderers/echarts-adapter.js';
import type { UWidgetSpec } from '../../src/core/types.js';

type Obj = Record<string, unknown>;
type ObjArray = Record<string, unknown>[];

function spec(overrides: Partial<UWidgetSpec>): UWidgetSpec {
  return { widget: 'chart.bar', ...overrides } as UWidgetSpec;
}

describe('toEChartsOption', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('chart.bar', () => {
    it('builds bar chart with auto-inferred mapping', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [
          { month: 'Jan', sales: 100 },
          { month: 'Feb', sales: 200 },
        ],
      }));
      expect((result.xAxis as Obj).data).toEqual(['Jan', 'Feb']);
      expect((result.series as ObjArray)[0].type).toBe('bar');
      expect((result.series as ObjArray)[0].data).toEqual([100, 200]);
    });

    it('uses explicit mapping', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [
          { name: 'A', count: 10, total: 50 },
          { name: 'B', count: 20, total: 100 },
        ],
        mapping: { x: 'name', y: ['count', 'total'] },
      }));
      const series = result.series as ObjArray;
      expect(series.length).toBe(2);
      expect(series[0].name).toBe('count');
      expect(series[1].name).toBe('total');
      expect(result.legend).toBeDefined();
    });

    it('supports stacked option', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ cat: 'A', v1: 10, v2: 20 }],
        mapping: { x: 'cat', y: ['v1', 'v2'] },
        options: { stack: true },
      }));
      const series = result.series as ObjArray;
      expect(series[0].stack).toBe('total');
      expect(series[1].stack).toBe('total');
    });
  });

  describe('chart.line', () => {
    it('builds line chart', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [
          { x: 'Mon', y: 10 },
          { x: 'Tue', y: 20 },
        ],
      }));
      expect((result.series as ObjArray)[0].type).toBe('line');
    });
  });

  describe('valueAxisZero', () => {
    const near = [{ t: 'a', v: 25.002 }, { t: 'b', v: 24.997 }, { t: 'c', v: 25.004 }];

    it('leaves the value axis reaching zero unless told otherwise', () => {
      const result = toEChartsOption(spec({ widget: 'chart.line', data: near, mapping: { x: 't', y: 'v' } }));
      expect((result.yAxis as Obj).scale).toBeUndefined();
    });

    it('spans the data on the value axis when false', () => {
      const result = toEChartsOption(spec({ widget: 'chart.line', data: near, mapping: { x: 't', y: 'v' }, options: { valueAxisZero: false } }));
      expect((result.yAxis as Obj).scale).toBe(true);
      expect((result.xAxis as Obj).scale).toBeUndefined();
    });

    it('follows the value axis when the chart is horizontal', () => {
      const result = toEChartsOption(spec({ widget: 'chart.bar', data: near, mapping: { x: 't', y: 'v' }, options: { valueAxisZero: false, horizontal: true } }));
      expect((result.xAxis as Obj).scale).toBe(true);
      expect((result.yAxis as Obj).scale).toBeUndefined();
    });

    it('reaches every value axis of a chart with two', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: near.map(r => ({ ...r, w: r.v * 2 })),
        mapping: { x: 't', y: ['v', 'w'] },
        options: { valueAxisZero: false, series: [{}, { yAxisIndex: 1 }] },
      }));
      const axes = result.yAxis as ObjArray;
      expect(Array.isArray(axes)).toBe(true);
      expect(axes.every(axis => axis.scale === true)).toBe(true);
    });

    it('is left to the raw ECharts option when both are given', () => {
      const result = toEChartsOption(spec({ widget: 'chart.line', data: near, mapping: { x: 't', y: 'v' }, options: { valueAxisZero: false, echarts: { yAxis: { scale: false } } } }));
      expect((result.yAxis as Obj).scale).toBe(false);
    });
  });

  describe('chart.area', () => {
    it('builds area chart (line with areaStyle)', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.area',
        data: [
          { x: 'Mon', y: 10 },
          { x: 'Tue', y: 20 },
        ],
      }));
      const series = result.series as ObjArray;
      expect(series[0].type).toBe('line');
      expect(series[0].areaStyle).toBeDefined();
    });
  });

  describe('chart.pie', () => {
    it('builds pie chart', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.pie',
        data: [
          { category: 'Desktop', count: 60 },
          { category: 'Mobile', count: 30 },
          { category: 'Tablet', count: 10 },
        ],
      }));
      const series = result.series as ObjArray;
      expect(series[0].type).toBe('pie');
      expect((series[0].data as ObjArray).length).toBe(3);
      expect((series[0].data as ObjArray)[0].name).toBe('Desktop');
      expect((series[0].data as ObjArray)[0].value).toBe(60);
    });

    it('uses explicit label/value mapping', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.pie',
        data: [
          { name: 'A', amount: 100 },
          { name: 'B', amount: 200 },
        ],
        mapping: { label: 'name', value: 'amount' },
      }));
      const series = result.series as ObjArray;
      expect((series[0].data as ObjArray)[0].name).toBe('A');
      expect((series[0].data as ObjArray)[0].value).toBe(100);
    });
  });

  describe('chart.scatter', () => {
    it('builds scatter chart with numeric axes', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.scatter',
        data: [
          { x: 1.5, y: 10 },
          { x: 2.5, y: 20 },
        ],
      }));
      expect((result.series as ObjArray)[0].type).toBe('scatter');
      expect((result.xAxis as Obj).type).toBe('value');
      expect((result.yAxis as Obj).type).toBe('value');
      expect((result.series as ObjArray)[0].data).toEqual([[1.5, 10], [2.5, 20]]);
    });

    it('uses explicit x/y mapping', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.scatter',
        data: [
          { pc1: -2.68, pc2: 0.32, cluster: 0 },
          { pc1: 1.28, pc2: -0.69, cluster: 1 },
        ],
        mapping: { x: 'pc1', y: 'pc2' },
      }));
      expect((result.series as ObjArray)[0].data).toEqual([[-2.68, 0.32], [1.28, -0.69]]);
    });

    it('supports color mapping — groups into separate series', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.scatter',
        data: [
          { pc1: -2.68, pc2: 0.32, cluster: 0 },
          { pc1: -2.89, pc2: -0.11, cluster: 0 },
          { pc1: 1.28, pc2: -0.69, cluster: 1 },
          { pc1: 2.53, pc2: 0.56, cluster: 1 },
        ],
        mapping: { x: 'pc1', y: 'pc2', color: 'cluster' },
      }));
      const series = result.series as ObjArray;
      expect(series.length).toBe(2);
      expect(series[0].name).toBe('0');
      expect((series[0].data as number[][]).length).toBe(2);
      expect(series[1].name).toBe('1');
      expect((series[1].data as number[][]).length).toBe(2);
      expect(result.legend).toBeDefined();
    });

    it('supports color mapping with string categories', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.scatter',
        data: [
          { x: 1, y: 2, label: 'normal' },
          { x: 3, y: 4, label: 'anomaly' },
        ],
        mapping: { x: 'x', y: 'y', color: 'label' },
      }));
      const series = result.series as ObjArray;
      expect(series.length).toBe(2);
      expect(series[0].name).toBe('normal');
      expect(series[1].name).toBe('anomaly');
    });

    it('supports size mapping — adds third dimension to data points', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.scatter',
        data: [
          { x: 1, y: 10, pop: 100 },
          { x: 2, y: 20, pop: 400 },
        ],
        mapping: { x: 'x', y: 'y', size: 'pop' },
      }));
      const series = result.series as ObjArray;
      expect((series[0].data as number[][])[0]).toEqual([1, 10, 100]);
      expect((series[0].data as number[][])[1]).toEqual([2, 20, 400]);
      expect(series[0].symbolSize).toBeDefined();
    });

    it('size mapping symbolSize scales correctly', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.scatter',
        data: [
          { x: 1, y: 10, pop: 100 },
        ],
        mapping: { x: 'x', y: 'y', size: 'pop' },
      }));
      const series = result.series as ObjArray;
      const sizeFn = series[0].symbolSize as (val: number[]) => number;
      // sqrt(100) * 4 = 40
      expect(sizeFn([1, 10, 100])).toBe(40);
    });

    it('size + color mapping works together', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.scatter',
        data: [
          { x: 1, y: 10, pop: 100, cat: 'A' },
          { x: 2, y: 20, pop: 400, cat: 'B' },
        ],
        mapping: { x: 'x', y: 'y', size: 'pop', color: 'cat' },
      }));
      const series = result.series as ObjArray;
      expect(series.length).toBe(2);
      expect((series[0].data as ObjArray)[0].value).toEqual([1, 10, 100]);
      expect(series[0].symbolSize).toBeDefined();
      expect(series[1].symbolSize).toBeDefined();
    });

    it('color groups tag each point with its spec.data row — dataIndex is local to the group', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.scatter',
        data: [
          { x: 1, y: 10, cat: 'A' },
          { x: 2, y: 20, cat: 'B' },
          { x: 3, y: 30, cat: 'A' },
        ],
        mapping: { x: 'x', y: 'y', color: 'cat' },
        options: { conditionalStyles: [{ field: 'y', above: 25, color: '#f00' }] },
      }));
      const series = result.series as ObjArray;
      const a = series[0].data as ObjArray;
      expect(a.map((p) => p.rowIndex)).toEqual([0, 2]);
      // A conditionally styled point keeps its style next to the row tag.
      expect(a[1]).toMatchObject({ value: [3, 30], itemStyle: { color: '#f00' }, rowIndex: 2 });
      expect((series[1].data as ObjArray)[0]).toEqual({ value: [2, 20], rowIndex: 1 });
    });

    it('without size mapping, data points are 2D and no symbolSize', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.scatter',
        data: [
          { x: 1, y: 10 },
        ],
      }));
      const series = result.series as ObjArray;
      expect((series[0].data as number[][])[0]).toEqual([1, 10]);
      expect(series[0].symbolSize).toBeUndefined();
    });

    it('supports opacity mapping — normalizes values to 0.1–1.0 range', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.scatter',
        data: [
          { x: 1, y: 10, score: 0 },
          { x: 2, y: 20, score: 50 },
          { x: 3, y: 30, score: 100 },
        ],
        mapping: { x: 'x', y: 'y', opacity: 'score' },
      }));
      const series = result.series as ObjArray;
      const points = series[0].data as { value: number[]; itemStyle: { opacity: number } }[];
      // min score=0 → opacity 0.1, max score=100 → opacity 1.0
      expect(points[0].itemStyle.opacity).toBeCloseTo(0.1, 1);
      expect(points[1].itemStyle.opacity).toBeCloseTo(0.55, 1);
      expect(points[2].itemStyle.opacity).toBeCloseTo(1.0, 1);
    });

    it('opacity + size mapping work together', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.scatter',
        data: [
          { x: 1, y: 10, sz: 25, sc: 0 },
          { x: 2, y: 20, sz: 100, sc: 100 },
        ],
        mapping: { x: 'x', y: 'y', size: 'sz', opacity: 'sc' },
      }));
      const series = result.series as ObjArray;
      const points = series[0].data as { value: number[]; itemStyle: { opacity: number } }[];
      // Each point should have 3D value (x, y, size) and itemStyle.opacity
      expect(points[0].value).toEqual([1, 10, 25]);
      expect(points[0].itemStyle.opacity).toBeCloseTo(0.1, 1);
      expect(points[1].value).toEqual([2, 20, 100]);
      expect(points[1].itemStyle.opacity).toBeCloseTo(1.0, 1);
      // symbolSize should be defined for size mapping
      expect(series[0].symbolSize).toBeDefined();
    });

    it('opacity + color mapping work together', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.scatter',
        data: [
          { x: 1, y: 10, cat: 'A', sc: 0 },
          { x: 2, y: 20, cat: 'B', sc: 100 },
        ],
        mapping: { x: 'x', y: 'y', color: 'cat', opacity: 'sc' },
      }));
      const series = result.series as ObjArray;
      expect(series.length).toBe(2);
      const ptA = (series[0].data as { value: number[]; itemStyle: { opacity: number } }[])[0];
      expect(ptA.itemStyle.opacity).toBeCloseTo(0.1, 1);
    });
  });

  describe('chart.radar', () => {
    it('builds radar chart', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.radar',
        data: [
          { metric: 'Speed', score: 90 },
          { metric: 'Power', score: 75 },
          { metric: 'Defense', score: 60 },
        ],
        mapping: { axis: 'metric', y: ['score'] },
      }));
      expect(((result.radar as Obj).indicator as ObjArray).length).toBe(3);
      const series = result.series as ObjArray;
      expect(series[0].type).toBe('radar');
      expect(((series[0].data as ObjArray)[0] as Obj).value).toEqual([90, 75, 60]);
    });
  });

  describe('options: horizontal', () => {
    it('swaps axes for horizontal bar chart', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [
          { cat: 'A', val: 10 },
          { cat: 'B', val: 20 },
        ],
        options: { horizontal: true },
      }));
      expect((result.yAxis as Obj).type).toBe('category');
      expect((result.yAxis as Obj).data).toEqual(['A', 'B']);
      expect((result.xAxis as Obj).type).toBe('value');
    });

    it("lists a horizontal chart's categories top to bottom in the data's order", () => {
      const horizontal = toEChartsOption(spec({ widget: 'chart.bar', data: [{ cat: 'A', val: 10 }], options: { horizontal: true } }));
      expect((horizontal.yAxis as Obj).inverse).toBe(true);
      const vertical = toEChartsOption(spec({ widget: 'chart.bar', data: [{ cat: 'A', val: 10 }] }));
      expect((vertical.xAxis as Obj).inverse).toBeUndefined();
    });
  });

  describe('options: referenceLines past the data', () => {
    const demand = [{ t: 'a', kw: 1031 }, { t: 'b', kw: 1262 }];
    it('takes the value axis out to a round number just past a line the data does not reach', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line', data: demand, mapping: { x: 't', y: 'kw' },
        options: { valueAxisZero: false, referenceLines: [{ axis: 'y', value: 1500, label: 'Contract' }] },
      }));
      expect((result.yAxis as Obj).max).toBe(1600);
      expect((result.yAxis as Obj).min).toBeUndefined();
    });

    it('reads a line without an axis as on the value axis — drawn and reached there', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line', data: demand, mapping: { x: 't', y: 'kw' },
        options: { valueAxisZero: false, referenceLines: [{ value: 1500 }] },
      }));
      expect((result.yAxis as Obj).max).toBe(1600);
      expect((((result.series as ObjArray)[0].markLine as Obj).data as ObjArray)[0].yAxis).toBe(1500);
    });

    it('leaves the axis to the data when every line is within it, and reaches a low line on a data-spanned axis', () => {
      const within = toEChartsOption(spec({ widget: 'chart.line', data: demand, mapping: { x: 't', y: 'kw' }, options: { referenceLines: [{ axis: 'y', value: 1100 }] } }));
      expect((within.yAxis as Obj).max).toBeUndefined();
      const low = toEChartsOption(spec({
        widget: 'chart.line', data: demand, mapping: { x: 't', y: 'kw' },
        options: { valueAxisZero: false, referenceLines: [{ axis: 'y', value: 900 }] },
      }));
      expect((low.yAxis as Obj).min).toBe(890);
      // On an axis from zero a line above zero is already in range at the bottom.
      const zero = toEChartsOption(spec({ widget: 'chart.line', data: demand, mapping: { x: 't', y: 'kw' }, options: { referenceLines: [{ axis: 'y', value: 900 }] } }));
      expect((zero.yAxis as Obj).min).toBeUndefined();
    });

    it('reaches a line on either axis of a scatter, and on a numeric x axis', () => {
      const scatter = toEChartsOption(spec({
        widget: 'chart.scatter', data: [{ a: 1, b: 10 }, { a: 5, b: 20 }], mapping: { x: 'a', y: 'b' },
        options: { referenceLines: [{ axis: 'x', value: 8 }, { axis: 'y', value: 30 }] },
      }));
      expect((scatter.xAxis as Obj).max).toBeGreaterThan(8);
      expect((scatter.yAxis as Obj).max).toBeGreaterThan(30);
      const line = toEChartsOption(spec({
        widget: 'chart.line', data: [{ a: 1, b: 10 }, { a: 5, b: 20 }], mapping: { x: 'a', y: 'b' },
        options: { xAxisType: 'value', referenceLines: [{ axis: 'x', value: 8 }] },
      }));
      expect((line.xAxis as Obj).max).toBeGreaterThan(8);
      expect((line.yAxis as Obj).max).toBeUndefined();
    });

    it('follows the value axis of a horizontal chart, and leaves stacked series to the chart engine', () => {
      const horizontal = toEChartsOption(spec({ widget: 'chart.bar', data: demand, mapping: { x: 't', y: 'kw' }, options: { horizontal: true, referenceLines: [{ axis: 'x', value: 1500 }] } }));
      expect((horizontal.xAxis as Obj).max).toBe(1600);
      const stacked = toEChartsOption(spec({
        widget: 'chart.bar', data: [{ t: 'a', p: 60, q: 50 }], mapping: { x: 't', y: ['p', 'q'] },
        options: { stack: true, referenceLines: [{ axis: 'y', value: 500 }] },
      }));
      expect((stacked.yAxis as Obj).max).toBeUndefined();
    });
  });

  describe('options: smooth', () => {
    it('sets smooth on line series', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [
          { x: 'Mon', y: 10 },
          { x: 'Tue', y: 20 },
        ],
        options: { smooth: true },
      }));
      expect((result.series as ObjArray)[0].smooth).toBe(true);
    });
  });

  describe('options: donut', () => {
    it('creates donut pie chart with inner radius', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.pie',
        data: [
          { cat: 'A', val: 60 },
          { cat: 'B', val: 40 },
        ],
        options: { donut: true },
      }));
      const series = result.series as ObjArray;
      expect(series[0].radius).toEqual(['40%', '70%']);
    });
  });

  describe('options: donut center label (#6)', () => {
    it('adds graphic center text with label and value', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.pie',
        data: [{ cat: 'A', val: 60 }, { cat: 'B', val: 40 }],
        options: { donut: true, center: { label: 'Total', value: '100' } },
      }));
      const graphic = result.graphic as ObjArray;
      expect(graphic).toBeDefined();
      expect(graphic.length).toBe(1);
      const group = graphic[0];
      expect(group.type).toBe('group');
      const children = group.children as ObjArray;
      expect(children.length).toBe(2);
    });

    it('adds graphic with value only', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.pie',
        data: [{ cat: 'A', val: 60 }],
        options: { donut: true, center: { value: '42%' } },
      }));
      const graphic = result.graphic as ObjArray;
      const children = (graphic[0] as Obj).children as ObjArray;
      expect(children.length).toBe(1);
    });

    it('does not add graphic when donut is false', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.pie',
        data: [{ cat: 'A', val: 60 }],
        options: { center: { label: 'Total', value: '100' } },
      }));
      expect(result.graphic).toBeUndefined();
    });
  });

  describe('options: showLabel', () => {
    it('hides pie labels when showLabel is false', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.pie',
        data: [
          { cat: 'A', val: 60 },
          { cat: 'B', val: 40 },
        ],
        options: { showLabel: false },
      }));
      const series = result.series as ObjArray;
      expect(series[0].label).toEqual({ show: false });
    });

    it('writes the value on every bar when showLabel is true, above it — inside when stacked, to the right when horizontal', () => {
      const data = [{ k: 'x', v: 3 }, { k: 'y', v: 5 }];
      const bar = (options: Obj) => (toEChartsOption(spec({ widget: 'chart.bar', data, mapping: { x: 'k', y: 'v' }, options })).series as ObjArray)[0].label as Obj;
      expect(bar({ showLabel: true })).toMatchObject({ show: true, position: 'top' });
      expect(bar({ showLabel: true, stack: true })).toMatchObject({ position: 'inside' });
      expect(bar({ showLabel: true, horizontal: true })).toMatchObject({ position: 'right' });
    });

    it('draws no data label on a bar, a line or an area unless showLabel is true', () => {
      const data = [{ k: 'x', v: 3 }];
      for (const widget of ['chart.bar', 'chart.line', 'chart.area']) {
        const series = toEChartsOption(spec({ widget, data, mapping: { x: 'k', y: 'v' }, options: {} })).series as ObjArray;
        expect(series[0].label).toBeUndefined();
        const shown = toEChartsOption(spec({ widget, data, mapping: { x: 'k', y: 'v' }, options: { showLabel: true } })).series as ObjArray;
        expect((shown[0].label as Obj).show).toBe(true);
      }
    });

    it('writes the label in the value format and unit the chart gives its value axis', () => {
      const series = toEChartsOption(spec({
        widget: 'chart.bar', data: [{ k: 'x', v: 1234.5 }], mapping: { x: 'k', y: 'v' },
        options: { showLabel: true, yFormat: 'number:1', unit: 'kg' },
      })).series as ObjArray;
      const formatter = (series[0].label as Obj).formatter as (p: { value: unknown }) => string;
      expect(formatter({ value: 1234.5 })).toMatch(/1,?234\.5\s*kg/);
    });

    it('keeps a label the spec gave a series, and the echarts passthrough still wins', () => {
      const own = toEChartsOption(spec({
        widget: 'chart.bar', data: [{ k: 'x', v: 3 }], mapping: { x: 'k', y: 'v' },
        options: { showLabel: true, echarts: { series: [{ label: { show: true, position: 'inside' } }] } },
      })).series as ObjArray;
      expect(own[0].label).toMatchObject({ position: 'inside' });
    });
  });

  describe('options: echarts passthrough', () => {
    it('merges echarts overrides one level deep', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [
          { month: 'Jan', sales: 100 },
        ],
        options: {
          echarts: {
            xAxis: { name: 'Month' },
            yAxis: { name: 'Sales ($)' },
            title: { text: 'Monthly Sales' },
          },
        },
      }));
      // Original xAxis properties preserved, name added
      expect((result.xAxis as Obj).type).toBe('category');
      expect((result.xAxis as Obj).data).toEqual(['Jan']);
      expect((result.xAxis as Obj).name).toBe('Month');
      // yAxis merged
      expect((result.yAxis as Obj).type).toBe('value');
      expect((result.yAxis as Obj).name).toBe('Sales ($)');
      // New top-level key added
      expect((result.title as Obj).text).toBe('Monthly Sales');
    });

    it('warns when axis options are placed at options top-level instead of options.echarts', () => {
      // energy/transformer-loss etc. pass options.xAxis.name and it is silently dropped
      // (only options.echarts.* is merged). Surface the misplacement with a pointer.
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ month: 'Jan', sales: 100 }],
        options: {
          xAxis: { name: 'Month' }, // wrong place — dropped
        },
      }));
      expect(warn).toHaveBeenCalled();
      const msg = warn.mock.calls.map((c) => String(c[0])).join('\n');
      expect(msg).toContain('options.xAxis');
      expect(msg).toContain('options.echarts.xAxis');
    });

    it('overrides non-object values', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [
          { month: 'Jan', sales: 100 },
        ],
        options: {
          echarts: {
            tooltip: false,
          },
        },
      }));
      expect(result.tooltip).toBe(false);
    });

    it('combines with other options like stacked', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ cat: 'A', v1: 10, v2: 20 }],
        mapping: { x: 'cat', y: ['v1', 'v2'] },
        options: {
          stack: true,
          echarts: {
            legend: { orient: 'horizontal', top: 'bottom' },
          },
        },
      }));
      const series = result.series as ObjArray;
      expect(series[0].stack).toBe('total');
      // legend merged: data from auto + orient/top from passthrough
      expect((result.legend as Obj).data).toEqual(['v1', 'v2']);
      expect((result.legend as Obj).orient).toBe('horizontal');
      expect((result.legend as Obj).top).toBe('bottom');
    });

    it('deep-merges nested objects (not just one level)', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [
          { month: 'Jan', sales: 100 },
        ],
        options: {
          echarts: {
            xAxis: { axisLabel: { color: 'red' } },
          },
        },
      }));
      // xAxis base has type + data; axisLabel is new, should be added
      expect((result.xAxis as Obj).type).toBe('category');
      expect((result.xAxis as Obj).data).toEqual(['Jan']);
      expect(((result.xAxis as Obj).axisLabel as Obj).color).toBe('red');
    });

    it('preserves nested base properties when deep-merging', () => {
      // Simulate a scenario where base has nested object, override adds to it
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [{ x: 'A', y: 10 }],
        options: {
          echarts: {
            tooltip: { trigger: 'item', axisPointer: { type: 'shadow' } },
          },
        },
      }));
      // base tooltip is { trigger: 'axis' }
      // override tooltip is { trigger: 'item', axisPointer: { type: 'shadow' } }
      // deep merge: trigger overridden to 'item', axisPointer added
      expect((result.tooltip as Obj).trigger).toBe('item');
      expect(((result.tooltip as Obj).axisPointer as Obj).type).toBe('shadow');
    });

    it('replaces arrays (does not merge them)', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ month: 'Jan', sales: 100 }],
        options: {
          echarts: {
            xAxis: { data: ['Override'] },
          },
        },
      }));
      // Array should be replaced, not concatenated
      expect((result.xAxis as Obj).data).toEqual(['Override']);
      expect((result.xAxis as Obj).type).toBe('category');
    });

    it('lets a waterfall force all long axis labels via echarts.xAxis without clobbering categories', () => {
      // Handoff-blocking proof: consumers can control axisLabel (interval/rotate) TODAY
      // through options.echarts — the builder's category data survives the deep-merge.
      // This is why a waterfall with long category labels needs no upstream
      // builder change to render every label.
      const result = toEChartsOption(spec({
        widget: 'chart.waterfall',
        data: [
          { phase: 'Filling Time', value: 5 },
          { phase: 'Packing Time', value: 3 },
          { phase: 'Cooling Time', value: 8 },
          { phase: 'Mold Open/Close Time', value: 3 },
          { phase: 'Ejection Time', value: 2 },
        ],
        mapping: { x: 'phase', y: ['value'] },
        options: {
          echarts: {
            xAxis: { axisLabel: { interval: 0, rotate: 30 } },
          },
        },
      }));
      const xAxis = result.xAxis as Obj;
      // categories preserved…
      expect(xAxis.type).toBe('category');
      expect(xAxis.data).toEqual([
        'Filling Time', 'Packing Time', 'Cooling Time', 'Mold Open/Close Time', 'Ejection Time',
      ]);
      // …and axisLabel forcing every label to show is merged on top.
      expect((xAxis.axisLabel as Obj).interval).toBe(0);
      expect((xAxis.axisLabel as Obj).rotate).toBe(30);
    });
  });

  describe('chart.heatmap', () => {
    it('builds heatmap with auto-inferred mapping', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.heatmap',
        data: [
          { x: 'A', y: 'P', value: 0.8 },
          { x: 'A', y: 'Q', value: 0.3 },
          { x: 'B', y: 'P', value: 0.5 },
          { x: 'B', y: 'Q', value: 0.9 },
        ],
      }));
      expect((result.xAxis as Obj).data).toEqual(['A', 'B']);
      expect((result.yAxis as Obj).data).toEqual(['P', 'Q']);
      const series = result.series as ObjArray;
      expect(series[0].type).toBe('heatmap');
      expect((series[0].data as number[][]).length).toBe(4);
      expect(result.visualMap).toBeDefined();
    });

    it('uses explicit x/y/value mapping', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.heatmap',
        data: [
          { row: 'sepal_length', col: 'sepal_width', corr: 0.87 },
          { row: 'sepal_length', col: 'petal_length', corr: -0.43 },
        ],
        mapping: { x: 'row', y: 'col', value: 'corr' },
      }));
      expect((result.xAxis as Obj).data).toEqual(['sepal_length']);
      expect((result.yAxis as Obj).data).toEqual(['sepal_width', 'petal_length']);
      const series = result.series as ObjArray;
      const data = series[0].data as number[][];
      expect(data[0]).toEqual([0, 0, 0.87]);
      expect(data[1]).toEqual([0, 1, -0.43]);
    });

    it('auto-detects min/max for visualMap', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.heatmap',
        data: [
          { x: 'A', y: 'B', value: -1 },
          { x: 'A', y: 'C', value: 1 },
        ],
      }));
      const vm = result.visualMap as Obj;
      expect(vm.min).toBe(-1);
      expect(vm.max).toBe(1);
    });

    it('supports custom min/max/colorRange options', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.heatmap',
        data: [
          { x: 'A', y: 'B', value: 0.5 },
        ],
        options: { min: -1, max: 1, colorRange: ['blue', 'white', 'red'] },
      }));
      const vm = result.visualMap as Obj;
      expect(vm.min).toBe(-1);
      expect(vm.max).toBe(1);
      expect((vm.inRange as Obj).color).toEqual(['blue', 'white', 'red']);
    });

    it('produces correct indices for large datasets', () => {
      // Verify Map-based lookup produces correct index mapping
      const cats = ['X', 'Y', 'Z'];
      const rows = ['P', 'Q'];
      const data = [];
      for (const x of cats) {
        for (const y of rows) {
          data.push({ x, y, value: cats.indexOf(x) * 10 + rows.indexOf(y) });
        }
      }
      const result = toEChartsOption(spec({
        widget: 'chart.heatmap',
        data,
      }));
      expect((result.xAxis as Obj).data).toEqual(['X', 'Y', 'Z']);
      expect((result.yAxis as Obj).data).toEqual(['P', 'Q']);
      const heatData = (result.series as ObjArray)[0].data as number[][];
      // X=0,P=0 → value=0; X=0,Q=1 → value=1; X=1,P=0 → value=10; etc.
      expect(heatData[0]).toEqual([0, 0, 0]);
      expect(heatData[1]).toEqual([0, 1, 1]);
      expect(heatData[2]).toEqual([1, 0, 10]);
      expect(heatData[3]).toEqual([1, 1, 11]);
      expect(heatData[4]).toEqual([2, 0, 20]);
      expect(heatData[5]).toEqual([2, 1, 21]);
    });
  });

  describe('chart.box', () => {
    it('builds boxplot with well-known stat field names', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.box',
        data: [
          { group: 'A', min: 10, q1: 25, median: 35, q3: 50, max: 65 },
          { group: 'B', min: 15, q1: 30, median: 42, q3: 55, max: 70 },
        ],
      }));
      expect((result.xAxis as Obj).data).toEqual(['A', 'B']);
      const series = result.series as ObjArray;
      expect(series[0].type).toBe('boxplot');
      expect((series[0].data as number[][])[0]).toEqual([10, 25, 35, 50, 65]);
      expect((series[0].data as number[][])[1]).toEqual([15, 30, 42, 55, 70]);
    });

    it('builds boxplot with explicit mapping', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.box',
        data: [
          { cat: 'Q1', lo: 5, p25: 20, mid: 30, p75: 45, hi: 60 },
        ],
        mapping: { x: 'cat', y: ['lo', 'p25', 'mid', 'p75', 'hi'] },
      }));
      expect((result.xAxis as Obj).data).toEqual(['Q1']);
      const series = result.series as ObjArray;
      expect(series[0].type).toBe('boxplot');
      expect((series[0].data as number[][])[0]).toEqual([5, 20, 30, 45, 60]);
    });

    it('falls back to first 5 number fields when names do not match', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.box',
        data: [
          { label: 'X', a: 1, b: 2, c: 3, d: 4, e: 5 },
        ],
      }));
      const series = result.series as ObjArray;
      expect(series[0].type).toBe('boxplot');
      expect((series[0].data as number[][])[0]).toEqual([1, 2, 3, 4, 5]);
    });

    it('returns empty for fewer than 5 number fields', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.box',
        data: [{ group: 'A', a: 1, b: 2, c: 3 }],
      }));
      expect(result).toEqual({});
    });
  });

  describe('options: histogram', () => {
    it('sets barCategoryGap to 0% for histogram mode', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [
          { bin: '0-10', count: 5 },
          { bin: '10-20', count: 12 },
          { bin: '20-30', count: 8 },
        ],
        options: { histogram: true },
      }));
      const series = result.series as ObjArray;
      expect(series[0].barCategoryGap).toBe('0%');
      expect((result.xAxis as Obj).axisTick).toEqual({ alignWithLabel: true });
    });

    it('combines with stacked option', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [
          { bin: '0-10', male: 5, female: 3 },
          { bin: '10-20', male: 12, female: 8 },
        ],
        mapping: { x: 'bin', y: ['male', 'female'] },
        options: { histogram: true, stack: true },
      }));
      const series = result.series as ObjArray;
      expect(series[0].barCategoryGap).toBe('0%');
      expect(series[0].stack).toBe('total');
      expect(series[1].barCategoryGap).toBe('0%');
      expect(series[1].stack).toBe('total');
    });
  });

  describe('options: referenceLines', () => {
    it('adds markLine to first series for y-axis reference', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [
          { name: 'A', vif: 5 },
          { name: 'B', vif: 15 },
        ],
        mapping: { x: 'name', y: 'vif' },
        options: {
          referenceLines: [
            { axis: 'y', value: 10, label: 'Threshold', color: 'red', style: 'dashed' },
          ],
        },
      }));
      const series = result.series as ObjArray;
      const markLine = series[0].markLine as Obj;
      expect(markLine).toBeDefined();
      expect(markLine.silent).toBe(true);
      const mlData = markLine.data as ObjArray;
      expect(mlData.length).toBe(1);
      expect(mlData[0].yAxis).toBe(10);
      expect(mlData[0].name).toBe('Threshold');
      // Inside the plot, above the line's left end: the last bar (15) rises through the right end, the first (5) does not.
      expect((mlData[0].label as Obj).position).toBe('insideStartTop');
      // In the line's colour and with no outline — the outline ECharts gives an inside label drew it doubled on a dark board.
      expect(mlData[0].label).toMatchObject({ color: 'red', textBorderWidth: 0 });
      expect((mlData[0].lineStyle as Obj).color).toBe('red');
      expect((mlData[0].lineStyle as Obj).type).toBe('dashed');
    });

    it('labels a y line above its right end, unless the data reaches the line there and not at the left end', () => {
      const position = (values: number[]) => {
        const result = toEChartsOption(spec({
          widget: 'chart.bar',
          data: values.map((v, i) => ({ name: `c${i}`, v })),
          mapping: { x: 'name', y: 'v' },
          options: { referenceLines: [{ value: 30, label: 'Target' }] },
        }));
        return ((((result.series as ObjArray)[0].markLine as Obj).data as ObjArray)[0].label as Obj).position;
      };
      // Outside the plot's right edge it was cut off, so it stays inside — at the right end while the last bar is under it.
      expect(position([40, 20, 25])).toBe('insideEndTop');
      expect(position([20, 25, 34])).toBe('insideStartTop');
      // Both ends reach the line: inside, it would sit over a bar either way — past the plot's right end instead.
      expect(position([35, 20, 34])).toBe('end');
    });

    it('labels a value line of a horizontal bar chart at its top, clear of the value axis labels', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [
          { type: 'O', days: 3.4 },
          { type: 'A', days: 5.1 },
        ],
        mapping: { x: 'type', y: 'days' },
        options: { horizontal: true, referenceLines: [{ axis: 'x', value: 5, label: 'Enough' }] },
      }));
      const line = ((result.series as ObjArray)[0].markLine as Obj).data as ObjArray;
      expect(line[0].xAxis).toBe(5);
      expect((line[0].label as Obj).position).toBe('start');
      expect((result.yAxis as Obj).inverse).toBe(true);
    });

    // A line without a label shows its value. Left to ECharts it was written past the plot's right end, where the
    // layout leaves no room, and «26» was cut to «2».
    it('places the value of a line without a label by the same rule as a label', () => {
      const placed = (options: Record<string, unknown>) => {
        const result = toEChartsOption(spec({
          widget: 'chart.bar',
          data: [{ name: 'a', v: 40 }, { name: 'b', v: 20 }],
          mapping: { x: 'name', y: 'v' },
          options,
        }));
        return (((result.series as ObjArray)[0].markLine as Obj).data as ObjArray).map((line) => line.label as Obj);
      };
      const [named, bare] = placed({ referenceLines: [{ value: 30, label: 'Target' }, { value: 35 }] });
      expect(bare.position).toBe('insideEndTop');
      expect(bare.position).toBe(named.position);
      expect(bare.formatter).toBe('35');
      expect(placed({ horizontal: true, referenceLines: [{ axis: 'x', value: 30 }] })[0].position).toBe('start');
      // The data reaches the line at both ends: the value goes past the plot's right end, where room is kept for it.
      const beside = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ name: 'a', v: 4000 }, { name: 'b', v: 4000 }],
        mapping: { x: 'name', y: 'v' },
        options: { referenceLines: [{ value: 2500 }] },
      }));
      expect(((((beside.series as ObjArray)[0].markLine as Obj).data as ObjArray)[0].label as Obj).position).toBe('end');
      expect((beside.grid as Obj).right).toBeGreaterThanOrEqual(20 + '2500'.length * 12);
    });

    it('draws them on an area chart as on a line chart', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.area',
        data: [
          { day: '1', stock: 5.4 },
          { day: '2', stock: 4.6 },
        ],
        mapping: { x: 'day', y: 'stock' },
        options: { referenceLines: [{ axis: 'y', value: 5, style: 'dashed' }] },
      }));
      const series = result.series as ObjArray;
      expect(series[0].areaStyle).toBeDefined();
      expect(((series[0].markLine as Obj).data as ObjArray)[0].yAxis).toBe(5);
    });

    it('supports x-axis reference lines', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [
          { x: 'A', y: 10 },
          { x: 'B', y: 20 },
        ],
        options: {
          referenceLines: [
            { axis: 'x', value: 'A' },
          ],
        },
      }));
      const series = result.series as ObjArray;
      const mlData = (series[0].markLine as Obj).data as ObjArray;
      expect(mlData[0].xAxis).toBe('A');
    });

    it('supports multiple reference lines', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ cat: 'A', val: 10 }],
        options: {
          referenceLines: [
            { axis: 'y', value: 5 },
            { axis: 'y', value: 15, color: 'blue' },
          ],
        },
      }));
      const series = result.series as ObjArray;
      const mlData = (series[0].markLine as Obj).data as ObjArray;
      expect(mlData.length).toBe(2);
    });
  });

  describe('options: step', () => {
    it('sets step on line series (boolean true → "end")', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [
          { x: 'A', y: 10 },
          { x: 'B', y: 20 },
        ],
        options: { step: true },
      }));
      expect((result.series as ObjArray)[0].step).toBe('end');
    });

    it('passes string step value directly', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [
          { x: 'A', y: 10 },
          { x: 'B', y: 20 },
        ],
        options: { step: 'middle' },
      }));
      expect((result.series as ObjArray)[0].step).toBe('middle');
    });
  });

  describe('options: series overrides', () => {
    it('applies per-series color to itemStyle and lineStyle', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [{ x: 'A', v1: 10, v2: 20 }],
        mapping: { x: 'x', y: ['v1', 'v2'] },
        options: {
          series: [
            { color: '#ff0000' },
            { color: '#00ff00' },
          ],
        },
      }));
      const series = result.series as ObjArray;
      expect((series[0].itemStyle as Obj).color).toBe('#ff0000');
      expect((series[0].lineStyle as Obj).color).toBe('#ff0000');
      expect((series[1].itemStyle as Obj).color).toBe('#00ff00');
    });

    it('applies per-series lineStyle overrides', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [{ x: 'A', v1: 10, v2: 20 }],
        mapping: { x: 'x', y: ['v1', 'v2'] },
        options: {
          series: [
            {},
            { lineStyle: { type: 'dashed', width: 2 } },
          ],
        },
      }));
      const series = result.series as ObjArray;
      expect(series[0].lineStyle).toBeUndefined();
      expect((series[1].lineStyle as Obj).type).toBe('dashed');
      expect((series[1].lineStyle as Obj).width).toBe(2);
    });

    it('takes a line style keyword, the vocabulary referenceLines uses', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [{ x: 'A', v1: 10, v2: 20, v3: 30 }],
        mapping: { x: 'x', y: ['v1', 'v2', 'v3'] },
        options: { series: [{ lineStyle: 'dashed' }, { lineStyle: 'dotted', color: '#ff0000' }, { lineStyle: 'solid' }] },
      }));
      const series = result.series as ObjArray;
      expect(series[0].lineStyle).toEqual({ type: 'dashed' });
      expect(series[1].lineStyle).toEqual({ color: '#ff0000', type: 'dotted' });
      expect(series[2].lineStyle).toEqual({ type: 'solid' });
    });

    it('ignores a lineStyle it cannot read, with a warning, instead of spreading it', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [{ x: 'A', v1: 10, v2: 20 }],
        mapping: { x: 'x', y: ['v1', 'v2'] },
        options: { series: [{ lineStyle: 'dash' }, { lineStyle: ['dashed'] }] },
      }));
      const series = result.series as ObjArray;
      expect(series[0].lineStyle).toBeUndefined();
      expect(series[1].lineStyle).toBeUndefined();
      expect(warn).toHaveBeenCalledTimes(2);
      expect(String(warn.mock.calls[0][0])).toContain('options.series[0].lineStyle "dash" is ignored');
      warn.mockRestore();
    });

    it('merges color and lineStyle correctly', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [{ x: 'A', v1: 10 }],
        mapping: { x: 'x', y: ['v1'] },
        options: {
          series: [
            { color: '#ef4444', lineStyle: { type: 'dashed' } },
          ],
        },
      }));
      const series = result.series as ObjArray;
      expect((series[0].lineStyle as Obj).color).toBe('#ef4444');
      expect((series[0].lineStyle as Obj).type).toBe('dashed');
    });

    it('applies per-series symbol override', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [{ x: 'A', v1: 10, v2: 20 }],
        mapping: { x: 'x', y: ['v1', 'v2'] },
        options: {
          series: [
            {},
            { symbol: 'none' },
          ],
        },
      }));
      const series = result.series as ObjArray;
      expect(series[0].symbol).toBeUndefined();
      expect(series[1].symbol).toBe('none');
    });

    it('applies per-series label as legend name', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [{ x: 'A', v1: 10, v2: 20 }],
        mapping: { x: 'x', y: ['v1', 'v2'] },
        options: {
          series: [
            { label: 'X-bar' },
            { label: 'UCL' },
          ],
        },
      }));
      const series = result.series as ObjArray;
      expect(series[0].name).toBe('X-bar');
      expect(series[1].name).toBe('UCL');
      expect((result.legend as Obj).data).toEqual(['X-bar', 'UCL']);
    });

    it('ignores series overrides beyond yFields length', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ x: 'A', v: 10 }],
        mapping: { x: 'x', y: ['v'] },
        options: {
          series: [
            { color: '#ff0000' },
            { color: '#00ff00' }, // no second series
          ],
        },
      }));
      const series = result.series as ObjArray;
      expect(series.length).toBe(1);
      expect((series[0].itemStyle as Obj).color).toBe('#ff0000');
    });

    it('creates dual yAxis array when series has yAxisIndex (#5)', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [
          { name: 'A', value: 50, cumulative: 50 },
          { name: 'B', value: 30, cumulative: 80 },
        ],
        mapping: { x: 'name', y: ['value', 'cumulative'] },
        options: {
          series: [
            { type: 'bar' },
            { type: 'line', yAxisIndex: 1 },
          ],
        },
      }));
      const series = result.series as ObjArray;
      expect(series[0].type).toBe('bar');
      expect(series[1].type).toBe('line');
      expect(series[1].yAxisIndex).toBe(1);
      expect(Array.isArray(result.yAxis)).toBe(true);
      expect((result.yAxis as ObjArray).length).toBe(2);
    });

    it('keeps single yAxis when no yAxisIndex used', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ name: 'A', value: 10 }],
        mapping: { x: 'name', y: ['value'] },
      }));
      expect(Array.isArray(result.yAxis)).toBe(false);
    });
  });

  describe('edge cases', () => {
    it('returns empty object for missing data', () => {
      const result = toEChartsOption(spec({ widget: 'chart.bar' }));
      expect(result).toEqual({});
    });

    it('returns empty object for non-array data', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: { value: 42 },
      }));
      expect(result).toEqual({});
    });

    it('returns empty object for unknown chart type', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.unknown' as UWidgetSpec['widget'],
        data: [{ x: 1 }],
      }));
      expect(result).toEqual({});
    });
  });

  describe('chart.funnel', () => {
    it('builds funnel chart from label/value data', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.funnel',
        data: [
          { stage: 'Visit', count: 10000 },
          { stage: 'Signup', count: 3000 },
          { stage: 'Purchase', count: 800 },
        ],
        mapping: { label: 'stage', value: 'count' },
      }));
      const series = result.series as ObjArray;
      expect(series[0].type).toBe('funnel');
      expect((series[0].data as ObjArray).length).toBe(3);
      expect((series[0].data as ObjArray)[0].name).toBe('Visit');
      expect((series[0].data as ObjArray)[0].value).toBe(10000);
    });

    it('auto-infers label and value fields', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.funnel',
        data: [
          { name: 'A', val: 100 },
          { name: 'B', val: 50 },
        ],
      }));
      const series = result.series as ObjArray;
      expect(series[0].type).toBe('funnel');
      expect((series[0].data as ObjArray).length).toBe(2);
    });

    it('names a stage far narrower than the widest beside it, on the right, with a leader line', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.funnel',
        data: [
          { stage: 'Visit', count: 61700 },
          { stage: 'View', count: 32400 },
          { stage: 'Cart', count: 8900 },
          { stage: 'Order', count: 2184 },
        ],
        mapping: { label: 'stage', value: 'count' },
      }));
      const series = (result.series as ObjArray)[0];
      const data = series.data as ObjArray;
      expect(data.map((d) => (d.label as { position?: string } | undefined)?.position)).toEqual([undefined, undefined, 'right', 'right']);
      expect(data[3].labelLine).toEqual({ show: true });
    });

    it('keeps every name inside when no stage is that narrow', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.funnel',
        data: [{ stage: 'A', count: 100 }, { stage: 'B', count: 60 }, { stage: 'C', count: 35 }],
        mapping: { label: 'stage', value: 'count' },
      }));
      const series = (result.series as ObjArray)[0];
      expect((series.data as ObjArray).every((d) => d.label === undefined)).toBe(true);
    });

    it('has legend', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.funnel',
        data: [{ stage: 'A', count: 100 }],
        mapping: { label: 'stage', value: 'count' },
      }));
      expect(result.legend).toBeDefined();
    });
  });

  describe('chart.waterfall', () => {
    it('builds waterfall chart with stacked bars', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.waterfall',
        data: [
          { item: 'Revenue', value: 500 },
          { item: 'Cost', value: -200 },
          { item: 'Marketing', value: -80 },
          { item: 'Profit', value: 220 },
        ],
        mapping: { x: 'item', y: ['value'] },
      }));
      const series = result.series as ObjArray;
      expect(series.length).toBe(3); // Base, Positive, Negative
      expect(series[0].name).toBe('Base');
      expect(series[1].name).toBe('Positive');
      expect(series[2].name).toBe('Negative');
      expect(series[0].stack).toBe('waterfall');
    });

    it('calculates base values correctly', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.waterfall',
        data: [
          { item: 'A', value: 100 },
          { item: 'B', value: -30 },
          { item: 'C', value: 50 },
        ],
        mapping: { x: 'item', y: ['value'] },
      }));
      const series = result.series as ObjArray;
      // A: +100 → base=0, running=100
      // B: -30  → base=70 (100-30), running=70
      // C: +50  → base=70, running=120
      expect(series[0].data).toEqual([0, 70, 70]);
      expect(series[1].data).toEqual([100, null, 50]);
      expect(series[2].data).toEqual([null, 30, null]);
    });

    it('has category x-axis', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.waterfall',
        data: [
          { item: 'Revenue', value: 500 },
          { item: 'Cost', value: -200 },
        ],
        mapping: { x: 'item', y: ['value'] },
      }));
      expect((result.xAxis as Obj).type).toBe('category');
      expect((result.xAxis as Obj).data).toEqual(['Revenue', 'Cost']);
    });

    it('has transparent base series', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.waterfall',
        data: [{ item: 'A', value: 100 }],
        mapping: { x: 'item', y: ['value'] },
      }));
      const base = (result.series as ObjArray)[0];
      expect((base.itemStyle as Obj).color).toBe('transparent');
    });

    it('draws total rows from zero instead of stacking on the running total', () => {
      // Regression for the "final total row drawn at 2×total" bug:
      // A total row must sit on base=0, not on top of the accumulated running total.
      const result = toEChartsOption(spec({
        widget: 'chart.waterfall',
        data: [
          { item: 'Opening', value: 100, isTotal: true }, // total → base 0, running := 100
          { item: 'Loss A', value: -10 },                 // delta  → base 90, running 90
          { item: 'Loss B', value: -9 },                  // delta  → base 81, running 81
          { item: 'Closing', value: 81, isTotal: true },  // total → base 0 (NOT 81 → top 162)
        ],
        mapping: { x: 'item', y: ['value'], total: 'isTotal' },
      }));
      const series = result.series as ObjArray;
      expect(series.length).toBe(4); // Base, Positive, Negative, Total
      expect(series[3].name).toBe('Total');
      // Base: total rows sit at 0; deltas cascade from the reset running total.
      expect(series[0].data).toEqual([0, 90, 81, 0]);
      expect(series[1].data).toEqual([null, null, null, null]); // no plain increments here
      expect(series[2].data).toEqual([null, 10, 9, null]);      // the two losses
      expect(series[3].data).toEqual([100, null, null, 81]);    // the two totals, from zero
    });

    it('keeps the 3-series shape unchanged when no total rows are present', () => {
      // Non-total path must stay byte-identical (provably non-breaking).
      const result = toEChartsOption(spec({
        widget: 'chart.waterfall',
        data: [
          { item: 'A', value: 100 },
          { item: 'B', value: -30 },
          { item: 'C', value: 50 },
        ],
        mapping: { x: 'item', y: ['value'], total: 'isTotal' },
      }));
      const series = result.series as ObjArray;
      expect(series.length).toBe(3);
      expect(series[0].data).toEqual([0, 70, 70]);
      expect(series[1].data).toEqual([100, null, 50]);
      expect(series[2].data).toEqual([null, 30, null]);
    });

    it('gives total bars a distinct color from increment bars', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.waterfall',
        data: [
          { item: 'A', value: 100 },
          { item: 'Total', value: 100, isTotal: true },
        ],
        mapping: { x: 'item', y: ['value'], total: 'isTotal' },
      }));
      const totalSeries = (result.series as ObjArray)[3];
      expect(totalSeries.name).toBe('Total');
      expect((totalSeries.itemStyle as Obj)?.color).toBeDefined();
    });
  });

  describe('chart.treemap', () => {
    it('builds treemap from name/value data', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.treemap',
        data: [
          { name: 'Electronics', value: 50 },
          { name: 'Clothing', value: 35 },
        ],
      }));
      const series = result.series as ObjArray;
      expect(series[0].type).toBe('treemap');
      expect((series[0].data as ObjArray).length).toBe(2);
      expect((series[0].data as ObjArray)[0].name).toBe('Electronics');
      expect((series[0].data as ObjArray)[0].value).toBe(50);
    });

    it('supports hierarchical data with children', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.treemap',
        data: [
          {
            name: 'Electronics', value: 50, children: [
              { name: 'Phones', value: 30 },
              { name: 'Laptops', value: 20 },
            ],
          },
          { name: 'Clothing', value: 35 },
        ],
      }));
      const series = result.series as ObjArray;
      const data = series[0].data as ObjArray;
      expect(data[0].children).toBeDefined();
      expect((data[0].children as ObjArray).length).toBe(2);
      expect((data[0].children as ObjArray)[0].name).toBe('Phones');
    });

    it('has tooltip', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.treemap',
        data: [{ name: 'A', value: 10 }],
      }));
      expect(result.tooltip).toBeDefined();
    });

    it('parent without explicit value omits value so ECharts sums children', () => {
      // value: 0을 명시하면 ECharts는 children 합산 대신 면적 0으로 렌더 → 트리맵 전체가 빈 화면(무음 결함)
      const result = toEChartsOption(spec({
        widget: 'chart.treemap',
        data: [
          {
            name: 'Engineering', children: [
              { name: 'Frontend', value: 12 },
              { name: 'Backend', value: 18 },
            ],
          },
        ],
      }));
      const data = (result.series as ObjArray)[0].data as ObjArray;
      expect(data[0].value).toBeUndefined();
      expect((data[0].children as ObjArray)[0].value).toBe(12);
    });

    it('leaf without value still defaults to 0', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.treemap',
        data: [{ name: 'Empty' }],
      }));
      const data = (result.series as ObjArray)[0].data as ObjArray;
      expect(data[0].value).toBe(0);
    });
  });

  describe('options: conditionalStyles', () => {
    it('applies per-point itemStyle.color for line chart based on above threshold', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [
          { x: 'A', y: 10 },
          { x: 'B', y: 30 },
          { x: 'C', y: 50 },
        ],
        options: {
          conditionalStyles: [{ field: 'y', above: 25, color: 'red' }],
        },
      }));
      const series = result.series as ObjArray;
      const data = series[0].data as unknown[];
      // A (10) stays plain
      expect(data[0]).toBe(10);
      // B (30) and C (50) get conditional color
      expect(data[1]).toEqual({ value: 30, itemStyle: { color: 'red' } });
      expect(data[2]).toEqual({ value: 50, itemStyle: { color: 'red' } });
    });

    it('applies below threshold', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [
          { x: 'A', y: 10 },
          { x: 'B', y: 30 },
        ],
        options: {
          conditionalStyles: [{ field: 'y', below: 20, color: 'blue' }],
        },
      }));
      const series = result.series as ObjArray;
      const data = series[0].data as unknown[];
      expect(data[0]).toEqual({ value: 10, itemStyle: { color: 'blue' } });
      expect(data[1]).toBe(30);
    });

    it('applies range (above + below) threshold', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [
          { x: 'A', y: 10 },
          { x: 'B', y: 30 },
          { x: 'C', y: 50 },
        ],
        options: {
          conditionalStyles: [{ field: 'y', above: 20, below: 40, color: 'orange' }],
        },
      }));
      const series = result.series as ObjArray;
      const data = series[0].data as unknown[];
      expect(data[0]).toBe(10);
      expect(data[1]).toEqual({ value: 30, itemStyle: { color: 'orange' } });
      expect(data[2]).toBe(50);
    });

    it('first matching rule wins', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [{ x: 'A', y: 90 }],
        options: {
          conditionalStyles: [
            { field: 'y', above: 80, color: 'red' },
            { field: 'y', above: 50, color: 'yellow' },
          ],
        },
      }));
      const series = result.series as ObjArray;
      const data = series[0].data as unknown[];
      expect(data[0]).toEqual({ value: 90, itemStyle: { color: 'red' } });
    });

    it('supports symbol and symbolSize overrides', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [{ x: 'A', y: 90 }],
        options: {
          conditionalStyles: [{ field: 'y', above: 50, color: 'red', symbol: 'triangle', symbolSize: 12 }],
        },
      }));
      const series = result.series as ObjArray;
      const data = series[0].data as unknown[];
      const point = data[0] as Obj;
      expect(point.value).toBe(90);
      expect((point.itemStyle as Obj).color).toBe('red');
      expect(point.symbol).toBe('triangle');
      expect(point.symbolSize).toBe(12);
    });

    it('works with bar chart', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [
          { x: 'A', y: 10 },
          { x: 'B', y: 50 },
        ],
        options: {
          conditionalStyles: [{ field: 'y', above: 25, color: 'red' }],
        },
      }));
      const series = result.series as ObjArray;
      const data = series[0].data as unknown[];
      expect(data[0]).toBe(10);
      expect(data[1]).toEqual({ value: 50, itemStyle: { color: 'red' } });
    });

    it('works with area chart', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.area',
        data: [
          { x: 'A', y: 10 },
          { x: 'B', y: 50 },
        ],
        options: {
          conditionalStyles: [{ field: 'y', above: 25, color: 'red' }],
        },
      }));
      const series = result.series as ObjArray;
      expect(series[0].areaStyle).toBeDefined();
      const data = series[0].data as unknown[];
      expect(data[0]).toBe(10);
      expect(data[1]).toEqual({ value: 50, itemStyle: { color: 'red' } });
    });

    it('does nothing when no rules match', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [{ x: 'A', y: 10 }],
        options: {
          conditionalStyles: [{ field: 'y', above: 100, color: 'red' }],
        },
      }));
      const series = result.series as ObjArray;
      const data = series[0].data as unknown[];
      expect(data[0]).toBe(10);
    });

    it('supports conditionalStyles for scatter points', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.scatter',
        data: [
          { x: 1, y: 10, temp: 5 },
          { x: 2, y: 20, temp: 95 },
        ],
        mapping: { x: 'x', y: 'y' },
        options: {
          conditionalStyles: [{ field: 'temp', above: 80, color: 'red' }],
        },
      }));
      const series = result.series as ObjArray;
      const data = series[0].data as unknown[];
      expect(data[0]).toEqual([1, 10]);
      expect(data[1]).toEqual({ value: [2, 20], itemStyle: { color: 'red' } });
    });

    it('ignores rules when field does not exist in data', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [{ x: 'A', y: 10 }],
        options: {
          conditionalStyles: [
            { field: 'temp', below: 20, color: 'blue' },
          ],
        },
      }));
      const series = result.series as ObjArray;
      // 'temp' field doesn't exist → rule should NOT match
      expect(series[0].data).toEqual([10]);
    });

    it('scatter conditionalStyles with opacity mapping merges both', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.scatter',
        data: [
          { x: 1, y: 10, temp: 95, score: 50 },
          { x: 2, y: 20, temp: 30, score: 80 },
        ],
        mapping: { x: 'x', y: 'y', opacity: 'score' },
        options: {
          conditionalStyles: [
            { field: 'temp', above: 80, color: 'red' },
          ],
        },
      }));
      const series = result.series as ObjArray;
      const points = series[0].data as { value: number[]; itemStyle: { color?: string; opacity?: number } }[];
      // First point: temp=95 > 80 → red + opacity from score
      expect(points[0].itemStyle.color).toBe('red');
      expect(points[0].itemStyle.opacity).toBeDefined();
      // Second point: temp=30, no match → only opacity
      expect(points[1].itemStyle.color).toBeUndefined();
      expect(points[1].itemStyle.opacity).toBeDefined();
    });
  });

  describe('chart.histogram', () => {
    it('auto-bins flat number array using Sturges rule', () => {
      const values = [2, 5, 8, 12, 15, 18, 22, 25, 28, 31, 35, 38, 42, 45, 48, 52, 55, 58, 62, 65];
      const result = toEChartsOption(spec({
        widget: 'chart.histogram',
        data: values as unknown as Record<string, unknown>[],
      }));
      const xAxis = result.xAxis as Obj;
      expect(xAxis.type).toBe('category');
      const categories = xAxis.data as string[];
      // Sturges: ceil(log2(20)+1) = 6
      expect(categories.length).toBe(6);
      const series = result.series as ObjArray;
      expect(series[0].type).toBe('bar');
      expect(series[0].barCategoryGap).toBe('0%');
      const counts = series[0].data as number[];
      expect(counts.reduce((a: number, b: number) => a + b, 0)).toBe(20);
    });

    it('accepts object array with mapping.value', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.histogram',
        data: [
          { score: 55 }, { score: 62 }, { score: 71 },
          { score: 78 }, { score: 83 }, { score: 91 },
        ],
        mapping: { value: 'score' },
      }));
      const series = result.series as ObjArray;
      expect(series[0].type).toBe('bar');
    });

    it('auto-infers value field from first number field', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.histogram',
        data: [
          { name: 'a', val: 10 },
          { name: 'b', val: 20 },
          { name: 'c', val: 30 },
          { name: 'd', val: 40 },
        ],
      }));
      expect(result.series).toBeDefined();
    });

    it('supports options.bins to override auto bin count', () => {
      const values = [10, 20, 30, 40, 50, 60, 70, 80];
      const result = toEChartsOption(spec({
        widget: 'chart.histogram',
        data: values as unknown as Record<string, unknown>[],
        options: { bins: 4 },
      }));
      const categories = (result.xAxis as Obj).data as string[];
      expect(categories.length).toBe(4);
    });

    it('supports referenceLines', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.histogram',
        data: [10, 20, 30, 40, 50] as unknown as Record<string, unknown>[],
        options: {
          referenceLines: [
            { axis: 'y', value: 2, label: 'Avg', color: 'red' },
          ],
        },
      }));
      const series = result.series as ObjArray;
      expect(series[0].markLine).toBeDefined();
    });

    it('returns empty for empty data', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.histogram',
        data: [] as unknown as Record<string, unknown>[],
      }));
      expect(result).toEqual({});
    });

    it('extends the X-axis domain to cover out-of-domain x referenceLines', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.histogram',
        data: [9.9, 9.95, 10.0, 10.05, 10.1] as unknown as Record<string, unknown>[],
        options: {
          bins: 6,
          referenceLines: [
            { axis: 'x', value: 9.5, label: 'LSL' },
            { axis: 'x', value: 10.5, label: 'USL' },
            { axis: 'x', value: 10.0, label: 'Mean' },
          ],
        },
      }));
      const labels = (result.xAxis as Obj).data as string[];
      const firstLo = Number(labels[0].split('–')[0]);
      const lastHi = Number(labels[labels.length - 1].split('–')[1]);
      expect(firstLo).toBeCloseTo(9.5, 5);
      expect(lastHi).toBeCloseTo(10.5, 5);
    });

    it('places x referenceLines at distinct bin-index coordinates, not the same clamped edge', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.histogram',
        data: [9.9, 9.95, 10.0, 10.05, 10.1] as unknown as Record<string, unknown>[],
        options: {
          bins: 6,
          referenceLines: [
            { axis: 'x', value: 9.5, label: 'LSL' },
            { axis: 'x', value: 10.5, label: 'USL' },
            { axis: 'x', value: 10.0, label: 'Mean' },
          ],
        },
      }));
      const series = result.series as ObjArray;
      const markLineData = (series[0].markLine as Obj).data as Obj[];
      const coords = markLineData.map((d) => d.xAxis as number);
      coords.forEach((c) => expect(Number.isFinite(c)).toBe(true));
      // the bug had all three collapse onto the same clamped edge index
      expect(new Set(coords).size).toBe(3);
    });

    it('produces distinguishable bin labels for bin widths under 0.1', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.histogram',
        data: [9.7, 9.75, 9.8, 9.85, 9.9] as unknown as Record<string, unknown>[],
        options: { bins: 10 },
      }));
      const labels = (result.xAxis as Obj).data as string[];
      for (const label of labels) {
        const [lo, hi] = label.split('–');
        expect(lo).not.toBe(hi);
      }
    });

    it('formats bin labels as range with en-dash', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.histogram',
        data: [0, 10, 20, 30] as unknown as Record<string, unknown>[],
        options: { bins: 2 },
      }));
      const labels = (result.xAxis as Obj).data as string[];
      expect(labels[0]).toContain('\u2013'); // en-dash
    });
  });

  describe('chart-level options', () => {
    it('hides legend when options.legend is false', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [
          { cat: 'A', v1: 10, v2: 20 },
        ],
        mapping: { x: 'cat', y: ['v1', 'v2'] },
        options: { legend: false },
      }));
      expect((result.legend as Obj).show).toBe(false);
    });

    it('hides grid lines when options.grid is false', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ cat: 'A', val: 10 }],
        options: { grid: false },
      }));
      expect(((result.xAxis as Obj).splitLine as Obj)?.show).toBe(false);
      expect(((result.yAxis as Obj).splitLine as Obj)?.show).toBe(false);
    });

    it('disables animation when options.animate is false', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ cat: 'A', val: 10 }],
        options: { animate: false },
      }));
      expect(result.animation).toBe(false);
    });

    it('applies custom colors from options.colors', () => {
      const colors = ['#ff0000', '#00ff00', '#0000ff'];
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ cat: 'A', val: 10 }],
        options: { colors },
      }));
      expect(result.color).toEqual(colors);
    });

    it('does not set animation when animate is not false', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ cat: 'A', val: 10 }],
      }));
      expect(result.animation).toBeUndefined();
    });
  });

  describe('axis format (xFormat / yFormat)', () => {
    it('writes the chart unit after each figure on the value axis — on whichever side it is', () => {
      const fmt = (options: Record<string, unknown>, axis: 'xAxis' | 'yAxis') => {
        const result = toEChartsOption(spec({ widget: 'chart.bar', data: [{ cat: 'A', val: 50 }], options }));
        return ((result[axis] as Record<string, unknown>).axisLabel as Record<string, unknown>).formatter as (v: number) => string;
      };
      expect(fmt({ unit: 'kg' }, 'yAxis')(1250)).toBe('1,250\u00a0kg');
      expect(fmt({ unit: 'kg', yFormat: 'number:1' }, 'yAxis')(50)).toBe('50.0\u00a0kg');
      expect(fmt({ unit: 'kg', horizontal: true }, 'xAxis')(50)).toBe('50\u00a0kg');
    });

    it('spaces the ticks of a value axis no closer than its fixed digits can tell apart', () => {
      const axis = (options: Record<string, unknown>, key: 'xAxis' | 'yAxis' = 'yAxis') =>
        (toEChartsOption({ widget: 'chart.line', data: [{ h: 'a', v: 0 }, { h: 'b', v: 2 }], mapping: { x: 'h', y: 'v' }, options })[key] as Record<string, unknown>).minInterval;
      expect(axis({ yFormat: 'number:0' })).toBe(1);
      expect(axis({ yFormat: 'percent:1', unit: 'x' })).toBe(0.1);
      expect(axis({ yFormat: '#,##0' })).toBe(1);
      expect(axis({ yFormat: '0%' })).toBe(0.01);
      expect(axis({ yFormat: 'number' })).toBeUndefined();
      expect(axis({})).toBeUndefined();
      // The spec's own spacing wins, and a category axis has none.
      expect(axis({ yFormat: 'number:0', echarts: { yAxis: { minInterval: 5 } } })).toBe(5);
      expect(axis({ xFormat: 'number:0' }, 'xAxis')).toBeUndefined();
    });

    it('applies yFormat with a currency', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ cat: 'A', val: 1000 }],
        options: { yFormat: 'currency:USD', locale: 'en-US' },
      }));
      const yAxis = result.yAxis as Record<string, unknown>;
      const formatter = (yAxis.axisLabel as Record<string, unknown>).formatter as (v: number) => string;
      expect(formatter(1000)).toBe('$1,000.00');
    });

    it('applies yFormat compact — a currency too', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ cat: 'A', val: 1 }],
        options: { yFormat: 'compact', xFormat: 'compact:KRW', horizontal: false, locale: 'en-US' },
      }));
      const fmt = (axis: unknown) => ((axis as Record<string, unknown>).axisLabel as Record<string, unknown>).formatter as (v: number) => string;
      expect(fmt(result.yAxis)(1_234_567)).toBe('1.2M');
    });

    it('applies yFormat with currency type', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ cat: 'A', val: 10000 }],
        options: { yFormat: 'currency:KRW', locale: 'ko-KR' },
      }));
      const yAxis = result.yAxis as Record<string, unknown>;
      const formatter = (yAxis.axisLabel as Record<string, unknown>).formatter as (v: number) => string;
      const formatted = formatter(10000);
      expect(formatted).toContain('10,000');
    });

    it('applies yFormat with percent type (axis values are display units)', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [{ month: 'Jan', rate: 73 }],
        options: { yFormat: 'percent' },
      }));
      const yAxis = result.yAxis as Record<string, unknown>;
      const formatter = (yAxis.axisLabel as Record<string, unknown>).formatter as (v: number) => string;
      expect(formatter(73)).toBe('73%');
    });

    it('does not read an axis format written as the old object', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ cat: 'Jan', val: 10 }],
        options: { xFormat: { prefix: '2024-' }, yFormat: { type: 'percent' } },
      }));
      const xAxis = result.xAxis as Record<string, unknown>;
      expect((xAxis.axisLabel as Record<string, unknown> | undefined)?.formatter).toBeUndefined();
    });

    it('applies yFormat with number type and decimals', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ cat: 'A', val: 3.14159 }],
        options: { yFormat: 'number:1' },
      }));
      const yAxis = result.yAxis as Record<string, unknown>;
      const formatter = (yAxis.axisLabel as Record<string, unknown>).formatter as (v: number) => string;
      expect(formatter(3.14159)).toMatch(/3[.,]1/);
    });

    it('applies yFormat to scatter value axes', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.scatter',
        data: [{ x: 1, y: 50 }],
        mapping: { x: 'x', y: 'y' },
        options: { yFormat: 'number:1' },
      }));
      const yAxis = result.yAxis as Record<string, unknown>;
      const formatter = (yAxis.axisLabel as Record<string, unknown>).formatter as (v: number) => string;
      expect(formatter(50)).toBe('50.0');
    });

    it('without format options a value axis gets the locale number default', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.bar',
        data: [{ cat: 'A', val: 10 }],
        options: { locale: 'de' },
      }));
      const yAxis = result.yAxis as Record<string, unknown>;
      const formatter = (yAxis.axisLabel as Record<string, unknown>).formatter as (v: number) => string;
      expect(formatter(1234.5)).toBe('1.234,5');
    });

    it('applies yFormat to dual y-axis (both value axes)', () => {
      const result = toEChartsOption(spec({
        widget: 'chart.line',
        data: [{ month: 'Jan', sales: 100, rate: 73 }],
        mapping: { x: 'month', y: ['sales', 'rate'] },
        options: {
          series: [{ }, { yAxisIndex: 1 }],
          yAxis: [{}, { type: 'value' }],
          yFormat: 'percent',
        },
      }));
      const yAxis = result.yAxis as Record<string, unknown>[];
      expect(Array.isArray(yAxis)).toBe(true);
      const formatter0 = (yAxis[0].axisLabel as Record<string, unknown>).formatter as (v: number) => string;
      expect(formatter0(100)).toBe('100%');
    });
  });
});

describe('a profile over uneven x — chart.line xAxisType: value (#1380)', () => {
  const profile = [{ t: 0, v: 25 }, { t: 62.5, v: 150 }, { t: 300, v: 25 }];

  it('🔴puts each point at its x on a value axis', () => {
    const o = toEChartsOption(spec({ widget: 'chart.line', data: profile, mapping: { x: 't', y: 'v' }, options: { xAxisType: 'value' } }));
    expect((o.xAxis as Obj).type).toBe('value');
    expect(((o.series as ObjArray)[0]).data).toEqual([[0, 25], [62.5, 150], [300, 25]]);
  });

  it('🔴a y reference line still widens the value axis', () => {
    const o = toEChartsOption(spec({ widget: 'chart.line', data: profile, mapping: { x: 't', y: 'v' },
      options: { xAxisType: 'value', referenceLines: [{ axis: 'y', value: 217 }] } }));
    expect(((o.series as ObjArray)[0]).markLine).toBeTruthy();
  });

  it('NEGATIVE — without it the x axis is categories, evenly spaced', () => {
    const o = toEChartsOption(spec({ widget: 'chart.line', data: profile, mapping: { x: 't', y: 'v' } }));
    expect((o.xAxis as Obj).type).toBe('category');
    expect(((o.series as ObjArray)[0]).data).toEqual([25, 150, 25]);
  });
});

describe('options.echarts series · axes merge element by element (#1380)', () => {
  it('🔴series: [{ type: \'line\' }] changes the generated series — data and the reference line stay', () => {
    const o = toEChartsOption(spec({ widget: 'chart.scatter', data: [{ t: 0, v: 25 }, { t: 62.5, v: 150 }, { t: 300, v: 25 }],
      mapping: { x: 't', y: 'v' },
      options: { referenceLines: [{ axis: 'y', value: 100 }], echarts: { series: [{ type: 'line' }] } } }));
    const s = (o.series as ObjArray)[0];
    expect(s.type).toBe('line');
    expect((s.data as unknown[]).length).toBe(3);
    expect(s.markLine).toBeTruthy();
  });

  it('🔴yAxis: [{ name }] merges onto the generated axis', () => {
    const o = toEChartsOption(spec({ widget: 'chart.line', data: [{ x: 'a', y: 1 }], mapping: { x: 'x', y: 'y' },
      options: { echarts: { yAxis: [{ name: '°C' }] } } }));
    const y = o.yAxis as Obj;
    expect(y.type).toBe('value');
    expect(y.name).toBe('°C');
  });

  it('extra passthrough series are appended', () => {
    const o = toEChartsOption(spec({ widget: 'chart.line', data: [{ x: 'a', y: 1 }], mapping: { x: 'x', y: 'y' },
      options: { echarts: { series: [{}, { type: 'line', data: [2] }] } } }));
    expect((o.series as ObjArray).length).toBe(2);
    expect(((o.series as ObjArray)[0]).data).toEqual([1]);
  });
});

describe("a pie's legend", () => {
  // The legend's words are drawn in the label size, larger than the names beside the slices: measured as those, a long one
  // was taken for shorter than it stands and the two met.
  it('is measured in the size it is drawn in', () => {
    const data = [['Delivered', 40], ['In transit', 25], ['Waiting for parts', 15], ['Late', 12], ['Cancelled by customer', 8]].map(([s, n]) => ({ s, n }));
    const legendOf = (legendWidth: number) => {
      const option = toEChartsOption(spec({ widget: 'chart.pie', data, options: { donut: true } }), { width: 480, height: 300 },
        (text, part) => (part === 'legend' ? text.length * legendWidth : text.length * 4.6));
      return (option.legend as Obj).show;
    };
    expect(legendOf(5.8)).not.toBe(false);
    expect(legendOf(6.3)).toBe(false);
  });
});
