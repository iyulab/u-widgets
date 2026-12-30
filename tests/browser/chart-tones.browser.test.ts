import { describe, it, expect, afterEach } from 'vitest';
import '../../src/index.js';
import '../../src/charts.js';

/** The tones of a chart's rows as they are painted. */
type Host = HTMLElement & { spec: Record<string, unknown> };
afterEach(() => { document.body.replaceChildren(); });

async function pixels(widget: string, data: unknown[], width = 500): Promise<{ tone: number; series: number }> {
  const host = document.createElement('u-widget') as unknown as Host;
  host.style.cssText = `display:block;width:${width}px;height:300px;--u-widget-tone-warn:#ff00ff;--u-widget-chart-color-1:#00ff00`;
  host.spec = { widget, data, mapping: { x: 'at', y: 'v', tone: 's' }, options: { animate: false } };
  document.body.append(host);
  const canvas = () => host.shadowRoot?.querySelector('uw-chart')?.shadowRoot?.querySelector('canvas');
  for (let i = 0; i < 50 && !canvas(); i++) await new Promise((r) => setTimeout(r, 40));
  await new Promise((r) => setTimeout(r, 200));
  const { width: w, height: h } = canvas()!;
  const px = canvas()!.getContext('2d')!.getImageData(0, 0, w, h).data;
  const count = (want: number[]) => {
    let n = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i + 3]! > 240 && want.every((v, c) => Math.abs(v - px[i + c]!) < 6)) n++;
    return n;
  };
  return { tone: count([255, 0, 255]), series: count([0, 255, 0]) };
}

describe('mapping.tone as painted', () => {
  it('fills the bar of a toned row in the theme\'s colour for it, and the others in the series\'', async () => {
    const { tone, series } = await pixels('chart.bar', [{ at: 'A', v: 5 }, { at: 'B', v: 5, s: 'warn' }]);
    expect(tone).toBeGreaterThan(2000);
    expect(Math.abs(tone - series) / tone).toBeLessThan(0.1);
  });

  it('marks the one point of a long line that asks for attention, in a narrow place too', async () => {
    const rows = (at: number) => Array.from({ length: 200 }, (_, i) => ({ at: `reading ${i}`, v: Math.sin(i / 20), s: i === at ? 'warn' : 'ok' }));
    for (const at of [77, 101]) {
      const { tone, series } = await pixels('chart.line', rows(at), 300);
      expect(tone).toBeGreaterThan(4);
      expect(series).toBeGreaterThan(200);
    }
  });
});
