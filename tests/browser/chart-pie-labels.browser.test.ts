/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, afterEach } from 'vitest';
import '../../src/index.js';
import '../../src/charts.js';

// The names beside a pie stand on the page, not on a slice. Read from what is drawn (the canvas's display list).
type Drawn = {
  style: { text?: string; fill?: string; stroke?: string; lineWidth?: number };
  getBoundingRect(): { clone(): { x: number; width: number; applyTransform(m: unknown): void } };
  transform: unknown;
};
type Chart = { _chart?: { getZr(): { storage: { getDisplayList(update: boolean): Drawn[] } } } };

afterEach(() => { document.body.replaceChildren(); });

async function labels(width: number, options: Record<string, unknown> = {}) {
  const w = document.createElement('u-widget') as HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };
  w.style.cssText = `width:${width}px;--u-widget-text:#e2e8f0;--u-widget-bg:#0f172a`;
  w.spec = { widget: 'chart.pie', data: [{ s: 'Completed', n: 42 }, { s: 'In progress', n: 18 }, { s: 'Waiting for a spare part', n: 9 }], options: { donut: true, animate: false, legend: false, ...options } };
  document.body.appendChild(w);
  await w.updateComplete;
  const list = () => (w.shadowRoot!.querySelector('uw-chart') as unknown as Chart | null)?._chart?.getZr().storage.getDisplayList(true).filter((d) => d.style.text) ?? [];
  await expect.poll(() => list().length).toBeGreaterThanOrEqual(3);
  return list().map((d) => {
    const box = d.getBoundingRect().clone();
    if (d.transform) box.applyTransform(d.transform);
    return { text: d.style.text!, fill: d.style.fill, outlined: !!d.style.stroke && (d.style.lineWidth ?? 0) > 0, left: box.x, right: box.x + box.width };
  });
}

describe('the names beside a pie', () => {
  it.each([360, 400, 480])('stay on a canvas of %ipx, shortened where there is no room', async (width) => {
    for (const label of await labels(width)) {
      expect(label.left, label.text).toBeGreaterThanOrEqual(0);
      expect(label.right, label.text).toBeLessThanOrEqual(width);
    }
  });

  it('short names are whole on a canvas of 420px', async () => {
    expect((await labels(420)).map((l) => l.text)).toEqual(expect.arrayContaining(['Completed', 'In progress']));
  });

  it('are whole where there is room', async () => {
    expect((await labels(760)).map((l) => l.text)).toEqual(expect.arrayContaining(['Completed', 'In progress', 'Waiting for a spare part']));
  });

  it('are in the text colour without an outline; inside a slice they keep the colour that reads on it', async () => {
    for (const label of await labels(760)) expect(label).toMatchObject({ fill: '#e2e8f0', outlined: false });
    const inside = await labels(760, { echarts: { series: [{ label: { position: 'inside' } }] } });
    expect(inside.map((l) => l.fill)).not.toContain('#e2e8f0');
  });
});

describe('a pie and its legend', () => {
  type Box = { left: number; right: number; top: number; bottom: number };
  type Shape = Drawn & { type: string; shape?: { cx: number; cy: number; r: number } };
  const data = [['Delivered', 40], ['In transit', 25], ['Waiting for parts', 15], ['Late', 12], ['Cancelled by customer', 8]].map(([s, n]) => ({ s, n }));

  async function draw(width: number, height: number, options: Record<string, unknown> = {}, font = '') {
    const w = document.createElement('u-widget') as HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };
    w.style.cssText = `display:block;width:${width}px;--u-widget-chart-height:${height}px;--u-widget-chart-height-narrow:${height}px${font && `;--u-widget-font-family:${font}`}`;
    w.spec = { widget: 'chart.pie', data, options: { animate: false, ...options } };
    document.body.appendChild(w);
    await w.updateComplete;
    const list = () => ((w.shadowRoot!.querySelector('uw-chart') as unknown as Chart | null)?._chart?.getZr().storage.getDisplayList(true) ?? []) as Shape[];
    await expect.poll(() => list().filter((d) => d.type === 'sector').length).toBe(5);
    await new Promise((r) => setTimeout(r, 120));
    const texts = list().filter((d) => d.type === 'tspan' && d.style.text).map((d) => {
      const box = d.getBoundingRect().clone() as unknown as { x: number; y: number; width: number; height: number; applyTransform(m: unknown): void };
      if (d.transform) box.applyTransform(d.transform);
      return { text: d.style.text!, left: box.x, right: box.x + box.width, top: box.y, bottom: box.y + box.height };
    });
    return { texts, pie: list().find((d) => d.type === 'sector')!.shape! };
  }
  const meet = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const onPie = (t: Box, { cx, cy, r }: { cx: number; cy: number; r: number }) =>
    Math.hypot(Math.max(t.left - cx, 0, cx - t.right), Math.max(t.top - cy, 0, cy - t.bottom)) < r - 1;

  it.each([300, 340, 395, 440, 520, 640].flatMap((width) => [{}, { donut: true }, { showLabel: false }, { donut: true, legend: true }].map((options) => ({ width, options }))))(
    'do not stand on each other — $width px, $options', async ({ width, options }) => {
      const { texts, pie } = await draw(width, 300, options);
      for (const { s } of data) expect(texts.some((t) => t.text === s), String(s)).toBe(true);
      texts.forEach((t, i) => {
        expect(onPie(t, pie), `«${t.text}» on the pie`).toBe(false);
        for (const other of texts.slice(i + 1)) expect(meet(t, other), `«${t.text}» on «${other.text}»`).toBe(false);
      });
    });

  // The legend is set larger than the slices' names, so a wide typeface brings it nearer to them.
  it.each([480, 524, 532, 588])('nor in a wide typeface — %ipx', async (width) => {
    for (const options of [{}, { donut: true }]) {
      document.body.replaceChildren();
      const { texts } = await draw(width, 300, options, 'Courier New');
      texts.forEach((t, i) => {
        for (const other of texts.slice(i + 1)) expect(meet(t, other), `«${t.text}» on «${other.text}»`).toBe(false);
      });
    }
  });

  it('keep both where there is room, and the legend a spec places itself', async () => {
    expect((await draw(640, 300)).texts).toHaveLength(10);
    document.body.replaceChildren();
    expect((await draw(395, 300, { echarts: { legend: { orient: 'horizontal', top: 0, left: 'center' } } })).texts).toHaveLength(10);
  });

  it('the words in a donut\'s hole go with it', async () => {
    const { texts, pie } = await draw(395, 200, { donut: true, center: { label: 'Total', value: '100' } });
    expect(pie.cx).toBeGreaterThan(200);
    for (const word of ['Total', '100']) {
      const at = texts.find((t) => t.text === word)!;
      expect((at.left + at.right) / 2).toBeCloseTo(pie.cx, 0);
    }
  });
});
