/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, afterEach } from 'vitest';
import '../../src/index.js';
import '../../src/charts.js';

// ECharts writes an axis name beside the axis's end, and the plot gives up the name's whole width: on a phone the curve kept a
// third of the canvas. Its tooltip ran past the canvas near an edge, where the element clips it.
type Rect = { x: number; y: number; width: number; height: number };
type Shape = { type: string; style: { text?: string }; getBoundingRect(): Rect; getComputedTransform(): number[] | null };
type Chart = {
  getZr(): { storage: { getDisplayList(update?: boolean): Shape[] } };
  dispatchAction(a: object): void;
  convertToPixel(finder: object, value: unknown): number;
};
const NAME = 'Diskontierungssatz (%)';
/** Long enough that the tooltip fits on neither side of the middle of a phone's canvas. */
const SERIES = 'Kapitalwert der Investition';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

afterEach(() => { document.body.replaceChildren(); });

async function mount(options: Record<string, unknown>, width = 328): Promise<{ chart: Chart; root: ShadowRoot; host: HTMLElement }> {
  const host = document.createElement('u-widget') as HTMLElement & { spec: unknown };
  host.style.cssText = `display:block;width:${width}px;height:320px`;
  host.spec = {
    widget: 'chart.line',
    data: Array.from({ length: 11 }, (_, i) => ({ x: i * 5, [SERIES]: 40000 - i * 9000 })),
    mapping: { x: 'x', y: SERIES },
    options: { xAxisType: 'value', animate: false, ...options },
  };
  document.body.appendChild(host);
  const find = () => host.shadowRoot?.querySelector('uw-chart') as unknown as { _chart?: Chart; shadowRoot: ShadowRoot } | null;
  await expect.poll(() => !!find()?._chart, { timeout: 5000 }).toBe(true);
  await wait(150);
  return { chart: find()!._chart!, root: find()!.shadowRoot, host };
}

function box(chart: Chart, text: string): Rect {
  const [shape] = chart.getZr().storage.getDisplayList(true).filter((s) => s.type === 'tspan' && s.style.text === text);
  expect(shape, `«${text}» is drawn`).toBeTruthy();
  const r = shape.getBoundingRect();
  const m = shape.getComputedTransform() ?? [1, 0, 0, 1, 0, 0];
  return { x: r.x * m[0] + m[4], y: r.y * m[3] + m[5], width: r.width * m[0], height: r.height * m[3] };
}

const plotWidth = (chart: Chart) => chart.convertToPixel({ xAxisIndex: 0 }, 50) - chart.convertToPixel({ xAxisIndex: 0 }, 0);

describe('the name of an x axis', () => {
  it('stands under the tick labels and leaves the plot its width', async () => {
    const { chart } = await mount({ echarts: { xAxis: { name: NAME } } });
    expect(plotWidth(chart)).toBeGreaterThan(200);
    const name = box(chart, NAME);
    const tick = box(chart, '20');
    expect(name.y).toBeGreaterThanOrEqual(tick.y + tick.height);
    expect(name.y + name.height).toBeLessThanOrEqual(320);
  });

  it('stands where the spec puts it', async () => {
    const { chart } = await mount({ echarts: { xAxis: { name: NAME, nameLocation: 'end' } } });
    expect(plotWidth(chart)).toBeLessThan(160);
  });
});

describe('a tooltip', () => {
  it('stays on the canvas at every point', async () => {
    const { chart, root } = await mount({});
    const canvas = root.querySelector('canvas')!.getBoundingClientRect();
    for (const dataIndex of [0, 5, 10]) {
      chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex });
      await wait(500);
      const tip = [...root.querySelectorAll('div')].find((d) => d.style.position === 'absolute' && d.style.visibility !== 'hidden' && d.textContent)!;
      const { left, right } = tip.getBoundingClientRect();
      expect(left, `point ${dataIndex}`).toBeGreaterThanOrEqual(canvas.left - 0.5);
      expect(right, `point ${dataIndex}`).toBeLessThanOrEqual(canvas.right + 0.5);
    }
  });
});
