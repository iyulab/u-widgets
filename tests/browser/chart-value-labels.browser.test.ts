/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, afterEach } from 'vitest';
import '../../src/index.js';
import '../../src/charts.js';

// The figures `showLabel` writes beside the bars are read on the page, so they take its text colour. Without a colour
// ECharts gave them one of its own and a contrasting outline — on a dark page, dark figures doubled by a white edge.
// Read from what is drawn (the canvas's display list), not from the option.
type Drawn = { style: { text?: string; fill?: string; stroke?: string; lineWidth?: number } };
type Chart = { _chart?: { getZr(): { storage: { getDisplayList(update: boolean): Drawn[] } } } };

afterEach(() => { document.body.replaceChildren(); });

async function drawnTexts(options: Record<string, unknown>, mapping: Record<string, unknown> = { x: 'm', y: 'v' }): Promise<Drawn['style'][]> {
  const w = document.createElement('u-widget') as HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };
  w.style.cssText = 'display:block;width:640px;height:360px;--u-widget-text:#e2e8f0;--u-widget-bg:#0f172a';
  w.spec = { widget: 'chart.bar', data: [{ m: 'A', v: 71, w: 12 }, { m: 'B', v: 83, w: 14 }], mapping, options: { showLabel: true, animation: false, ...options } };
  document.body.appendChild(w);
  await w.updateComplete;
  const list = () => (w.shadowRoot!.querySelector('uw-chart') as unknown as Chart | null)?._chart?.getZr().storage.getDisplayList(true) ?? [];
  for (let i = 0; i < 50 && !list().some((d) => d.style.text?.startsWith('71')); i++) await new Promise((r) => setTimeout(r, 40));
  return list().map((d) => d.style);
}
const outlined = (s: Drawn['style']) => !!s.stroke && (s.lineWidth ?? 0) > 0;

describe('the values written on a chart', () => {
  it.each([['upright', {}], ['horizontal', { horizontal: true }]])('beside the bars, %s, are in the text colour with no outline', async (_, options) => {
    const label = (await drawnTexts(options)).find((s) => s.text === '71')!;
    expect(label.fill).toBe('#e2e8f0');
    expect(outlined(label)).toBe(false);
  });

  it('a label colour given in options.echarts wins', async () => {
    const label = (await drawnTexts({ echarts: { series: [{ label: { show: true, position: 'top', color: '#ff0000' } }] } })).find((s) => s.text === '71')!;
    expect(label.fill).toBe('#ff0000');
  });

  it('inside a stacked bar keep the colour that reads on the bar', async () => {
    const label = (await drawnTexts({ stack: true }, { x: 'm', y: ['v', 'w'] })).find((s) => s.text === '71')!;
    expect(label.fill).not.toBe('#e2e8f0');
  });

  it('carry one percent sign when the format and the unit both name it', async () => {
    const texts = (await drawnTexts({ yFormat: 'percent', unit: '%' })).map((s) => s.text ?? '');
    expect(texts).toContain('71%');
    expect(texts.filter((t) => /%\s*%/.test(t))).toEqual([]);
  });
});

describe('the total of a stacked bar', () => {
  type Zr = { getDisplayList(update: boolean): (Drawn & { getBoundingRect(): { x: number; y: number; width: number; height: number }; transform?: number[] })[] };
  const data = [{ m: 'A', v: 70, w: 20, z: 5 }, { m: 'B', v: 40, w: 0, z: 0 }, { m: 'C', v: -10, w: -30, z: 0 }];
  async function draw(options: Record<string, unknown>) {
    const w = document.createElement('u-widget') as HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };
    w.style.cssText = 'display:block;width:480px;height:300px;--u-widget-text:#112233';
    w.spec = { widget: 'chart.bar', data, mapping: { x: 'm', y: ['v', 'w', 'z'] }, options: { stack: true, showLabel: 'total', echarts: { animation: false }, ...options } };
    document.body.appendChild(w);
    await w.updateComplete;
    const chart = (w.shadowRoot!.querySelector('uw-chart') as unknown as { _chart: { getZr(): { storage: Zr }; dispatchAction(a: unknown): void; getWidth(): number; getHeight(): number } })._chart;
    const texts = () => chart.getZr().storage.getDisplayList(true).filter((d) => d.style.text !== undefined).map((d) => {
      const r = d.getBoundingRect(); const m = d.transform ?? [1, 0, 0, 1, 0, 0];
      return { text: d.style.text!, fill: d.style.fill, x: r.x + m[4]!, y: r.y + m[5]!, width: r.width, height: r.height };
    });
    for (let i = 0; i < 50 && !texts().some((t) => t.text === '95'); i++) await new Promise((r) => setTimeout(r, 40));
    return { chart, texts };
  }

  it.each([['upright', {}], ['horizontal', { horizontal: true }]])('is written once, %s, whole on the canvas, in the text colour', async (_, options) => {
    const { chart, texts } = await draw(options);
    for (const total of ['95', '-40']) {
      const found = texts().filter((t) => t.text === total && t.fill === '#112233');
      expect(found, total).toHaveLength(1);
      expect(found[0]!.x).toBeGreaterThanOrEqual(0);
      expect(found[0]!.x + found[0]!.width).toBeLessThanOrEqual(chart.getWidth());
      expect(found[0]!.y).toBeGreaterThanOrEqual(0);
    }
    expect(texts().map((t) => t.text)).not.toContain('70');
  });

  it('follows the legend', async () => {
    const { chart, texts } = await draw({});
    chart.dispatchAction({ type: 'legendToggleSelect', name: 'w' });
    await new Promise((r) => setTimeout(r, 100));
    expect(texts().map((t) => t.text)).toContain('75');
    expect(texts().map((t) => t.text)).not.toContain('95');
  });

  it('is not a row of the tooltip', async () => {
    const { chart } = await draw({});
    chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: 0 });
    await new Promise((r) => setTimeout(r, 200));
    const tip = [...document.querySelectorAll('uw-chart, u-widget')].map((e) => (e.shadowRoot?.querySelector('uw-chart') ?? e).shadowRoot?.textContent ?? '').join(' ');
    expect(tip).toContain('70');
    expect(tip).not.toContain('series');
  });
});
