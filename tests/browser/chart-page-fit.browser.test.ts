/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, afterEach } from 'vitest';
import { cdp } from 'vitest/browser';
import '../../src/index.js';
import '../../src/charts.js';

/**
 * A chart fits the page it is on: its height comes from the page, long tick labels and a label beside the plot take the room
 * they need on a phone, and paper gets the whole chart in colours that read on white.
 */
type Shape = { type: string; style: { text?: string; fill?: unknown }; getBoundingRect(): { x: number; width: number }; getComputedTransform(): number[] | null };
type Chart = {
  getZr(): { storage: { getDisplayList(update?: boolean): Shape[] } };
  getWidth(): number; getHeight(): number;
  getOption(): { animation: boolean; color: string[]; textStyle: { color: string } };
  convertToPixel(finder: object, value: unknown): number;
};
type Host = HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };
const CDP = cdp() as unknown as { send(method: string, params: object): Promise<unknown> };

afterEach(async () => {
  document.body.replaceChildren();
  document.body.style.cssText = '';
  await CDP.send('Emulation.setEmulatedMedia', { media: '', features: [] });
});

async function mount(spec: object, style: string): Promise<{ host: Host; chart: Chart; canvas: HTMLCanvasElement }> {
  const host = document.createElement('u-widget') as Host;
  host.style.cssText = `display:block;${style}`;
  host.spec = spec;
  document.body.appendChild(host);
  const find = () => host.shadowRoot?.querySelector('uw-chart') as unknown as { _chart?: Chart; shadowRoot: ShadowRoot } | null;
  await expect.poll(() => find()?.shadowRoot.querySelector('canvas'), { timeout: 5000 }).toBeTruthy();
  await new Promise((r) => setTimeout(r, 150));
  return { host, chart: find()!._chart!, canvas: find()!.shadowRoot.querySelector('canvas')! };
}

const bars = { widget: 'chart.bar', data: [{ m: 'Jan', v: 3 }, { m: 'Feb', v: 5 }], options: { animate: false } };

describe('the height of a chart', () => {
  it('is 300px, or what any ancestor sets', async () => {
    expect((await mount(bars, 'width:600px')).chart.getHeight()).toBe(300);
    document.body.replaceChildren();
    document.body.style.setProperty('--u-widget-chart-height', '520px');
    expect((await mount(bars, 'width:600px')).chart.getHeight()).toBe(520);
  });
});

describe('a phone-wide chart', () => {
  const texts = (chart: Chart, match: RegExp) => chart.getZr().storage.getDisplayList(true)
    .filter((s) => s.type === 'tspan' && match.test(s.style.text ?? ''))
    .map((s) => {
      const r = s.getBoundingRect();
      const m = s.getComputedTransform() ?? [1, 0, 0, 1, 0, 0];
      return { left: r.x * m[0] + m[4], right: (r.x + r.width) * m[0] + m[4] };
    }).sort((a, b) => a.left - b.left);

  it('leaves out ticks of a value x axis that have no room', async () => {
    const { chart } = await mount({
      widget: 'chart.line', data: [2, 3, 4, 5, 6, 7].map((n) => ({ x: n * 100000, y: n })), mapping: { x: 'x', y: 'y' },
      options: { xAxisType: 'value', animate: false, locale: 'de', echarts: { xAxis: { min: 200000, max: 700000, interval: 50000 } } },
    }, 'width:328px;height:320px');
    const ticks = texts(chart, /^\d{3}\.000$/);
    expect(ticks.length).toBeGreaterThan(1);
    for (let i = 1; i < ticks.length; i++) expect(ticks[i].left).toBeGreaterThanOrEqual(ticks[i - 1].right);
  });

  it('gives a label beside the plot the width of its words, not more', async () => {
    const label = 'Verbrennung 2. Grades';
    const { chart } = await mount({
      widget: 'chart.line', data: [3, 2.5, 1, 1.5, 3].map((y, i) => ({ x: `${i * 100}`, y })), mapping: { x: 'x', y: 'y' },
      options: { animate: false, referenceLines: [{ value: 1.2, axis: 'y', label }] },
    }, 'width:328px;height:320px');
    const [words] = texts(chart, new RegExp(label));
    expect(words.right).toBeLessThanOrEqual(328);
    expect(words.right).toBeGreaterThan(328 - 30);
    // The plot has the rest: it ends where the words begin, whatever their width in this system's font.
    const [first, last] = [0, 4].map((at) => chart.convertToPixel({ xAxisIndex: 0 }, at));
    const plotEnd = last + (last - first) / 8;
    expect(words.left - plotEnd).toBeGreaterThanOrEqual(0);
    expect(words.left - plotEnd).toBeLessThan(16);
  });
});

describe('a printed chart', () => {
  const dark = async () => {
    const made = await mount({ ...bars, options: {} }, 'width:1200px');
    made.host.setAttribute('theme', 'dark');
    await made.host.updateComplete;
    // A spec of its own redraws with the dark tokens.
    made.host.spec = { ...bars, options: {} };
    await expect.poll(() => made.chart.getOption().textStyle.color).toBe('#e2e8f0');
    return made;
  };
  const ink = (canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    let blue = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 250 && data[i] === 0x4f && data[i + 1] === 0x46 && data[i + 2] === 0xe5) blue++;
    return blue / (canvas.width * canvas.height);
  };

  it('is redrawn for paper at once — its width, light colours, no animation — and for the screen afterwards', async () => {
    const { host, chart, canvas } = await dark();
    window.dispatchEvent(new Event('beforeprint'));
    // Read before anything else runs: the browser takes the page as it is when the event ends.
    expect(chart.getWidth()).toBe(Math.round(1200 * Math.min(1, 718 / document.documentElement.clientWidth)));
    expect(chart.getHeight()).toBe(300);
    expect(chart.getOption()).toMatchObject({ animation: false, textStyle: { color: '#1a1a2e' } });
    expect(ink(canvas), 'the bars stand at their full height').toBeGreaterThan(0.2);
    window.dispatchEvent(new Event('afterprint'));
    expect(host.getAttribute('theme')).toBe('dark');
    expect(chart.getWidth()).toBe(1200);
    expect(chart.getOption().textStyle.color).toBe('#e2e8f0');
  });

  it('takes the width a page gives, and leaves no theme on a widget that had none', async () => {
    const { host, chart } = await mount(bars, 'width:1200px;--u-widget-chart-print-width:640px');
    window.dispatchEvent(new Event('beforeprint'));
    expect(chart.getWidth()).toBe(640);
    window.dispatchEvent(new Event('afterprint'));
    expect(host.hasAttribute('theme')).toBe(false);
  });

  it('is fitted whole into a narrower place on paper', async () => {
    const { host, canvas } = await mount(bars, 'width:1200px');
    await CDP.send('Emulation.setEmulatedMedia', { media: 'print' });
    // What the page does on paper, without the canvas being drawn again.
    const chart = host.shadowRoot!.querySelector('uw-chart')!.shadowRoot!.querySelector<HTMLElement>('.chart-container')!;
    chart.style.width = '500px';
    expect(canvas.getBoundingClientRect().width).toBe(500);
    expect(canvas.getBoundingClientRect().height).toBe(300);
    expect(getComputedStyle(canvas).objectFit).toBe('contain');
  });

  it('keeps a chart in one piece, and a title with what it names', async () => {
    const host = document.createElement('u-widget') as Host;
    host.spec = { widget: 'compose', title: 'Report', description: 'December', children: [{ ...bars, title: 'Sales', description: 'per month' }] };
    document.body.appendChild(host);
    const all = (root: ShadowRoot, selector: string): Element[] => [...root.querySelectorAll(selector),
      ...[...root.querySelectorAll('*')].flatMap((el) => (el.shadowRoot ? all(el.shadowRoot, selector) : []))];
    await expect.poll(() => all(host.shadowRoot!, 'canvas').length).toBeGreaterThan(0);
    const [chart] = all(host.shadowRoot!, 'uw-chart');
    const heads = all(host.shadowRoot!, '[part="title"], [part="description"]');
    expect(heads).toHaveLength(4);
    expect(getComputedStyle(chart!).breakInside).toBe('auto');
    await CDP.send('Emulation.setEmulatedMedia', { media: 'print' });
    expect(getComputedStyle(chart!).breakInside).toBe('avoid');
    expect(heads.map((el) => getComputedStyle(el).breakAfter)).toEqual(['avoid', 'avoid', 'avoid', 'avoid']);
  });

  it('dark widgets print with the light tokens', async () => {
    const { host } = await mount(bars, 'width:600px');
    host.setAttribute('theme', 'dark');
    const text = () => getComputedStyle(host).getPropertyValue('--u-widget-text').trim();
    expect(text()).toBe('#e2e8f0');
    await CDP.send('Emulation.setEmulatedMedia', { media: 'print' });
    expect(text()).toBe('#1a1a2e');
  });
});
