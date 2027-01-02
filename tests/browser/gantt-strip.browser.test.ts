/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, afterEach } from 'vitest';
import '../../src/index.js';
import '../../src/charts.js';

// A band of intervals a few rows high, as it stands under a drawing or beside a trend: its bars were a few pixels high, and
// names were left out of its rows without a sign.
type Rect = { x: number; y: number; width: number; height: number };
type Shape = { type: string; style: { text?: string }; shape?: Rect; getBoundingRect(): Rect; getComputedTransform(): number[] | null };
type Chart = { getZr(): { storage: { getDisplayList(update?: boolean): Shape[] } }; getHeight(): number };

afterEach(() => { document.body.replaceChildren(); });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const at = (time: string) => `2026-12-02T${time}:00`;
const ROWS = ['EMS-1', 'BMS-1', 'GW-2', 'CRAC'];

async function strip(rows: number, width: number, height: number, now: string) {
  const widget = document.createElement('u-widget') as HTMLElement & { spec: unknown; locale: string; updateComplete: Promise<unknown> };
  const size = (px: number) => `display:block;width:${width}px;--u-widget-chart-height:${px}px;--u-widget-chart-height-narrow:${px}px`;
  widget.style.cssText = size(height);
  widget.locale = 'en';
  widget.spec = {
    widget: 'chart.gantt',
    data: ROWS.slice(0, rows).flatMap((lane) => [{ lane, from: at('00:00'), to: at('07:00') }, { lane, from: at('07:30'), to: at('14:10') }]),
    mapping: { y: 'lane', start: 'from', end: 'to' },
    options: { animate: false, referenceLines: [{ axis: 'x', value: at(now), label: 'Now' }] },
  };
  document.body.appendChild(widget);
  await widget.updateComplete;
  const chart = () => (widget.shadowRoot!.querySelector('uw-chart') as unknown as { _chart?: Chart } | null)?._chart;
  for (let i = 0; i < 50 && !chart(); i++) await wait(40);
  await wait(150);
  const shapes = () => chart()!.getZr().storage.getDisplayList(true);
  return {
    resize: async (px: number) => { widget.style.cssText = size(px); await wait(250); },
    texts: () => shapes().filter((s) => s.type === 'tspan').map((s) => {
      const r = s.getBoundingRect();
      const m = s.getComputedTransform() ?? [1, 0, 0, 1, 0, 0];
      return { text: s.style.text!, x: r.x * m[0]! + m[4]!, y: r.y * m[3]! + m[5]!, width: r.width * m[0]!, height: r.height * m[3]! };
    }),
    bars: () => shapes().filter((s) => s.type === 'rect' && s.shape!.width > 20 && s.shape!.height < chart()!.getHeight() - 30).map((s) => s.shape!.height),
    height: () => chart()!.getHeight(),
  };
}

describe('a gantt on a low canvas', () => {
  it.each([[1, 760, 44], [2, 760, 44], [4, 760, 62], [4, 340, 90], [4, 760, 130]])('names every one of %i rows, %i × %i px, and writes no tick under the line’s words', async (rows, width, height) => {
    for (const now of ['14:10', '12:05', '06:10']) {
      const { texts } = await strip(rows, width, height, now);
      const drawn = texts().filter((t) => t.text !== '');
      for (const name of ROWS.slice(0, rows)) expect(drawn.map((t) => t.text), `${now} ${name}`).toContain(name);
      const foot = drawn.filter((t) => !ROWS.includes(t.text));
      for (const t of drawn) expect(t.y + t.height, t.text).toBeLessThanOrEqual(height + 1);
      for (const [i, a] of foot.entries()) for (const b of foot.slice(i + 1)) expect(a.x < b.x + b.width && b.x < a.x + a.width, `${now}: ${a.text} and ${b.text}`).toBe(false);
    }
  });

  it('gives the rows most of its height', async () => {
    const { bars } = await strip(1, 760, 44, '14:10');
    expect(Math.min(...bars())).toBeGreaterThanOrEqual(10);
  });

  it('writes the words of a line above the plot again once it is made taller', async () => {
    const drawn = await strip(2, 760, 60, '12:05');
    const now = () => drawn.texts().find((t) => t.text === 'Now')!;
    expect(now().y).toBeGreaterThan(30);
    await drawn.resize(240);
    expect(drawn.height()).toBe(240);
    expect(now().y).toBeLessThan(30);
  });
});
