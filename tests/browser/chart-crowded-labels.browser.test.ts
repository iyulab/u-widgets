/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, afterEach } from 'vitest';
import '../../src/index.js';
import '../../src/charts.js';

// Figures the chart writes on its marks, where the marks leave no room for them: a segment of zero in a stacked bar wrote
// «0» over its neighbour's edge, and two lines that end close together wrote their last values over each other.
type Rect = { x: number; y: number; width: number; height: number };
type Shape = { type: string; style: { text?: string }; getBoundingRect(): Rect; getComputedTransform(): number[] | null };
type Chart = { getZr(): { storage: { getDisplayList(update?: boolean): Shape[] } }; getWidth(): number };

afterEach(() => { document.body.replaceChildren(); });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function mount(spec: Record<string, unknown>, width = 640): Promise<{ widget: HTMLElement; texts: () => (Rect & { text: string })[] }> {
  const widget = document.createElement('u-widget') as HTMLElement & { spec: unknown; locale: string; updateComplete: Promise<unknown> };
  widget.style.cssText = `display:block;width:${width}px;height:320px`;
  widget.locale = 'ko';
  widget.spec = spec;
  document.body.appendChild(widget);
  await widget.updateComplete;
  const chart = () => (widget.shadowRoot!.querySelector('uw-chart') as unknown as { _chart?: Chart } | null)?._chart;
  for (let i = 0; i < 50 && !chart(); i++) await wait(40);
  await wait(150);
  /** The texts on the canvas; one moved off it is not drawn. */
  const texts = () => chart()!.getZr().storage.getDisplayList(true).filter((s) => s.type === 'tspan').map((s) => {
    const r = s.getBoundingRect();
    const m = s.getComputedTransform() ?? [1, 0, 0, 1, 0, 0];
    return { text: s.style.text!, x: r.x * m[0] + m[4], y: r.y * m[3] + m[5], width: r.width * m[0], height: r.height * m[3] };
  }).filter((t) => t.x + t.width > 0 && t.x < chart()!.getWidth());
  return { widget, texts };
}
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('the values in a stacked bar', () => {
  const spec = (horizontal: boolean) => ({
    widget: 'chart.bar',
    data: [{ m: 'A', a: 500, b: 200, c: 0, d: 3 }, { m: 'B', a: 410, b: 120, c: 90, d: 111 }],
    mapping: { x: 'm', y: ['a', 'b', 'c', 'd'] },
    options: { stack: true, horizontal, showLabel: true, animate: false, legend: false, valueAxisFormat: 'number:1' },
  });

  it.each([true, false])('are left out of a segment of zero and of one too narrow (horizontal: %s)', async (horizontal) => {
    const { texts } = await mount(spec(horizontal));
    const drawn = texts().map((t) => t.text);
    for (const value of ['500.0', '410.0', '120.0', '90.0', '111.0', '200.0']) expect(drawn, value).toContain(value);
    expect(drawn).not.toContain('3.0');
    // The axis writes one zero of its own.
    expect(drawn.filter((t) => t === '0.0')).toHaveLength(1);
  });
});

describe('the last values of lines that end close together', () => {
  const lines = (a: number, b: number) => ({
    widget: 'chart.line',
    data: [{ d: '1', a: 4, b: 9 }, { d: '2', a: 11, b: 28 }, { d: '3', a, b }],
    mapping: { x: 'd', y: ['a', 'b'] },
    options: { lastValue: true, animate: false, valueAxisFormat: 'number:1' },
  });

  it('do not overlap, and are laid out again when the chart is resized', async () => {
    const { widget, texts } = await mount(lines(18.2, 15.1));
    const pair = () => ['18.2', '15.1'].map((v) => texts().filter((t) => t.text === v));
    const check = () => {
      const [[upper, ...more], [lower, ...others]] = pair();
      expect([more, others]).toEqual([[], []]);
      expect(overlap(upper, lower), JSON.stringify([upper, lower])).toBe(false);
      expect(upper.y).toBeLessThan(lower.y);
      return lower.y - upper.y;
    };
    const near = check();
    widget.style.height = '1400px';
    widget.style.setProperty('--u-widget-chart-height', '1400px');
    await wait(300);
    // On a tall chart the points are far enough apart: both figures are over their points again.
    expect(check()).toBeGreaterThan(near);
  });
});

describe('a time axis in a Korean widget', () => {
  it('has no English month name', async () => {
    const { texts } = await mount({ widget: 'chart.gantt', data: [{ row: 'A', start: '2026-11-24', end: '2026-12-09' }], mapping: { y: 'row', start: 'start', end: 'end' }, options: { animate: false } });
    const drawn = texts().map((t) => t.text);
    expect(drawn).toContain('12월');
    expect(drawn.join(' ')).not.toMatch(/[A-Z][a-z]{2}/);
  });
});
