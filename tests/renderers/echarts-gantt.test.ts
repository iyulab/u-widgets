// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { toEChartsOption } from '../../src/renderers/echarts-adapter.js';
import type { UWidgetSpec } from '../../src/core/types.js';

type Obj = Record<string, unknown>;
type ObjArray = Record<string, unknown>[];

function gantt(overrides: Partial<UWidgetSpec>): Obj {
  return toEChartsOption({ widget: 'chart.gantt', ...overrides } as UWidgetSpec);
}

/** A fake renderItem api: one x unit = 10px, one category band = 40px (row i centred at 40i + 20). */
function fakeApi(value: unknown[], color = '#123456') {
  return {
    value: (i: number) => value[i],
    coord: ([x, y]: [number, number]) => [x * 10, y * 40 + 20],
    size: ([dx, dy]: [number, number]) => [dx * 10, dy * 40],
    visual: (key: string) => (key === 'color' ? color : undefined),
  };
}

function render(series: Obj, dataIndex: number): Obj {
  const item = (series.data as ObjArray)[dataIndex];
  const renderItem = series.renderItem as (p: Obj, api: unknown) => Obj;
  return renderItem({ dataIndex }, fakeApi(item.value as unknown[]));
}

const SCHEDULE = [
  { machine: 'M2', job: 'J1', start: 0, end: 3 },
  { machine: 'M1', job: 'J2', start: 1, end: 4 },
  { machine: 'M2', job: 'J3', start: 3, end: 7 },
];

describe('chart.gantt texture', () => {
  const TIMELINE = [
    { row: 'A', start: 0, end: 3, how: '' },
    { row: 'A', start: 3, end: 5, how: 'hatch' },
    { row: 'A', start: 5, end: 8, how: 'Hatch, dashed' },
    { row: 'B', start: 0, end: 4, how: 'dashed' },
    { row: 'B', start: 4, end: 8, how: 'glow' },
  ];
  const LINES = expect.objectContaining({
    repeat: 'repeat',
    svgElement: expect.objectContaining({ tag: 'path', attrs: expect.objectContaining({ stroke: '#123456' }) }),
  });
  const style = (result: Obj, i: number) => (render((result.series as ObjArray)[0]!, i).style as Obj);

  it('draws an interval with no texture, or a word it does not know, as a plain bar — the colour filled', () => {
    const result = gantt({ data: TIMELINE, mapping: { y: 'row', start: 'start', end: 'end', texture: 'how' } });
    expect(style(result, 0)).toEqual({ fill: '#123456' });
    expect(style(result, 4)).toEqual({ fill: '#123456' });
    const none = gantt({ data: TIMELINE, mapping: { y: 'row', start: 'start', end: 'end' } });
    expect(style(none, 3)).toEqual({ fill: '#123456' });
  });

  it('draws `dashed` as a dashed outline in the colour with no fill — and `hatch` as lines in the colour, without a document too', () => {
    const result = gantt({ data: TIMELINE, mapping: { y: 'row', start: 'start', end: 'end', texture: 'how' } });
    expect(style(result, 3)).toEqual({ fill: 'transparent', stroke: '#123456', lineWidth: 1.5, lineDash: [4, 3] });
    expect(style(result, 1)).toEqual({ fill: LINES });
  });

  it('draws both words as a hatched interval with a dashed outline, whatever the case and the separator', () => {
    const result = gantt({ data: TIMELINE, mapping: { y: 'row', start: 'start', end: 'end', texture: 'how' } });
    expect(style(result, 2)).toEqual({ fill: LINES, stroke: '#123456', lineWidth: 1.5, lineDash: [4, 3] });
  });

  it('says the texture in the tooltip is not needed — the row, label and endpoints are what it names', () => {
    const result = gantt({ data: TIMELINE, mapping: { y: 'row', start: 'start', end: 'end', texture: 'how' } });
    const formatter = (result.tooltip as Obj).formatter as (p: Obj) => string;
    expect(formatter({ seriesIndex: 0, dataIndex: 1 })).toBe('A<br/>3 → 5');
  });
});

describe('chart.gantt', () => {
  it('draws one custom series of [row, start, end] intervals on a value axis', () => {
    const result = gantt({ data: SCHEDULE, mapping: { y: 'machine', start: 'start', end: 'end', label: 'job' } });
    const series = result.series as ObjArray;
    expect(series).toHaveLength(1);
    expect(series[0].type).toBe('custom');
    expect((series[0].data as ObjArray).map((d) => d.value)).toEqual([[0, 0, 3], [1, 1, 4], [0, 3, 7]]);
    expect(series[0].encode).toEqual({ x: [1, 2], y: 0 });
    expect((result.xAxis as Obj).type).toBe('value');
  });

  it('keeps rows top-to-bottom in first-appearance order — one inversion, not two', () => {
    const result = gantt({ data: SCHEDULE, mapping: { y: 'machine', start: 'start', end: 'end' } });
    const yAxis = result.yAxis as Obj;
    expect(yAxis.type).toBe('category');
    expect(yAxis.data).toEqual(['M2', 'M1']);
    expect(yAxis.inverse).toBe(true);
    // Row index in the data matches the axis position of its own category.
    const series = (result.series as ObjArray)[0];
    const values = (series.data as ObjArray).map((d) => d.value as number[]);
    SCHEDULE.forEach((row, i) => expect((yAxis.data as string[])[values[i][0]]).toBe(row.machine));
  });

  it('options.categories fixes the row order and keeps rows that have no intervals', () => {
    const result = gantt({
      data: SCHEDULE,
      mapping: { y: 'machine', start: 'start', end: 'end' },
      options: { categories: ['M1', 'M3'] },
    });
    // M3 has no interval but still shows; M2 is not listed and is appended in data order.
    expect((result.yAxis as Obj).data).toEqual(['M1', 'M3', 'M2']);
    const values = ((result.series as ObjArray)[0].data as ObjArray).map((d) => (d.value as number[])[0]);
    expect(values).toEqual([2, 0, 2]);
  });

  it('keeps overlapping intervals in one row as separate items on the same row', () => {
    const result = gantt({
      data: [{ r: 'A', s: 0, e: 5 }, { r: 'A', s: 2, e: 6 }],
      mapping: { y: 'r', start: 's', end: 'e' },
    });
    const values = ((result.series as ObjArray)[0].data as ObjArray).map((d) => d.value);
    expect(values).toEqual([[0, 0, 5], [0, 2, 6]]);
  });

  it('draws a zero-length interval as a visible sliver, not nothing', () => {
    const result = gantt({ data: [{ r: 'A', s: 4, e: 4 }], mapping: { y: 'r', start: 's', end: 'e' } });
    const shape = render((result.series as ObjArray)[0], 0).shape as Obj;
    expect(shape.width as number).toBeGreaterThanOrEqual(2);
    expect((shape.x as number) + (shape.width as number) / 2).toBeCloseTo(40, 5);
  });

  it('separates adjacent segments with a gap instead of letting them touch', () => {
    const result = gantt({ data: SCHEDULE, mapping: { y: 'machine', start: 'start', end: 'end' } });
    const series = (result.series as ObjArray)[0];
    const first = render(series, 0).shape as Obj; // M2 0→3
    const next = render(series, 2).shape as Obj; // M2 3→7
    expect((first.x as number) + (first.width as number)).toBeLessThan(next.x as number);
  });

  it('labels a segment inside the bar when mapped, truncated to the bar width', () => {
    const result = gantt({ data: SCHEDULE, mapping: { y: 'machine', start: 'start', end: 'end', label: 'job' } });
    const el = render((result.series as ObjArray)[0], 2);
    const text = el.textContent as Obj;
    expect((text.style as Obj).text).toBe('J3');
    expect((text.style as Obj).overflow).toBe('truncate');
    expect((text.style as Obj).width as number).toBeLessThan((el.shape as Obj).width as number);
  });

  it('omits the in-bar label when the bar is too narrow or showLabel is false', () => {
    const narrow = gantt({ data: [{ r: 'A', job: 'J1', s: 0, e: 1 }], mapping: { y: 'r', start: 's', end: 'e', label: 'job' } });
    expect(render((narrow.series as ObjArray)[0], 0).textContent).toBeUndefined();
    const off = gantt({ data: SCHEDULE, mapping: { y: 'machine', start: 'start', end: 'end', label: 'job' }, options: { showLabel: false } });
    expect(render((off.series as ObjArray)[0], 2).textContent).toBeUndefined();
  });

  it('mapping.color splits intervals into one series per group with a legend', () => {
    const result = gantt({
      data: [
        { r: 'M1', job: 'J1', s: 0, e: 2 },
        { r: 'M2', job: 'J2', s: 0, e: 3 },
        { r: 'M1', job: 'J2', s: 3, e: 8 },
      ],
      mapping: { y: 'r', start: 's', end: 'e', label: 'job', color: 'job' },
    });
    const series = result.series as ObjArray;
    expect(series.map((s) => s.name)).toEqual(['J1', 'J2']);
    expect((series[1].data as ObjArray).map((d) => d.value)).toEqual([[1, 0, 3], [0, 3, 8]]);
    expect((result.legend as Obj).data).toEqual(['J1', 'J2']);
    // Labels follow each series' own items.
    expect(((render(series[1], 1).textContent as Obj).style as Obj).text).toBe('J2');
  });

  it('uses a time axis when start/end are date strings', () => {
    const result = gantt({
      data: [{ task: 'Design', from: '2026-01-01', to: '2026-01-10' }],
      mapping: { y: 'task', start: 'from', end: 'to' },
    });
    expect((result.xAxis as Obj).type).toBe('time');
    expect(((result.xAxis as Obj).axisLabel as Obj).hideOverlap).toBe(true);
    const value = ((result.series as ObjArray)[0].data as ObjArray)[0].value as number[];
    expect(value).toEqual([0, new Date(2026, 0, 1).getTime(), new Date(2026, 0, 10).getTime()]);
  });

  it('🔴a date alone starts at its local midnight in any time zone — not UTC midnight (west of UTC: the evening before)', () => {
    const original = process.env.TZ;
    try {
      for (const tz of ['America/New_York', 'Asia/Seoul']) {
        process.env.TZ = tz;
        const result = gantt({
          data: [{ task: 'Design', from: '2026-01-01', to: '2026-01-10T12:00:00Z' }],
          mapping: { y: 'task', start: 'from', end: 'to' },
        });
        const [, start, end] = ((result.series as ObjArray)[0].data as ObjArray)[0].value as number[];
        const day = new Date(start);
        expect([day.getDate(), day.getHours()], tz).toEqual([1, 0]);
        expect(end, tz).toBe(Date.UTC(2026, 0, 10, 12));
      }
    } finally {
      process.env.TZ = original;
    }
  });

  it('draws referenceLines on the value/time axis at their data value', () => {
    const num = gantt({
      data: SCHEDULE,
      mapping: { y: 'machine', start: 'start', end: 'end' },
      options: { referenceLines: [{ axis: 'x', value: 7, label: 'Makespan' }] },
    });
    const markLine = (num.series as ObjArray)[0].markLine as Obj;
    expect((markLine.data as ObjArray)[0].xAxis).toBe(7);
    expect((markLine.data as ObjArray)[0].name).toBe('Makespan');

    const time = gantt({
      data: [{ task: 'Design', from: '2026-01-01', to: '2026-01-10' }],
      mapping: { y: 'task', start: 'from', end: 'to' },
      options: { referenceLines: [{ axis: 'x', value: '2026-01-05', label: 'Due' }] },
    });
    expect((((time.series as ObjArray)[0].markLine as Obj).data as ObjArray)[0].xAxis).toBe(Date.parse('2026-01-05'));
  });

  it('infers the mapping: first string → row, first two numbers → start/end, next string → label', () => {
    const result = gantt({ data: SCHEDULE });
    expect((result.yAxis as Obj).data).toEqual(['M2', 'M1']);
    const series = (result.series as ObjArray)[0];
    expect(((render(series, 0).textContent as Obj).style as Obj).text).toBe('J1');
  });

  it('skips rows without a finite start/end and draws end-before-start in order', () => {
    const result = gantt({
      data: [{ r: 'A', s: 5, e: 2 }, { r: 'B', s: null, e: 3 }, { r: 'C', s: 'x', e: 1 }],
      mapping: { y: 'r', start: 's', end: 'e' },
    });
    expect(((result.series as ObjArray)[0].data as ObjArray).map((d) => d.value)).toEqual([[0, 2, 5]]);
    // Rows are still listed — a row whose only interval is invalid is not silently dropped from the axis.
    expect((result.yAxis as Obj).data).toEqual(['A', 'B', 'C']);
  });

  it('tooltip shows row, label and start → end, with data text escaped', () => {
    const result = gantt({
      data: [{ r: '<b>M1</b>', job: 'J&1', s: 0, e: 3 }],
      mapping: { y: 'r', start: 's', end: 'e', label: 'job' },
    });
    const tooltip = result.tooltip as Obj;
    expect(tooltip.trigger).toBe('item');
    const series = (result.series as ObjArray)[0];
    const item = (series.data as ObjArray)[0];
    const html = (tooltip.formatter as (p: Obj) => string)({ seriesIndex: 0, dataIndex: 0, value: item.value, data: item });
    expect(html).toContain('&lt;b&gt;M1&lt;/b&gt;');
    expect(html).toContain('J&amp;1');
    expect(html).toContain('0 → 3');
  });

  it('xFormat date labels a time axis tick by its local calendar day, not a raw millisecond count', () => {
    const result = gantt({
      data: [{ task: 'Design', from: '2026-03-02', to: '2026-03-13' }],
      mapping: { y: 'task', start: 'from', end: 'to' },
      options: { xFormat: 'date' },
    });
    const formatter = ((result.xAxis as Obj).axisLabel as Obj).formatter as (v: number) => string;
    // ECharts places day ticks at local midnight — east of UTC that is the previous day in UTC.
    expect(formatter(new Date(2026, 2, 2).getTime())).toBe('2026-03-02');
    const tooltip = (result.tooltip as Obj).formatter as (p: Obj) => string;
    expect(tooltip({ seriesIndex: 0, dataIndex: 0 })).toContain('2026-03-02 → 2026-03-13');
  });

  it('puts an x reference line label at the top — the row axis is inverted, so its start is the top', () => {
    const result = gantt({
      data: SCHEDULE,
      mapping: { y: 'machine', start: 'start', end: 'end' },
      options: { referenceLines: [{ axis: 'x', value: 7, label: 'Makespan' }] },
    });
    const item = (((result.series as ObjArray)[0].markLine as Obj).data as ObjArray)[0];
    expect((item.label as Obj).position).toBe('start');
  });

  it('tags each segment with its spec.data row, across color groups and skipped rows', () => {
    const result = gantt({
      data: [
        { r: 'M1', job: 'J1', s: 0, e: 2 },
        { r: 'M2', job: 'J2', s: null, e: 3 },
        { r: 'M2', job: 'J2', s: 0, e: 3 },
        { r: 'M1', job: 'J1', s: 3, e: 5 },
      ],
      mapping: { y: 'r', start: 's', end: 'e', color: 'job' },
    });
    const series = result.series as ObjArray;
    expect((series[0].data as ObjArray).map((d) => d.rowIndex)).toEqual([0, 3]);
    expect((series[1].data as ObjArray).map((d) => d.rowIndex)).toEqual([2]);
  });

  it('draws intervals whose timestamps carry seven fraction digits and an offset', () => {
    const result = gantt({
      data: [{ r: 'A', s: '2026-12-28T10:09:23.5630036+09:00', e: '2026-12-28T11:00:00+09:00' }],
      mapping: { y: 'r', start: 's', end: 'e' },
    });
    expect((result.xAxis as Obj).type).toBe('time');
    const [, from, to] = ((result.series as ObjArray)[0].data as ObjArray)[0].value as number[];
    expect(from).toBe(Date.parse('2026-12-28T01:09:23.563Z'));
    expect(to).toBe(Date.parse('2026-12-28T02:00:00Z'));
  });

  it('says so when no interval can be drawn, and names what it read', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    gantt({ data: [{ r: 'A', s: 'soon', e: 'later' }], mapping: { y: 'r', start: 's', end: 'e' } });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/no interval is drawn.*"soon","later"/));
    warn.mockClear();
    gantt({ data: SCHEDULE, mapping: { y: 'machine', start: 'start', end: 'end' } });
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  describe('reference lines past the bars', () => {
    const mapping = { y: 'r', start: 's', end: 'e' };
    const at = (day: number) => new Date(2026, 11, day).getTime();
    const axis = (value: string, echarts?: Obj) => gantt({
      data: [{ r: 'A', s: '2026-12-10', e: '2026-12-20' }], mapping,
      options: { referenceLines: [{ axis: 'x', value, label: 'Due' }], ...(echarts && { echarts }) },
    }).xAxis as Obj;

    it('takes a time axis out to a line before the first bar, or after the last', () => {
      expect(axis('2026-12-05').min).toBeLessThan(at(5));
      expect(axis('2026-12-05').min).toBeGreaterThan(at(4));
      expect(axis('2026-12-05').max).toBeUndefined();
      expect(axis('2026-12-25').max).toBeGreaterThan(at(25));
      expect(axis('2026-12-25').min).toBeUndefined();
    });

    it('leaves the axis alone when the line is among the bars, and to a range the author gives', () => {
      expect(axis('2026-12-15')).not.toHaveProperty('min');
      expect(axis('2026-12-15')).not.toHaveProperty('max');
      expect(axis('2026-12-05', { xAxis: { min: at(1) } }).min).toBe(at(1));
    });

    it('takes a value axis out to a round number past the line', () => {
      const result = gantt({ data: SCHEDULE, mapping: { y: 'machine', start: 'start', end: 'end' }, options: { referenceLines: [{ axis: 'x', value: 12 }] } });
      expect((result.xAxis as Obj).max).toBe(13);
    });
  });

  it('returns an empty option when no row or interval fields can be found', () => {
    expect(gantt({ data: [{ a: 'x' }] })).toEqual({});
  });
});

describe('a gantt’s midnight tick', () => {
  const tick = (start: string, end: string, locale = 'en') => {
    const option = toEChartsOption({ widget: 'chart.gantt', data: [{ r: 'A', s: start, e: end }], mapping: { y: 'r', start: 's', end: 'e' }, options: { locale } });
    return (option.xAxis as { axisLabel: { formatter: (v: number, i: number) => string } }).axisLabel.formatter(new Date(2026, 11, 2).getTime(), 0);
  };
  it('is a date among hours, and a day’s number among days', () => {
    expect(tick('2026-12-01T20:00:00', '2026-12-02T10:00:00')).toBe('12/2');
    expect(tick('2026-12-01', '2026-12-20')).toBe('{d}');
  });
});
