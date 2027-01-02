/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, afterEach } from 'vitest';
import '../../src/index.js';
import '../../src/charts.js';
import { renderToSvgString } from '../../src/static.js';
import type { UWidgetSpec } from '../../src/core/types.js';

/** `renderToSvgString` draws what `<u-widget>` draws from the same spec: the two pictures are laid over each other, pixel by pixel. */

const WIDTH = 600;
const HEIGHT = 300;
const BG = { light: '#ffffff', dark: '#1e1e2e' };
type Theme = keyof typeof BG;

afterEach(() => { document.body.replaceChildren(); });
const settle = (ms: number) => new Promise((r) => setTimeout(r, ms));

function pixels(image: CanvasImageSource, theme: Theme): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDTH, HEIGHT];
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = BG[theme];
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.drawImage(image, 0, 0, WIDTH, HEIGHT);
  return ctx.getImageData(0, 0, WIDTH, HEIGHT).data;
}

async function widgetPixels(spec: UWidgetSpec, theme: Theme) {
  const widget = document.createElement('u-widget') as HTMLElement & { spec: unknown };
  widget.setAttribute('theme', theme);
  widget.style.cssText = `display:block;width:${WIDTH}px`;
  widget.spec = spec;
  document.body.append(widget);
  const canvas = () => widget.shadowRoot?.querySelector('uw-chart')?.shadowRoot?.querySelector('canvas');
  for (let i = 0; i < 50 && !canvas(); i++) await settle(40);
  await settle(150);
  return pixels(canvas()!, theme);
}

async function staticPixels(spec: UWidgetSpec, theme: Theme) {
  const image = new Image();
  image.src = URL.createObjectURL(new Blob([renderToSvgString(spec, { width: WIDTH, height: HEIGHT, theme })], { type: 'image/svg+xml' }));
  await image.decode();
  return pixels(image, theme);
}

/** The share of pixels that differ plainly. The same picture is not at zero: SVG sets a word up to a pixel lower than a canvas does. */
function apart(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let n = 0;
  for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 110) n++;
  return n / (a.length / 4);
}

const MONTHS = [{ m: 'Jan', a: 12, b: 9 }, { m: 'Feb', a: 19, b: 14 }, { m: 'Mar', a: 8, b: 11 }];
const chart = (widget: string, data: unknown, mapping: unknown, options: object = {}) => ({ widget, data, mapping, options: { animate: false, ...options } }) as UWidgetSpec;
const LONG = ['2026-11-05', '2026-11-06', '2026-11-07'].flatMap((day, i) => [{ day, line: 'A', n: 5 + i }, { day, line: 'B', n: 3 }]);
const SPECS = [
  chart('chart.bar', MONTHS, { x: 'm', y: ['a', 'b'] }, { showLabel: true, unit: 'kg' }),
  chart('chart.line', [{ x: 0, y: 0 }, { x: 0.1, y: 0.6 }, { x: 1, y: 1 }], { x: 'x', y: 'y' }, { xAxisType: 'value', referenceLines: [{ axis: 'x', value: 0.1, label: 'limit 10%' }, { axis: 'x', value: 0.14, label: 'target 14%' }] }),
  chart('chart.line', [{ t: '2026-11-06T08:00:00', v: 6 }, { t: '2026-11-06T09:00:00', v: 7 }, { t: '2026-11-06T12:00:00', v: 5 }], { x: 't', y: 'v' }, { xAxisType: 'time', referenceLines: [{ axis: 'x', value: '2026-11-06T09:00:00', to: '2026-11-06T12:00:00', label: 'Source down', style: 'hatch' }, { value: 5, to: 6, label: 'Normal' }] }),
  chart('chart.area', MONTHS, { x: 'm', y: 'a' }, { lastValue: true }),
  chart('chart.bar', LONG, { x: 'day', y: 'n', color: 'line' }, { stack: true, showLabel: 'total', referenceLines: [{ axis: 'x', value: '2026-11-06', label: 'Change' }] }),
  chart('chart.pie', MONTHS, { label: 'm', value: 'a' }, { donut: true, center: { label: 'Total', value: '39 kg' } }),
  chart('chart.radar', MONTHS, { axis: 'm', y: ['a', 'b'] }),
  chart('chart.waterfall', MONTHS, { x: 'm', y: 'a' }, { connectors: true, showLabel: true }),
  chart('chart.gantt', [{ r: 'A', s: 0, e: 4, k: 'hatch', l: 'Check' }, { r: 'B', s: 2, e: 9, k: 'dashed' }], { y: 'r', start: 's', end: 'e', texture: 'k', label: 'l' }),
];

describe('a static picture and the widget', () => {
  it.each(SPECS.flatMap((spec) => (['light', 'dark'] as const).map((theme) => [spec.widget, theme, spec] as const)))('%s, %s: the same picture', async (_, theme, spec) => {
    expect(apart(await widgetPixels(spec, theme), await staticPixels(spec, theme))).toBeLessThan(0.008);
  });

  it('the measure tells another picture apart', async () => {
    const other = chart('chart.bar', [{ m: 'Jan', a: 12, b: 9 }, { m: 'Feb', a: 14, b: 14 }, { m: 'Mar', a: 8, b: 11 }], { x: 'm', y: ['a', 'b'] }, { showLabel: true, unit: 'kg' });
    expect(apart(await widgetPixels(SPECS[0], 'light'), await staticPixels(other, 'light'))).toBeGreaterThan(0.02);
    expect(apart(await widgetPixels(SPECS[0], 'light'), await staticPixels(SPECS[0], 'dark'))).toBeGreaterThan(0.5);
  });
});
