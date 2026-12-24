import { describe, it, expect, afterEach } from 'vitest';
import '../../src/index.js';
import '../../src/charts.js';

/** A waterfall as it is painted: its connectors, the colours a page gives its steps, and its names in a narrow place. */
type Host = HTMLElement & { spec: Record<string, unknown> };
type Rgb = [number, number, number];

const STEPS = [{ s: 'Sales', v: 100, t: 1 }, { s: 'Goods', v: -30 }, { s: 'Labour and materials', v: -20 }, { s: 'Fees', v: -10 }, { s: 'Result', v: 40, t: 1, k: 'accent' }];
let widget: Host;
afterEach(() => { document.body.replaceChildren(); });

async function mount(options: Record<string, unknown> = {}, style = '', width = 500): Promise<HTMLCanvasElement> {
  widget = document.createElement('u-widget') as unknown as Host;
  widget.style.cssText = `display:block;width:${width}px;height:300px;${style}`;
  widget.spec = { widget: 'chart.waterfall', data: STEPS, mapping: { x: 's', y: 'v', total: 't', tone: 'k' }, options: { animate: false, ...options } };
  document.body.append(widget);
  const canvas = () => widget.shadowRoot?.querySelector('uw-chart')?.shadowRoot?.querySelector('canvas');
  for (let i = 0; i < 50 && !canvas(); i++) await new Promise((r) => setTimeout(r, 40));
  await new Promise((r) => setTimeout(r, 200));
  return canvas()!;
}
const near = (a: Rgb, b: Rgb) => a.every((v, i) => Math.abs(v - b[i]) < 6);
/** The pixels of a colour, as [x, y] in the canvas's own pixels. */
function painted(canvas: HTMLCanvasElement, color: Rgb): [number, number][] {
  const { width, height } = canvas;
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height);
  const out: [number, number][] = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 240 && near([data[i], data[i + 1], data[i + 2]], color)) out.push([(i / 4) % width, Math.floor(i / 4 / width)]);
  }
  return out;
}

describe('chart.waterfall as painted', () => {
  it('takes the colours a page gives its steps, a mixed one too, and a row\'s tone over them', async () => {
    const canvas = await mount({}, '--u-widget-chart-total:#00ff00;--u-widget-chart-decrease:color-mix(in srgb, #ff0000 50%, white);--u-widget-tone-accent:#0000ff');
    expect(painted(canvas, [0, 255, 0]).length).toBeGreaterThan(500);
    expect(painted(canvas, [255, 128, 128]).length).toBeGreaterThan(500);
    expect(painted(canvas, [0, 0, 255]).length).toBeGreaterThan(500);
  });

  it('a connector stands in the gap between two bars, not over them', async () => {
    const canvas = await mount({ connectors: true }, '--u-widget-text-secondary:#ff00ff;--u-widget-chart-total:#00ff00;--u-widget-chart-decrease:#00ffff;--u-widget-tone-accent:#00ff00');
    const bars = [...painted(canvas, [0, 255, 0]), ...painted(canvas, [0, 255, 255])];
    const columns = new Set(bars.map(([x]) => x));
    // Names and ticks are in the same colour: only rows a bar reaches, right of the first bar.
    const first = Math.min(...columns);
    const top = Math.min(...bars.map(([, y]) => y));
    const foot = Math.max(...bars.map(([, y]) => y));
    const lines = painted(canvas, [255, 0, 255]).filter(([x, y]) => x > first && y >= top - 1 && y < foot - 2);
    expect(lines.length).toBeGreaterThan(20);
    expect(lines.filter(([x]) => columns.has(x - 1) && columns.has(x + 1))).toEqual([]);
  });

  it('writes every name in a narrow place, a long one on more lines', async () => {
    const wide = await mount({}, '--u-widget-text-secondary:#ff00ff', 900);
    const rows = (canvas: HTMLCanvasElement) => {
      const px = painted(canvas, [255, 0, 255]);
      const foot = Math.max(...px.map(([, y]) => y));
      return { foot, columns: new Set(px.filter(([, y]) => y > foot - canvas.height * 0.18).map(([x]) => Math.floor((x / canvas.width) * 5.8 - 0.8))) };
    };
    expect(rows(wide).columns.size).toBeGreaterThanOrEqual(5);
    document.body.replaceChildren();
    expect(rows(await mount({}, '--u-widget-text-secondary:#ff00ff', 340)).columns.size).toBeGreaterThanOrEqual(5);
  });
});
