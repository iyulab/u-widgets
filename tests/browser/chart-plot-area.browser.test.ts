/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, afterEach } from 'vitest';
import '../../src/index.js';
import '../../src/charts.js';

// The chart is a canvas: how much of its box is left between the axis words can be asked of the element only.
type Chart = HTMLElement & { plotArea: { x: number; y: number; width: number; height: number } | null };

afterEach(() => { document.body.replaceChildren(); });

async function draw(spec: unknown, height: number): Promise<Chart> {
  const w = document.createElement('u-widget') as HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };
  w.style.cssText = `display:block;width:400px;--u-widget-chart-height:${height}px`;
  w.spec = spec;
  document.body.appendChild(w);
  await w.updateComplete;
  const find = () => w.shadowRoot!.querySelector('uw-chart') as Chart | null;
  await expect.poll(() => find()?.shadowRoot?.querySelector('canvas') ?? null).not.toBeNull();
  return find()!;
}
const data = [{ name: 'a', value: 1 }, { name: 'b', value: 2 }];

describe('plotArea of <uw-chart>', () => {
  it('is the area between the axes, inside the chart, and shrinks with the box', async () => {
    const tall = await draw({ widget: 'chart.bar', data }, 300);
    const box = tall.getBoundingClientRect();
    const area = tall.plotArea!;
    expect(area.x).toBeGreaterThan(0);
    expect(area.width).toBeGreaterThan(200);
    expect(area.height).toBeGreaterThan(150);
    expect(area.y + area.height).toBeLessThan(box.height);
    const low = await draw({ widget: 'chart.bar', data }, 80);
    // The canvas follows the host's height a frame later.
    await expect.poll(() => low.plotArea!.height).toBeLessThan(80);
    expect(low.plotArea!.height).toBeGreaterThan(0);
  });

  it('is null for a chart without axes', async () => {
    expect((await draw({ widget: 'chart.pie', data }, 300)).plotArea).toBeNull();
  });
});
