/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, afterEach } from 'vitest';
import '../../src/index.js';
import '../../src/charts.js';

// The labels of two vertical reference lines a few percent of the axis apart were written over each other, and the first
// line of the tooltip over a numeric x axis was in English grouping on a German page.
type Rect = { x: number; y: number; width: number; height: number };
type Shape = { type: string; style: { text?: string }; getBoundingRect(): Rect; getComputedTransform(): number[] | null; parent?: { type: string } };
type Chart = { getZr(): { storage: { getDisplayList(update?: boolean): Shape[] } }; dispatchAction(a: object): void; getOption(): { grid: { top: number }[] } };

afterEach(() => { document.body.replaceChildren(); });

const frames = async (ms = 60) => { await new Promise((r) => setTimeout(r, ms)); };

async function mount(width: number, referenceLines: object[], echarts?: object, data: object[] = Array.from({ length: 51 }, (_, x) => ({ x: x * 30, y: 100 - x * 3.5 }))): Promise<{ widget: HTMLElement; chart: Chart; root: ShadowRoot }> {
  const widget = document.createElement('u-widget') as HTMLElement & { spec: unknown; locale: string; updateComplete: Promise<unknown> };
  widget.style.cssText = `display:block;width:${width}px;height:360px`;
  widget.locale = 'de';
  widget.spec = {
    widget: 'chart.line',
    data,
    mapping: { x: 'x', y: 'y' },
    options: { xAxisType: 'value', animate: false, referenceLines, ...(echarts ? { echarts } : {}) },
  };
  document.body.appendChild(widget);
  await widget.updateComplete;
  const find = () => widget.shadowRoot!.querySelector('uw-chart') as unknown as { _chart?: Chart; shadowRoot: ShadowRoot } | null;
  for (let i = 0; i < 50 && !find()?._chart; i++) await frames(40);
  await frames(120);
  return { widget, chart: find()!._chart!, root: find()!.shadowRoot };
}

/** Where a text stands on the canvas. */
function box(chart: Chart, text: string): Rect {
  const found = chart.getZr().storage.getDisplayList(true).filter((s) => s.type === 'tspan' && s.style.text === text);
  expect(found.length, `«${text}» is drawn once`).toBe(1);
  const r = found[0].getBoundingRect();
  const m = found[0].getComputedTransform() ?? [1, 0, 0, 1, 0, 0];
  return { x: r.x * m[0] + m[4], y: r.y * m[3] + m[5], width: r.width * m[0], height: r.height * m[3] };
}

const overlap = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const near = [{ axis: 'x', value: 270, label: 'IRR' }, { axis: 'x', value: 300, label: 'Aktueller Zinssatz' }];

describe('labels of vertical reference lines', () => {
  it('stand side by side where the lines nearly meet, inside the canvas', async () => {
    const { chart } = await mount(400, near);
    const [left, right] = [box(chart, 'IRR'), box(chart, 'Aktueller Zinssatz')];
    expect(overlap(left, right), JSON.stringify([left, right])).toBe(false);
    expect(left.x + left.width).toBeLessThan(right.x);
    expect(Math.min(left.y, right.y)).toBeGreaterThanOrEqual(0);
  });

  it.each([['left', 30], ['right', 1470]])('a lone one near the %s edge stays on the canvas', async (_, value) => {
    const { chart } = await mount(328, [{ axis: 'x', value, label: 'Aktueller Zinssatz im Vergleich' }]);
    const { x, width } = box(chart, 'Aktueller Zinssatz im Vergleich');
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x + width).toBeLessThanOrEqual(328);
  });

  it('stack inside the canvas when three meet, and part again when the chart grows', async () => {
    const lines = [...near, { axis: 'x', value: 330, label: 'Zielzinssatz' }];
    const { widget, chart } = await mount(320, lines);
    const all = () => lines.map((l) => box(chart, l.label));
    const apart = (boxes: Rect[]) => boxes.every((a, i) => boxes.every((b, j) => i >= j || !overlap(a, b)));
    const narrow = all();
    expect(apart(narrow), JSON.stringify(narrow)).toBe(true);
    expect(Math.min(...narrow.map((b) => b.y))).toBeGreaterThanOrEqual(0);
    expect(new Set(narrow.map((b) => Math.round(b.y))).size).toBeGreaterThan(1);
    widget.style.width = '3000px';
    await frames(300);
    const wide = all();
    expect(apart(wide)).toBe(true);
    expect(Math.min(...wide.map((b) => b.y))).toBeGreaterThanOrEqual(0);
  });
});

describe('the tooltip over a numeric x axis', () => {
  it('writes the x value in the locale of the values under it', async () => {
    const { chart, root } = await mount(500, []);
    chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: 35 });
    await frames(200);
    const words = root.querySelector('.chart-container')!.textContent!;
    expect(words).toContain('1.050');
    expect(words).not.toContain('1,050');
    expect(words).toContain('-22,5');
  });
});

describe('a reference line near the left edge', () => {
  const drawn = (chart: Chart) => chart.getZr().storage.getDisplayList(true).filter((s) => s.type === 'tspan').map((s) => s.style.text);

  for (const [name, label] of [['Prozessgröße', 'Maximum'], ['Spannung (MPa)', 'Übergang (Cc)'], ['%', 'Optimaler Lastanteil']]) {
    it(`keeps its label «${label}» off the y axis name «${name}» above the plot`, async () => {
      const { chart } = await mount(328, [{ axis: 'x', value: 90, label }], { yAxis: { name } });
      const boxes = [box(chart, label), box(chart, name)];
      expect(overlap(boxes[0], boxes[1]), JSON.stringify([boxes, drawn(chart)])).toBe(false);
      expect(Math.min(...boxes.map((b) => b.y))).toBeGreaterThanOrEqual(0);
      expect(boxes[0].x).toBeGreaterThanOrEqual(0);
    });
  }

  it('leaves an axis name where it was when no label meets it', async () => {
    const top = async (lines: object[]) => {
      const { chart } = await mount(600, lines, { yAxis: { name: 'Spannung' } });
      const [name, tick] = [box(chart, 'Spannung'), box(chart, '120')];
      return tick.y - name.y;
    };
    expect(await top([{ axis: 'x', value: 900, label: 'Maximum' }])).toBeCloseTo(await top([{ axis: 'x', value: 900 }]), 0);
  });

  it('lifts the name over stacked labels, and lets it down when the chart grows', async () => {
    const lines = [60, 90, 120].map((value, i) => ({ axis: 'x', value, label: ['Aktueller Zinssatz', 'Zielzinssatz', 'Maximum'][i] }));
    const { widget, chart } = await mount(328, lines, { yAxis: { name: 'Prozessgröße' } });
    const all = () => ['Prozessgröße', ...lines.map((l) => l.label)].map((t) => box(chart, t));
    const apart = (boxes: Rect[]) => boxes.every((a, i) => boxes.every((b, j) => i >= j || !overlap(a, b)));
    const narrow = all();
    expect(apart(narrow), JSON.stringify(narrow)).toBe(true);
    expect(Math.min(...narrow.map((b) => b.y))).toBeGreaterThanOrEqual(0);
    const gap = box(chart, '120').y - narrow[0].y;
    widget.style.width = '4000px';
    await frames(300);
    expect(apart(all())).toBe(true);
    expect(box(chart, '120').y - all()[0].y).toBeLessThan(gap);
  });

  it('keeps off the name of an axis on the right', async () => {
    const { chart } = await mount(328, [{ axis: 'x', value: 1440, label: 'Maximum' }], { yAxis: { name: 'Prozessgröße', position: 'right' } });
    expect(overlap(box(chart, 'Maximum'), box(chart, 'Prozessgröße'))).toBe(false);
  });

  it('keeps the gap a spec gives', async () => {
    const { chart } = await mount(328, [{ axis: 'x', value: 90, label: 'Maximum' }], { yAxis: { name: 'Prozessgröße', nameGap: 40 } });
    expect(box(chart, '120').y - box(chart, 'Prozessgröße').y).toBeGreaterThan(40);
    expect(box(chart, '120').y - box(chart, 'Prozessgröße').y).toBeLessThan(56);
  });

  // The y axis stands on the zero of a measured x axis, and its name with it.
  const crossing = Array.from({ length: 15 }, (_, i) => ({ x: i * 5 - 30, y: 2 + i / 5 }));

  it('finds the name over the zero of an x axis that runs through it', async () => {
    const { chart } = await mount(328, [{ axis: 'x', value: 5, label: 'Aktuell' }], { yAxis: { name: 'Carnot-COP' } }, crossing);
    const boxes = [box(chart, 'Aktuell'), box(chart, 'Carnot-COP')];
    expect(overlap(boxes[0], boxes[1]), JSON.stringify(boxes)).toBe(false);
  });

  it('does not lift that name for a label at the left edge', async () => {
    const top = async (lines: object[]) => {
      const { chart } = await mount(600, lines, { yAxis: { name: 'COP' } }, crossing);
      return box(chart, '4').y - box(chart, 'COP').y;
    };
    expect(await top([{ axis: 'x', value: -28, label: 'Aktuell' }])).toBeCloseTo(await top([{ axis: 'x', value: 30, label: 'Aktuell' }]), 0);
  });
});
