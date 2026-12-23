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

async function mount(width: number, referenceLines: object[]): Promise<{ widget: HTMLElement; chart: Chart; root: ShadowRoot }> {
  const widget = document.createElement('u-widget') as HTMLElement & { spec: unknown; locale: string; updateComplete: Promise<unknown> };
  widget.style.cssText = `display:block;width:${width}px;height:360px`;
  widget.locale = 'de';
  widget.spec = {
    widget: 'chart.line',
    data: Array.from({ length: 51 }, (_, x) => ({ x: x * 30, y: 100 - x * 3.5 })),
    mapping: { x: 'x', y: 'y' },
    options: { xAxisType: 'value', animate: false, referenceLines },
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
