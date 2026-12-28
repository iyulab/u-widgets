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
